// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

/** CORS */
const ALLOWED = new Set(
  ["http://localhost:3000", Deno.env.get("APP_PUBLIC_ORIGIN") ?? ""].filter(Boolean),
);
const cors = (origin: string | null, includeCT = true) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
  ...(includeCT && { "Content-Type": "application/json" }),
});
const respond = (status: number, body: unknown, origin: string | null, includeCT = true) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: cors(origin, includeCT) });
const ok = (body: unknown, origin: string | null) => respond(200, body, origin);
// Всегда возвращаем 200, но с ok: false для ошибок (стандарт Supabase Edge Functions)
const fail = (where: string, err: unknown, origin: string | null) =>
  ok({ ok: false, where, error: (err as any)?.message ?? (typeof err === "string" ? err : JSON.stringify(err)) }, origin);

/** helpers */
const boolish = (v: any) =>
  v === true || v === 1 || v === "1" || (typeof v === "string" && v.toLowerCase() === "true") || v === "on";

/** tolerant body parser: JSON / text */
async function parseBody(req: Request) {
  // ВАЖНО: читаем тело только ОДИН раз как текст, чтобы избежать "Body already consumed"
  let raw: string;
  try {
    raw = await req.text();
  } catch (e) {
    const errMsg = (e as any)?.message || String(e);
    console.error("[admin-add-user] Error reading request body:", errMsg);
    throw new Error(`Failed to read request body: ${errMsg}`);
  }

  // Если тело пустое
  if (!raw || raw.trim() === "") {
    console.error("[admin-add-user] Empty request body");
    throw new Error("Request body is empty");
  }

  const trimmed = raw.trim();
  console.log("[admin-add-user] Request body raw:", trimmed.substring(0, 200));

  // Если похоже на "[object Object]" - это ошибка сериализации на клиенте
  if (trimmed === "[object Object]") {
    console.error("[admin-add-user] Received '[object Object]' - client serialization issue");
    throw new Error('"[object Object]" is not valid JSON. Make sure the body is properly serialized.');
  }

  // Пытаемся распарсить как JSON
  try {
    const parsed = JSON.parse(trimmed);
    console.log("[admin-add-user] Successfully parsed JSON body");
    return parsed;
  } catch (parseErr) {
    console.error("[admin-add-user] JSON parse error:", parseErr);
    console.error("[admin-add-user] Body content:", trimmed);
    
    // Если не JSON, но есть знак =, может быть form-urlencoded
    if (trimmed.includes("=")) {
      try {
        const params = new URLSearchParams(trimmed);
        const email = params.get("email");
        const password = params.get("password");
        const fullName = params.get("fullName") || params.get("full_name");
        const orgId = params.get("org_id") || params.get("organization_id");
        
        if (email && password) {
          return { email, password, fullName, full_name: fullName, org_id: orgId };
        }
      } catch (formErr) {
        // Не form-urlencoded
      }
    }
    
    throw new Error(`Invalid JSON: ${(parseErr as any)?.message || String(parseErr)}. Body: ${trimmed.substring(0, 100)}`);
  }
}

