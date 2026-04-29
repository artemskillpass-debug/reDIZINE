// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

/**
 * POST /functions/v1/sync-from-1c
 *
 * Принимает данные сотрудников от 1С.
 * Авторизация: Bearer <sync_token> (не JWT, а токен из organizations.sync_token)
 *
 * Body:
 * {
 *   "employees": [
 *     {
 *       "uid": "string",          — уникальный ID из 1С (обязателен)
 *       "email": "string",        — обязателен для новых сотрудников
 *       "full_name": "string",
 *       "hire_date": "YYYY-MM-DD",
 *       "birth_year": number | null,
 *       "position": "string | null",
 *       "department": "string | null",
 *       "is_active": boolean
 *     }
 *   ]
 * }
 *
 * Response: { success, created, updated, deactivated, errors[] }
 */

const cors = () => ({
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
});

const respond = (status: number, body: unknown) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: cors() });

type EmployeeInput = {
  uid: string;
  email?: string;
  full_name?: string;
  hire_date?: string | null;
  birth_year?: number | null;
  position?: string | null;
  department?: string | null;
  is_active?: boolean;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors() });
  }

  if (req.method !== "POST") {
    return respond(405, { success: false, error: "Method not allowed. Use POST." });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !srvKey) {
      return respond(500, { success: false, error: "Server misconfiguration" });
    }

    const srv = createClient(supabaseUrl, srvKey);

    // Извлекаем sync_token из Authorization: Bearer <token>
    const authHeader = req.headers.get("Authorization") ?? "";
    const syncToken = authHeader.replace(/^\s*Bearer\s+/i, "").trim();

    if (!syncToken) {
      return respond(401, { success: false, error: "Authorization token required" });
    }

    // Ищем организацию по sync_token
    const { data: org, error: orgErr } = await srv
      .from("organizations")
      .select("id, name")
      .eq("sync_token", syncToken)
      .maybeSingle();

    if (orgErr) {
      console.error("[sync-from-1c] org lookup error:", orgErr);
      return respond(500, { success: false, error: "Database error during token validation" });
    }

    if (!org) {
      return respond(401, { success: false, error: "Invalid sync token" });
    }

    const orgId = org.id as string;

    // Парсим тело запроса
    let body: { employees?: EmployeeInput[] };
    try {
      const raw = await req.text();
      if (!raw?.trim()) {
        return respond(400, { success: false, error: "Request body is empty" });
      }
      body = JSON.parse(raw);
    } catch {
      return respond(400, { success: false, error: "Invalid JSON body" });
    }

    const employees = Array.isArray(body?.employees) ? body.employees : [];
    if (employees.length === 0) {
      return respond(400, { success: false, error: "employees array is required and must not be empty" });
    }

    let created = 0;
    let updated = 0;
    let deactivated = 0;
    const errors: string[] = [];

    for (const emp of employees) {
      try {
        if (!emp.uid) {
          errors.push(`Skipped: missing uid (email: ${emp.email ?? "unknown"})`);
          continue;
        }

        const isActive = emp.is_active !== false; // default true

        // Ищем существующий профиль по external_1c_id + org
        const { data: existing } = await srv
          .from("profiles")
          .select("id, email")
          .eq("external_1c_id", emp.uid)
          .eq("organization_id", orgId)
          .maybeSingle();

        if (existing) {
          // UPDATE существующего сотрудника
          const updatePayload: Record<string, unknown> = {
            sync_source: "1c",
            is_active: isActive,
          };

          if (emp.full_name) updatePayload.full_name = emp.full_name.trim();
          if (emp.hire_date && /^\d{4}-\d{2}-\d{2}$/.test(emp.hire_date)) {
            updatePayload.hire_date = emp.hire_date;
          }
          if (emp.birth_year != null) updatePayload.birth_year = emp.birth_year;
          if (emp.position) updatePayload.position = emp.position.trim();
          if (emp.department) updatePayload.department = emp.department.trim();

          const { error: updErr } = await srv
            .from("profiles")
            .update(updatePayload)
            .eq("id", existing.id);

          if (updErr) {
            errors.push(`Failed to update ${emp.uid}: ${updErr.message}`);
          } else if (!isActive) {
            deactivated++;
          } else {
            updated++;
          }
        } else {
          // INSERT нового сотрудника
          // Email обязателен для создания аккаунта
          const email = emp.email?.trim().toLowerCase();
          if (!email) {
            errors.push(`Skipped new employee uid=${emp.uid}: email is required`);
            continue;
          }

          // Генерируем временный пароль
          const bytes = new Uint8Array(16);
          crypto.getRandomValues(bytes);
          const tempPassword = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");

          // Создаём пользователя в auth
          const { data: createdUser, error: createErr } = await srv.auth.admin.createUser({
            email,
            password: tempPassword,
            email_confirm: true,
            user_metadata: {
              full_name: emp.full_name ?? "",
              role: "employee",
            },
            app_metadata: { role: "employee" },
          });

          if (createErr) {
            const msg = (createErr as { message?: string })?.message ?? "";
            // Если пользователь уже существует — ищем его и привязываем
            if (msg.includes("already registered") || msg.includes("already exists")) {
              const { data: existingByEmail } = await srv
                .from("profiles")
                .select("id")
                .eq("email", email)
                .maybeSingle();

              if (existingByEmail) {
                await srv
                  .from("profiles")
                  .update({
                    external_1c_id: emp.uid,
                    sync_source: "1c",
                    organization_id: orgId,
                    is_active: isActive,
                    ...(emp.full_name && { full_name: emp.full_name.trim() }),
                    ...(emp.hire_date && /^\d{4}-\d{2}-\d{2}$/.test(emp.hire_date) && { hire_date: emp.hire_date }),
                    ...(emp.birth_year != null && { birth_year: emp.birth_year }),
                    ...(emp.position && { position: emp.position.trim() }),
                    ...(emp.department && { department: emp.department.trim() }),
                  })
                  .eq("id", existingByEmail.id);
                updated++;
                continue;
              }
            }
            errors.push(`Failed to create auth user uid=${emp.uid} email=${email}: ${msg}`);
            continue;
          }

          if (!createdUser?.user) {
            errors.push(`Failed to create user uid=${emp.uid}: no user returned`);
            continue;
          }

          const newUserId = createdUser.user.id;
          const hireDate = emp.hire_date && /^\d{4}-\d{2}-\d{2}$/.test(emp.hire_date)
            ? emp.hire_date
            : null;

          const { error: profileErr } = await srv
            .from("profiles")
            .upsert({
              id: newUserId,
              email,
              full_name: emp.full_name?.trim() ?? null,
              role: "employee",
              organization_id: orgId,
              external_1c_id: emp.uid,
              sync_source: "1c",
              is_active: isActive,
              hire_date: hireDate,
              birth_year: emp.birth_year ?? null,
              position: emp.position?.trim() ?? null,
              department: emp.department?.trim() ?? null,
            }, { onConflict: "id" });

          if (profileErr) {
            errors.push(`Failed to create profile uid=${emp.uid}: ${profileErr.message}`);
            continue;
          }

          // Добавляем в org_members
          await srv
            .from("org_members")
            .insert({ org_id: orgId, user_id: newUserId, role: "employee" })
            .then(() => null);

          if (isActive) {
            created++;
          } else {
            deactivated++;
          }
        }
      } catch (empErr) {
        errors.push(`Unexpected error for uid=${emp.uid}: ${(empErr as Error)?.message}`);
      }
    }

    // Пишем лог синхронизации
    await srv
      .from("sync_log")
      .insert({
        org_id: orgId,
        records_total: employees.length,
        records_created: created,
        records_updated: updated,
        records_deactivated: deactivated,
        status: errors.length === 0 ? "success" : "error",
        error_msg: errors.length > 0 ? errors.slice(0, 10).join("; ") : null,
      });

    return respond(200, {
      success: true,
      created,
      updated,
      deactivated,
      total: employees.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (e) {
    console.error("[sync-from-1c] Unhandled error:", e);
    return respond(500, { success: false, error: (e as Error)?.message ?? "Internal error" });
  }
});
