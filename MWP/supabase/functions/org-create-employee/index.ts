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
const fail = (where: string, err: unknown, origin: string | null) =>
  ok({ ok: false, where, error: (err as any)?.message ?? (typeof err === "string" ? err : JSON.stringify(err)) }, origin);

/** Отправка письма с данными входа через Resend */
async function sendCredentialsEmail(
  email: string,
  password: string,
  appUrl: string,
): Promise<void> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    console.error("[org-create-employee] RESEND_API_KEY not configured");
    throw new Error("RESEND_API_KEY not configured");
  }

  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "no-reply@skillpass.kz";
  const fromName = Deno.env.get("RESEND_FROM_NAME") ?? "SkillPass — обучение и сертификаты";
  const from = `${fromName} <${fromEmail}>`;
  const subject = "SkillPass: данные для входа";
  const baseUrl = appUrl.replace(/\/$/, "");
  const loginUrl = `${baseUrl}/auth/login`;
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
        <div class="header">
          <h1>Вас добавили в SkillPass</h1>
        </div>
        <div class="content">
          <p>Здравствуйте!</p>
          <p>Администратор вашей организации создал для вас аккаунт на платформе SkillPass.</p>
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
        <div class="footer">
          <p>Это автоматическое письмо, пожалуйста, не отвечайте на него.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject,
      html: htmlBody,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[org-create-employee] Resend API error:", response.status, errorText);
    throw new Error(`Resend API error: ${response.status} ${errorText}`);
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin, false) });
  if (req.method !== "POST") return fail("method:not-allowed", `Use POST, got ${req.method}`, origin);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) {
      console.error("[org-create-employee] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
      return fail("init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    }
    const srv = createClient(url, srvKey);

    // 1) JWT из заголовка Authorization
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^\s*Bearer\s+/i, "").trim();
    if (!jwt) {
      return respond(401, { ok: false, error: "No Authorization bearer token" }, origin);
    }

    // 2) Текущий пользователь (без service role для проверки — используем getUser(jwt))
    const { data: authData, error: authError } = await srv.auth.getUser(jwt);
    if (authError) {
      console.error("[org-create-employee] auth.getUser error:", authError.message);
      return respond(401, { ok: false, error: authError.message ?? "Unauthorized" }, origin);
    }
    const caller = authData?.user;
    if (!caller) {
      return respond(401, { ok: false, error: "Unauthorized" }, origin);
    }
    const callerId = caller.id;

    // 3) Проверка org-admin и org_id
    const { data: profile, error: profileErr } = await srv
      .from("profiles")
      .select("role, organization_id")
      .eq("id", callerId)
      .maybeSingle();

    if (profileErr) {
      console.error("[org-create-employee] profiles select error:", profileErr);
      return respond(500, { ok: false, error: "Failed to load caller profile" }, origin);
    }

    const isOrgAdmin = profile?.role === "org_admin";
    const orgId = profile?.organization_id ?? null;

    if (!isOrgAdmin || !orgId) {
      console.warn("[org-create-employee] Forbidden: caller is not org_admin or has no org_id", { callerId, role: profile?.role, orgId });
      return respond(403, {
        ok: false,
        error: !isOrgAdmin ? "Доступ разрешён только администратору организации" : "У вашего аккаунта не указана организация",
      }, origin);
    }

    // 4) Парсинг body
    let body: Record<string, unknown>;
    try {
      const raw = await req.text();
      if (!raw?.trim()) {
        return respond(400, { ok: false, error: "Request body is empty" }, origin);
      }
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch (e) {
      console.error("[org-create-employee] JSON parse error:", e);
      return respond(400, { ok: false, error: "Invalid JSON body" }, origin);
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return respond(400, { ok: false, error: "email и password обязательны" }, origin);
    }
    if (password.length < 6) {
      return respond(400, { ok: false, error: "Пароль должен быть не менее 6 символов" }, origin);
    }

    const full_name = typeof body.full_name === "string" ? body.full_name.trim() || null : null;
    let hire_date: string | null = null;
    if (body.hire_date != null) {
      const h = body.hire_date;
      if (typeof h === "string" && /^\d{4}-\d{2}-\d{2}$/.test(h.trim())) hire_date = h.trim();
    }
    let birth_year: number | null = null;
    if (body.birth_year != null) {
      const n = typeof body.birth_year === "number" ? body.birth_year : parseInt(String(body.birth_year), 10);
      if (!Number.isNaN(n) && n >= 1900 && n <= new Date().getFullYear()) birth_year = n;
    }
    const position = typeof body.position === "string" ? body.position.trim() || null : null;
    const department = typeof body.department === "string" ? body.department.trim() || null : null;

    // 5) Создание пользователя (service role)
    const { data: created, error: createErr } = await srv.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: full_name ?? "", role: "employee" },
      app_metadata: { role: "employee" },
    });

    if (createErr) {
      const msg = (createErr as any)?.message ?? "";
      if (
        msg.includes("already registered") ||
        msg.includes("already exists") ||
        msg.includes("User already registered")
      ) {
        console.warn("[org-create-employee] User already exists:", email);
        return respond(409, {
          ok: false,
          error: "Пользователь с таким email уже зарегистрирован",
        }, origin);
      }
      console.error("[org-create-employee] createUser error:", createErr);
      return fail("auth.admin.createUser", createErr, origin);
    }

    if (!created?.user) {
      console.error("[org-create-employee] createUser returned no user");
      return respond(500, { ok: false, error: "Не удалось создать пользователя" }, origin);
    }

    const newUserId = created.user.id;

    // 6) Профиль — upsert в profiles (пароль не храним)
    const profileRow: Record<string, unknown> = {
      id: newUserId,
      email,
      full_name: full_name,
      role: "employee",
      organization_id: orgId,
      created_by: callerId,
      hire_date: hire_date,
      birth_year: birth_year,
      position: position,
      department: department,
    };

    const { error: upsertErr } = await srv.from("profiles").upsert(profileRow, { onConflict: "id" });
    if (upsertErr) {
      console.error("[org-create-employee] profiles.upsert error:", upsertErr);
      return fail("profiles.upsert", upsertErr, origin);
    }

    // 7) org_members при наличии таблицы (как в admin-add-user)
    const orgMembersRow = { org_id: orgId, user_id: newUserId, role: "employee" };
    const { error: omErr } = await srv.from("org_members").insert(orgMembersRow).then((r) => r.error);
    if (omErr) {
      const omErr2 = await srv.from("org_members").insert({ organization_id: orgId, user_id: newUserId, role: "employee" }).then((r) => r.error);
      if (omErr2) {
        console.warn("[org-create-employee] org_members insert (non-blocking):", omErr2.message);
      }
    }

    // 8) Отправка письма с данными входа
    const appUrl = Deno.env.get("APP_URL") || Deno.env.get("APP_PUBLIC_ORIGIN") || "https://skillpass.kz";
    try {
      await sendCredentialsEmail(email, password, appUrl);
    } catch (emailErr) {
      console.error("[org-create-employee] sendCredentialsEmail error:", emailErr);
      return fail("email:resend", emailErr, origin);
    }

    // 9) Событие "Вводный инструктаж" в календаре (как в admin-add-user)
    let introEventError = false;
    try {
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
        let scheduledAt: string;
        if (hire_date) {
          scheduledAt = hire_date + "T09:00:00.000Z";
        } else {
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          tomorrow.setHours(9, 0, 0, 0);
          scheduledAt = tomorrow.toISOString();
        }
        const empNameSnap = (full_name ?? "").trim() || email || "—";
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
            employee_position_snapshot: position,
            employee_department_snapshot: department,
            employee_birth_year_snapshot: birth_year,
            instructor_name_snapshot: instructorFio,
            instructor_position_snapshot: instructorPosition,
          });
        if (evErr) {
          console.error("[org-create-employee] Failed to create intro briefing event", evErr);
          introEventError = true;
        }
      }
    } catch (e) {
      console.error("[org-create-employee] Failed to create intro briefing event", e);
      introEventError = true;
    }

    // 10) События по пожарной безопасности: только fire_intro. fire_primary и fire_repeat создаются после отметки в журнале.
    let fireEventError = false;
    try {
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
        const instructorFio = (callerProfile?.full_name ?? "").trim() || (caller?.email ?? "") || "—";
        const instructorPosition = (callerProfile?.position ?? "").trim() || null;
        const empNameSnap = (full_name ?? "").trim() || email || "—";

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
          employee_position_snapshot: position,
          employee_department_snapshot: department,
          employee_birth_year_snapshot: birth_year,
          instructor_name_snapshot: instructorFio,
          instructor_position_snapshot: instructorPosition,
        };

        const { error: e1 } = await srv.from("briefing_events").insert({
          ...basePayload,
          briefing_type: "fire_intro",
          scheduled_at: fireIntroAt.toISOString(),
        });
        if (e1) {
          console.error("[org-create-employee] fire_intro insert", e1);
          fireEventError = true;
        }
      }
    } catch (e) {
      console.error("[org-create-employee] Fire safety events", e);
      fireEventError = true;
    }

    // АТЗ: автособытия не создаём; инструктаж создаётся org-admin вручную через календарь.

    return ok(
      { ok: true, user_id: newUserId, email, ...(introEventError && { intro_event_error: true }), ...(fireEventError && { fire_event_error: true }) },
      origin,
    );
  } catch (e) {
    console.error("[org-create-employee] Unhandled error:", e);
    return fail("unhandled", e, origin);
  }
});