/** Отправка письма с данными входа через Resend */
async function sendCredentialsEmail(
  email: string,
  password: string,
  appUrl: string,
): Promise<void> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) throw new Error("RESEND_API_KEY not configured");

  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "no-reply@skillpass.kz";
  const fromName = Deno.env.get("RESEND_FROM_NAME") ?? "SkillPass — обучение и сертификаты";
  const from = `${fromName} <${fromEmail}>`;
  const loginUrl = `${appUrl.replace(/\/$/, "")}/auth/login`;

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .credentials { background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4F46E5; }
        .credential-item { margin: 10px 0; }
        .label { font-weight: bold; color: #666; }
        .value { font-family: monospace; background-color: #f3f4f6; padding: 8px; border-radius: 4px; margin-top: 4px; display: inline-block; }
        .button { display: inline-block; background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
        .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header"><h1>Вас добавили в SkillPass</h1></div>
        <div class="content">
          <p>Здравствуйте!</p>
          <p>Администратор создал для вас аккаунт на платформе SkillPass.</p>
          <div class="credentials">
            <p style="margin-top: 0;"><strong>Данные для входа:</strong></p>
            <div class="credential-item">
              <div class="label">Email:</div>
              <div class="value">${email}</div>
            </div>
            <div class="credential-item">
              <div class="label">Пароль:</div>
              <div class="value">${password}</div>
            </div>
          </div>
          <p>Пожалуйста, сохраните эти данные в безопасном месте.</p>
          <p style="text-align: center;">
            <a href="${loginUrl}" class="button">Войти в систему</a>
          </p>
        </div>
        <div class="footer"><p>Это автоматическое письмо, пожалуйста, не отвечайте на него.</p></div>
      </div>
    </body>
    </html>
  `;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [email], subject: "SkillPass: данные для входа", html: htmlBody }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Resend API error: ${response.status} ${errorText}`);
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin, false) });
  if (req.method !== "POST") return fail("method:not-allowed", `Use POST, got ${req.method}`, origin);

  try {
    // 0) init (ENV фикс: используем стандартные имена)
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) return fail("init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    const srv = createClient(url, srvKey);

    // 1) auth
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) return fail("auth:jwt", "No Authorization bearer token", origin);

    const { data: u } = await srv.auth.getUser(jwt);
    const caller = u?.user;
    if (!caller) return fail("auth:getUser", "Unauthorized", origin);
    const callerId = caller.id;

    // 2) роли (без org_id из rbac_user_roles — он может отсутствовать)
    let isSuper = false;
    let isOrgAdmin = false;

    const { data: rolesTbl, error: rolesErr } = await srv
      .from("rbac_user_roles")
      .select("role")
      .eq("user_id", callerId);
    if (!rolesErr && rolesTbl?.some((r: any) => r.role === "super_admin")) isSuper = true;
    if (!rolesErr && rolesTbl?.some((r: any) => r.role === "org_admin")) isOrgAdmin = true;

    if (!isSuper || !isOrgAdmin) {
      const { data: prof } = await srv.from("profiles").select("role, organization_id, email").eq("id", callerId).maybeSingle();
      if (!isSuper && (prof?.role === "super_admin")) isSuper = true;
      if (!isOrgAdmin && (prof?.role === "org_admin")) isOrgAdmin = true;

      const allow = (Deno.env.get("SUPER_ADMIN_EMAILS") || "")
        .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
      if (!isSuper && allow.includes((caller.email ?? "").toLowerCase())) isSuper = true;
    }

    if (!isSuper && !isOrgAdmin) return fail("auth:forbidden", "Forbidden (not super_admin or org_admin)", origin);

    // 3) input (используем терпимый парсер)
    let body: any;
    try {
      body = await parseBody(req);
      console.log("[admin-add-user] Parsed body:", JSON.stringify(body));
    } catch (e) {
      console.error("[admin-add-user] Parse body error:", e);
      return fail("input:json", e, origin);
    }

    if (!body || typeof body !== "object") {
      console.error("[admin-add-user] Body is not an object:", typeof body, body);
      return fail("input:validate", "Body must be an object", origin);
    }

    // 3.1) определить организацию вызывающего (для org_admin)
    let callerOrgId: string | null = null;
    if (!isSuper) {
      const { data: p } = await srv.from("profiles").select("organization_id").eq("id", callerId).maybeSingle();
      callerOrgId = p?.organization_id ?? null;
    }

    type CreateResult = {
      ok: boolean;
      where: string;
      email?: string;
      userId?: string;
      role?: "org_admin" | "employee";
      organization_id?: string | null;
      hire_date?: string | null;
      warnings: string[];
      error?: string;
    };

    const resolveOrgId = (raw: any) =>
      (
        raw?.organization_id ??
        raw?.organizationId ??
        raw?.org_id ??
        raw?.company_id ??
        null
      ) as string | null;

    const extractFullName = (raw: any) => {
      const candidates = [
        raw?.fullName,
        raw?.full_name,
        raw?.login,
        raw?.name,
        raw?.username,
      ];
      for (const value of candidates) {
        if (value && String(value).trim().length > 0) return String(value).trim();
      }
      return "";
    };

    const extractHireDate = (raw: any): string | null => {
      const candidates = [
        raw?.hire_date,
        raw?.hireDate,
        raw?.employment_date,
        raw?.employmentDate,
        raw?.start_date,
        raw?.startDate,
        raw?.joined_at,
        raw?.joinedAt,
      ];

      for (const value of candidates) {
        if (value == null) continue;
        if (typeof value === "string") {
          const trimmed = value.trim();
          if (!trimmed) continue;
          // ожидаем формат YYYY-MM-DD
          if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
          if (/^\d+$/.test(trimmed)) {
            const asNumber = Number(trimmed);
            if (!Number.isNaN(asNumber)) {
              const excelEpoch = new Date(Date.UTC(1899, 11, 30));
              const parsedDate = new Date(excelEpoch.getTime() + asNumber * 24 * 60 * 60 * 1000);
              if (!Number.isNaN(parsedDate.getTime())) {
                return parsedDate.toISOString().split("T")[0];
              }
            }
          }
          const parsed = new Date(trimmed);
          if (!Number.isNaN(parsed.getTime())) {
            return parsed.toISOString().split("T")[0];
          }
        } else if (typeof value === "number") {
          // ожидаем Excel-serial (дни с 1899-12-30)
          const excelEpoch = new Date(Date.UTC(1899, 11, 30));
          const ms = value * 24 * 60 * 60 * 1000;
          if (!Number.isNaN(ms)) {
            const parsed = new Date(excelEpoch.getTime() + ms);
            return parsed.toISOString().split("T")[0];
          }
        }
      }

      return null;
    };

    const createUserEntry = async (raw: any): Promise<CreateResult> => {
      if (!raw || typeof raw !== "object") {
        return { ok: false, where: "input:validate", error: "Entry must be an object", warnings: [], email: "" };
      }

      const email = String(raw.email ?? "").trim();
      const password = String(raw.password ?? "");
      const fullName = extractFullName(raw);
      const hireDate = extractHireDate(raw);
      let orgId = resolveOrgId(raw);
      const wantOrgAdmin = raw.role === "org_admin" || boolish(raw.make_org_admin) || boolish(raw.is_org_admin);

      if (!email || !password) {
        return {
          ok: false,
          where: "input:validate",
          error: "email/password required",
          email,
          warnings: [],
        };
      }

      let targetRole: "org_admin" | "employee" = "employee";

      if (isOrgAdmin && !isSuper) {
        if (!callerOrgId) {
          return { ok: false, where: "auth:no-org", error: "org_admin has no organization_id", email, warnings: [] };
        }
        orgId = callerOrgId;
        // org_admin теперь может создавать org_admin для своей организации
        if (wantOrgAdmin) {
          targetRole = "org_admin";
        }
      }

      if (isSuper && wantOrgAdmin) {
        if (!orgId) {
          return { ok: false, where: "input:org-required", error: "organization_id/org_id is required to create org_admin", email, warnings: [] };
        }
        const { data: org } = await srv.from("organizations").select("id").eq("id", orgId).maybeSingle();
        if (!org) {
          return { ok: false, where: "input:org-not-found", error: "Organization not found", email, warnings: [] };
        }
        targetRole = "org_admin";
      }

      const { data: created, error: createErr } = await srv.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName || "", role: targetRole },
        app_metadata: { role: targetRole },
      });

      if (createErr || !created?.user) {
        console.error("[admin-add-user] createUser error:", createErr);
        return {
          ok: false,
          where: "auth.admin.createUser",
          error: (createErr as any)?.message ?? "Failed to create user",
          email,
          warnings: [],
        };
      }

      const newUserId = created.user.id;
      const warnings: string[] = [];

      const responsibilityArea = raw.responsibility_area || raw.responsibilityArea || null;
      const birthYearRaw = raw?.birth_year ?? raw?.birthYear ?? null;
      let birthYear: number | null = null;
      if (birthYearRaw != null) {
        const n = typeof birthYearRaw === "number" ? birthYearRaw : parseInt(String(birthYearRaw).trim(), 10);
        if (!Number.isNaN(n) && n >= 1900 && n <= new Date().getFullYear()) birthYear = n;
      }
      const position = raw?.position ?? raw?.department_position ?? null;
      const positionStr = position != null && String(position).trim() ? String(position).trim() : null;
      const department = raw?.department ?? raw?.division ?? null;
      const departmentStr = department != null && String(department).trim() ? String(department).trim() : null;

      const profileRowCore: Record<string, unknown> = {
        id: newUserId,
        email,
        full_name: fullName || null,
        role: targetRole,
        organization_id: orgId,
        created_by: callerId,
        hire_date: hireDate,
        responsibility_area: targetRole === 'org_admin' && responsibilityArea ? String(responsibilityArea).trim() : null,
      };
      const { error: upsertErr } = await srv.from("profiles").upsert(profileRowCore, { onConflict: "id" });
      if (upsertErr) {
        console.error("[admin-add-user] profiles.upsert error:", upsertErr);
        return { ok: false, where: "profiles.upsert", error: upsertErr.message, email, warnings };
      }
      if (birthYear != null || positionStr != null || departmentStr != null) {
        const optional: Record<string, unknown> = {};
        if (birthYear != null) optional.birth_year = birthYear;
        if (positionStr != null) optional.position = positionStr;
        if (departmentStr != null) optional.department = departmentStr;
        if (Object.keys(optional).length > 0) {
          const { error: updErr } = await srv.from("profiles").update(optional).eq("id", newUserId);
          if (updErr) {
            console.warn("[admin-add-user] profiles optional fields update (birth_year/position/department):", updErr.message);
          }
        }
      }

      if (targetRole === "org_admin") {
        const { error: rErr } = await srv.from("rbac_user_roles").insert({ user_id: newUserId, role: "org_admin" });
        if (rErr && rErr.code !== "23505") {
          console.warn("[admin-add-user] rbac_user_roles insert warn:", rErr);
          warnings.push(`rbac_user_roles:${rErr.message}`);
        }
      }

      if (orgId) {
        let mErr = await srv.from("org_members").insert({ org_id: orgId, user_id: newUserId, role: targetRole }).then((r) => r.error);
        if (mErr) {
          mErr = await srv.from("org_members").insert({ organization_id: orgId, user_id: newUserId, role: targetRole }).then((r) => r.error);
        }
        if (mErr) {
          mErr = await srv.from("org_members").insert({ org_id: orgId, user_id: newUserId }).then((r) => r.error);
        }
        if (mErr) {
          mErr = await srv.from("org_members").insert({ organization_id: orgId, user_id: newUserId }).then((r) => r.error);
        }
        if (mErr) warnings.push(`org_members:${mErr.message}`);
      }

      let verifyOk = false;
      for (let i = 0; i < 5; i++) {
        const { data: v, error: vErr } = await srv
          .from("profiles")
          .select("role, organization_id")
          .eq("id", newUserId)
          .maybeSingle();

        if (!vErr && v && v.role === targetRole) {
          verifyOk = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 150));
      }
      if (!verifyOk) {
        warnings.push(`verify-role: expected ${targetRole}, row not immediately visible or role differs`);
      }

      // Для сотрудника (employee): создаём событие "Вводный инструктаж" в календаре.
      // После миграции 20250203240000 уникальный индекс по (employee_id, briefing_type) заменён на частичные,
      // поэтому используем проверку + insert вместо upsert (onConflict больше не применим).
      if (targetRole === "employee") {
        const scheduledAtRaw = raw?.scheduled_at ?? raw?.scheduledAt ?? null;
        let scheduledAt: string;
        if (scheduledAtRaw && typeof scheduledAtRaw === "string" && /^\d{4}-\d{2}-\d{2}/.test(scheduledAtRaw.trim())) {
          const d = scheduledAtRaw.trim().split("T")[0];
          scheduledAt = d + "T09:00:00.000Z";
        } else if (hireDate) {
          scheduledAt = hireDate + "T09:00:00.000Z";
        } else {
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          tomorrow.setHours(9, 0, 0, 0);
          scheduledAt = tomorrow.toISOString();
        }
        const { data: existingIntro } = await srv
          .from("briefing_events")
          .select("id")
          .eq("employee_id", newUserId)
          .eq("briefing_type", "intro")
          .eq("status", "assigned")
          .maybeSingle();
        if (!existingIntro) {
          const { data: callerProfile } = await srv
            .from("profiles")
            .select("full_name, position")
            .eq("id", callerId)
            .maybeSingle();
          const instructorFio = (callerProfile?.full_name ?? "").trim() || (caller?.email ?? "").trim() || "—";
          const instructorPosition = (callerProfile?.position ?? "").trim() || null;
          const empNameSnap = (fullName ?? "").trim() || email || "—";
          const { error: evErr } = await srv
            .from("briefing_events")
            .insert({
              employee_id: newUserId,
              organization_id: orgId,
              briefing_type: "intro",
              scheduled_at: scheduledAt,
              status: "assigned",
              created_by: callerId,
              location: null,
              instructor_id: callerId,
              instructor_fio: instructorFio,
              instructor_position: instructorPosition,
              employee_name_snapshot: empNameSnap,
              employee_position_snapshot: positionStr,
              employee_department_snapshot: departmentStr,
              employee_birth_year_snapshot: birthYear,
              instructor_name_snapshot: instructorFio,
              instructor_position_snapshot: instructorPosition,
            });
          if (evErr) {
            console.warn("[admin-add-user] briefing_events insert warn:", evErr);
            warnings.push(`briefing_events:${evErr.message}`);
          }
        }
        // События по пожарной безопасности: только fire_intro. fire_primary и fire_repeat создаются после отметки в журнале.
        const { data: existingFireIntro } = await srv
          .from("briefing_events")
          .select("id")
          .eq("employee_id", newUserId)
          .eq("briefing_type", "fire_intro")
          .maybeSingle();
        if (!existingFireIntro) {
          const { data: callerProfile } = await srv
            .from("profiles")
            .select("full_name, position")
            .eq("id", callerId)
            .maybeSingle();
          const instructorFio = (callerProfile?.full_name ?? "").trim() || (caller?.email ?? "").trim() || "—";
          const instructorPosition = (callerProfile?.position ?? "").trim() || null;
          const empNameSnap = (fullName ?? "").trim() || email || "—";
          const today = new Date();
          today.setHours(9, 0, 0, 0);
          const fireIntroAt = new Date(today);
          const basePayload = {
            employee_id: newUserId,
            organization_id: orgId,
            status: "assigned",
            created_by: callerId,
            location: null,
            instructor_id: callerId,
            instructor_fio: instructorFio,
            instructor_position: instructorPosition,
            employee_name_snapshot: empNameSnap,
            employee_position_snapshot: positionStr,
            employee_department_snapshot: departmentStr,
            employee_birth_year_snapshot: birthYear,
            instructor_name_snapshot: instructorFio,
            instructor_position_snapshot: instructorPosition,
          };
          const { error: feErr } = await srv.from("briefing_events").insert({ ...basePayload, briefing_type: "fire_intro", scheduled_at: fireIntroAt.toISOString() });
          if (feErr) warnings.push(`fire_intro:${feErr.message}`);
        }
        // События по антитеррористической защищённости: только atz_intro
        const { data: existingAtzIntro } = await srv
          .from("briefing_events")
          .select("id")
          .eq("employee_id", newUserId)
          .eq("briefing_type", "atz_intro")
          .maybeSingle();
        if (!existingAtzIntro) {
          const { data: callerProfile } = await srv
            .from("profiles")
            .select("full_name, position")
            .eq("id", callerId)
            .maybeSingle();
          const instructorFio = (callerProfile?.full_name ?? "").trim() || (caller?.email ?? "").trim() || "—";
          const instructorPosition = (callerProfile?.position ?? "").trim() || null;
          const empNameSnap = (fullName ?? "").trim() || email || "—";
          const today = new Date();
          today.setHours(9, 0, 0, 0);
          const atzIntroAt = new Date(today);
          const basePayload = {
            employee_id: newUserId,
            organization_id: orgId,
            status: "assigned",
            created_by: callerId,
            location: null,
            instructor_id: callerId,
            instructor_fio: instructorFio,
            instructor_position: instructorPosition,
            employee_name_snapshot: empNameSnap,
            employee_position_snapshot: positionStr,
            employee_department_snapshot: departmentStr,
            employee_birth_year_snapshot: birthYear,
            instructor_name_snapshot: instructorFio,
            instructor_position_snapshot: instructorPosition,
          };
          const { error: atzErr } = await srv.from("briefing_events").insert({ ...basePayload, briefing_type: "atz_intro", scheduled_at: atzIntroAt.toISOString() });
          if (atzErr) warnings.push(`atz_intro:${atzErr.message}`);
        }
      }

      // Отправляем письмо с данными входа (non-blocking — пользователь уже создан)
      const appUrl = Deno.env.get("APP_URL") || Deno.env.get("APP_PUBLIC_ORIGIN") || "https://skillpass.kz";
      try {
        await sendCredentialsEmail(email, password, appUrl);
      } catch (emailErr) {
        console.warn("[admin-add-user] sendCredentialsEmail failed (non-blocking):", (emailErr as any)?.message);
        warnings.push(`email:${(emailErr as any)?.message ?? "send failed"}`);
      }

      return {
        ok: true,
        where: "ok",
        email,
        userId: newUserId,
        role: targetRole,
        organization_id: orgId,
        hire_date: hireDate ?? null,
        warnings,
      };
    };

    const pickArray = (value: unknown): any[] | null => {
      if (Array.isArray(value)) return value;
      if (value && typeof value === "object") {
        const numericKeys = Object.keys(value as Record<string, unknown>);
        if (numericKeys.every((key) => /^\d+$/.test(key))) {
          return numericKeys
            .sort((a, b) => Number(a) - Number(b))
            .map((key) => (value as Record<string, unknown>)[key]);
        }
      }
      return null;
    };

    const usersPayload = pickArray((body as any).users);
    const entriesPayload = pickArray((body as any).entries);
    const batchPayload = usersPayload && usersPayload.length > 0 ? usersPayload : entriesPayload;

    if (batchPayload && batchPayload.length > 0) {
      const successes: Array<{ index: number; email: string; userId?: string; role?: string }> = [];
      const failures: Array<{ index: number; email: string; where: string; error: string }> = [];
      const warnings: string[] = [];

      for (let i = 0; i < batchPayload.length; i++) {
        const entry = batchPayload[i];
        const result = await createUserEntry(entry);
        if (result.ok) {
          successes.push({
            index: i + 1,
            email: result.email ?? "",
            userId: result.userId,
            role: result.role,
          });
        } else {
          failures.push({
            index: i + 1,
            email: result.email ?? "",
            where: result.where,
            error: result.error ?? "Unknown error",
          });
        }
        warnings.push(...result.warnings);
      }

      return ok(
        {
          ok: failures.length === 0,
          mode: "batch",
          total: batchPayload.length,
          successCount: successes.length,
          failureCount: failures.length,
          successes,
          failures,
          warnings,
        },
        origin,
      );
    }

    const singleResult = await createUserEntry(body);
    if (!singleResult.ok) {
      return ok(
        {
          ok: false,
          where: singleResult.where,
          error: singleResult.error ?? "Unknown error",
          warnings: singleResult.warnings,
        },
        origin,
      );
    }

    return ok(
      {
        ok: true,
        userId: singleResult.userId,
        role: singleResult.role,
        organization_id: singleResult.organization_id,
        hire_date: singleResult.hire_date,
        warnings: singleResult.warnings,
      },
      origin,
    );
  } catch (e) {
    console.error("Unhandled error in admin-add-user:", e);
    return fail("unhandled", e, origin);
  }
});
