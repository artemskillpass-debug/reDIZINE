// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { cors } from "./utils/cors.ts";
import { ok, fail } from "./utils/response.ts";
import { getCallerInfo, getEmployeeInfo, validateOrgMatch, getOrganizationInfo } from "./services/userService.ts";
import { issuePersonalCertificate, issueOrgCertificate, getEmployeeCertificateById, deleteEmployeeCertificate, getOrgCertificateById, deleteOrgCertificate } from "./services/certificateService.ts";
import { removePdf } from "./services/storageService.ts";

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin, false) });
  if (req.method !== "POST") return fail(405, "method:not-allowed", `Use POST, got ${req.method}`, origin);

  try {
    // 0) Инициализация
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) {
      return fail(500, "init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    }
    const srv = createClient(url, srvKey);

    // 1) Проверка авторизации
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) {
      return fail(401, "auth:jwt", "No Authorization bearer token", origin);
    }

    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return fail(401, "auth:getUser", "Unauthorized", origin);
    }
    const callerId = user.id;

    // 2) Получение информации о вызывающем пользователе
    let callerInfo;
    try {
      callerInfo = await getCallerInfo(userClient, srv, callerId);
    } catch (authErr) {
      const errorMessage = authErr instanceof Error ? authErr.message : String(authErr);
      if (errorMessage.includes("Profile not found")) {
        return fail(403, "auth:profile", errorMessage, origin);
      }
      if (errorMessage.includes("Forbidden")) {
        return fail(403, "auth:forbidden", errorMessage, origin);
      }
      if (errorMessage.includes("no organization_id")) {
        return fail(403, "auth:no-org", errorMessage, origin);
      }
      return fail(403, "auth:error", errorMessage, origin);
    }

    // 3) Парсинг тела запроса
    let body: any;
    try {
      body = await req.json();
    } catch (e) {
      return fail(400, "input:json", "Invalid JSON body", origin);
    }

    // Режим скачивания
    if (body?.certificate_id && body?.action === "download") {
      const certificateId = body.certificate_id;

      // Пытаемся найти в таблице именных сертификатов
      let certificate: { id: string; organization_id: string; pdf_path: string } | null = null;
      const { data: personalCert, error: personalCertError } = await srv
        .from("certificates")
        .select("id, organization_id, pdf_path")
        .eq("id", certificateId)
        .maybeSingle();

      if (!personalCertError && personalCert) {
        certificate = personalCert;
      } else {
        // Если не найден в certificates, ищем в org_certificates
        const { data: orgCert, error: orgCertError } = await srv
          .from("org_certificates")
          .select("id, organization_id, pdf_path")
          .eq("id", certificateId)
          .maybeSingle();

        if (!orgCertError && orgCert) {
          certificate = orgCert;
        }
      }

      if (!certificate) {
        return fail(404, "certificate:not-found", "Certificate not found", origin);
      }

      const isSuperAdmin = callerInfo.role === "super_admin";
      const isOrgAdmin = callerInfo.role === "org_admin";

      if (isOrgAdmin && !isSuperAdmin) {
        if (!callerInfo.organizationId || callerInfo.organizationId !== certificate.organization_id) {
          return fail(403, "auth:org-mismatch", "Certificate belongs to different organization", origin);
        }
      }

      const { data: signedUrlData, error: signedUrlError } = await srv.storage
        .from("certificates")
        .createSignedUrl(certificate.pdf_path, 600);

      if (signedUrlError) {
        console.error("[generate-certificate] Signed URL error:", signedUrlError);
        return fail(500, "storage:signed-url", `Failed to create signed URL: ${signedUrlError.message}`, origin);
      }

      return ok(
        {
          ok: true,
          certificate_id: certificate.id,
          pdf_path: certificate.pdf_path,
          signed_url: signedUrlData?.signedUrl || null,
        },
        origin,
      );
    }

    // Режим удаления
    if (body?.action === "delete") {
      console.log("[generate-certificate] Delete action received, body:", JSON.stringify({ action: body.action, certificate_type: body.certificate_type, certificate_id: body.certificate_id }));

      // Валидация certificate_id и certificate_type
      const certificateId = body.certificate_id;
      const certificateType = body.certificate_type;

      if (!certificateId || typeof certificateId !== "string") {
        console.log("[generate-certificate] Delete validation failed: certificate_id is missing or not a string");
        return fail(400, "input:delete", "certificate_id is required (string)", origin);
      }

      if (!certificateType || (certificateType !== "employee" && certificateType !== "org")) {
        console.log("[generate-certificate] Delete validation failed: certificate_type must be 'employee' or 'org'");
        return fail(400, "input:delete", "certificate_type is required and must be 'employee' or 'org'", origin);
      }

      const storage = srv.storage.from("certificates");

      try {
        let certificate;

        // Получаем сертификат из соответствующей таблицы
        if (certificateType === "employee") {
          certificate = await getEmployeeCertificateById(srv, certificateId);
        } else {
          certificate = await getOrgCertificateById(srv, certificateId);
        }

        if (!certificate) {
          return fail(404, "certificate:not-found", "Certificate not found", origin);
        }

        // Проверка прав доступа
        const isSuperAdmin = callerInfo.role === "super_admin";
        const isOrgAdmin = callerInfo.role === "org_admin";

        if (isOrgAdmin && !isSuperAdmin) {
          if (!callerInfo.organizationId || callerInfo.organizationId !== certificate.organization_id) {
            return fail(403, "auth:org-mismatch", "Certificate belongs to different organization", origin);
          }
        }

        // Удаление файла из Storage (если pdf_path начинается с issued/ или issued_org/)
        if (certificate.pdf_path) {
          await removePdf(storage, certificate.pdf_path);
        }

        // Удаление записи из БД
        if (certificateType === "employee") {
          await deleteEmployeeCertificate(srv, storage, certificateId);
        } else {
          await deleteOrgCertificate(srv, storage, certificateId);
        }

        console.log(`[generate-certificate] Delete completed successfully for ${certificateType} certificate: ${certificateId}`);
        return ok({ ok: true }, origin);
      } catch (deleteErr) {
        const errorMessage = deleteErr instanceof Error ? deleteErr.message : String(deleteErr);
        console.error(`[generate-certificate] Delete error:`, deleteErr);

        if (errorMessage.includes("not found")) {
          return fail(404, "certificate:not-found", errorMessage, origin);
        }

        if (errorMessage.includes("belongs to different organization")) {
          return fail(403, "auth:org-mismatch", errorMessage, origin);
        }

        if (errorMessage.includes("Failed to delete") || errorMessage.includes("Failed to fetch")) {
          return fail(500, "delete:error", errorMessage, origin);
        }

        return fail(500, "delete:unknown", errorMessage, origin);
      }
    }

    // Обычный режим генерации
    const certificateType = body?.type;
    const isDebug = body?.debug === true;

    // Режим генерации сертификата на организацию
    if (certificateType === "org_antiterror") {
      const isSuperAdmin = callerInfo.role === "super_admin";
      const isOrgAdmin = callerInfo.role === "org_admin";

      // Определяем organization_id
      let targetOrgId: string | null = null;
      if (isSuperAdmin) {
        // super_admin может указать organization_id в body, иначе используем callerOrgId
        targetOrgId = body?.organization_id || callerInfo.organizationId;
      } else if (isOrgAdmin) {
        // org_admin всегда использует свою организацию
        targetOrgId = callerInfo.organizationId;
        if (!targetOrgId) {
          return fail(403, "auth:no-org", "org_admin has no organization_id", origin);
        }
      }

      if (!targetOrgId) {
        return fail(400, "input:validate", "organization_id is required", origin);
      }

      // Получение информации об организации
      let organizationInfo;
      try {
        organizationInfo = await getOrganizationInfo(srv, targetOrgId);
      } catch (orgErr) {
        return fail(404, "org:not-found", orgErr instanceof Error ? orgErr.message : String(orgErr), origin);
      }

      // Проверка прав доступа для org_admin
      if (isOrgAdmin && !isSuperAdmin) {
        if (callerInfo.organizationId !== organizationInfo.id) {
          return fail(403, "auth:org-mismatch", "Cannot generate certificate for different organization", origin);
        }
      }

      // Генерация и сохранение сертификата на организацию
      const storage = srv.storage.from("certificates");

      // Получаем информацию о курсе из body (если передана)
      const courseId = body?.course_id || null;
      const courseTitle = body?.course_title || null;

      let result;
      try {
        result = await issueOrgCertificate(
          srv,
          storage,
          callerInfo,
          organizationInfo,
          isDebug,
          courseId,
          courseTitle,
        );
      } catch (serviceErr) {
        console.error("[generate-certificate] Service error:", serviceErr);
        const errorMessage = serviceErr instanceof Error ? serviceErr.message : String(serviceErr);

        if (errorMessage.includes("assets") || errorMessage.includes("Failed to download")) {
          return fail(
            500,
            "assets_download",
            errorMessage,
            origin,
          );
        }

        if (errorMessage.includes("Failed to generate PDF")) {
          return fail(500, "pdf:generate", errorMessage, origin);
        }

        if (errorMessage.includes("Failed to upload PDF")) {
          return fail(500, "storage:upload", errorMessage, origin);
        }

        if (errorMessage.includes("Failed to insert certificate")) {
          return fail(500, "db:insert", errorMessage, origin);
        }

        return fail(500, "service:error", errorMessage, origin);
      }

      return ok(result, origin);
    }

    // Режим генерации именного сертификата (существующая логика)
    const employeeId = body?.employee_id;

    if (!employeeId || typeof employeeId !== "string") {
      return fail(400, "input:validate", "employee_id is required (string) or type must be 'org_antiterror'", origin);
    }

    // 4) Получение данных сотрудника
    let employeeInfo;
    try {
      employeeInfo = await getEmployeeInfo(srv, employeeId);
    } catch (employeeErr) {
      const errorMessage = employeeErr instanceof Error ? employeeErr.message : String(employeeErr);
      if (errorMessage.includes("Employee not found")) {
        return fail(404, "employee:not-found", errorMessage, origin);
      }
      if (errorMessage.includes("no organization_id")) {
        return fail(400, "employee:no-org", errorMessage, origin);
      }
      return fail(400, "employee:error", errorMessage, origin);
    }

    // 5) Проверка org
    try {
      validateOrgMatch(callerInfo, employeeInfo.organizationId);
    } catch (orgErr) {
      return fail(403, "auth:org-mismatch", orgErr instanceof Error ? orgErr.message : String(orgErr), origin);
    }

    // 6) Получение информации об организации
    let organizationInfo;
    try {
      organizationInfo = await getOrganizationInfo(srv, employeeInfo.organizationId);
    } catch (orgErr) {
      return fail(404, "org:not-found", orgErr instanceof Error ? orgErr.message : String(orgErr), origin);
    }

    // 7) Генерация и сохранение сертификата
    const storage = srv.storage.from("certificates");

    // Получаем информацию о курсе из body (если передана)
    const courseId = body?.course_id || null;
    const courseTitle = body?.course_title || null;

    let result;
    try {
      result = await issuePersonalCertificate(
        srv,
        storage,
        callerInfo,
        employeeInfo,
        organizationInfo,
        isDebug,
        courseId,
        courseTitle,
      );
    } catch (serviceErr) {
      console.error("[generate-certificate] Service error:", serviceErr);
      const errorMessage = serviceErr instanceof Error ? serviceErr.message : String(serviceErr);

      if (errorMessage.includes("assets") || errorMessage.includes("Failed to download")) {
        return fail(
          500,
          "assets_download",
          errorMessage,
          origin,
        );
      }

      if (errorMessage.includes("Failed to generate PDF")) {
        return fail(500, "pdf:generate", errorMessage, origin);
      }

      if (errorMessage.includes("Failed to upload PDF")) {
        return fail(500, "storage:upload", errorMessage, origin);
      }

      if (errorMessage.includes("Failed to insert certificate")) {
        return fail(500, "db:insert", errorMessage, origin);
      }

      return fail(500, "service:error", errorMessage, origin);
    }

    return ok(result, origin);
  } catch (e) {
    console.error("[generate-certificate] Unhandled error:", e);
    return fail(500, "unhandled", e, origin);
  }
});
