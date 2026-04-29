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

const CONCURRENCY = 5;
const RESEND_RETRIES = 3;
const RESEND_BACKOFF_MS = [1000, 2000, 4000];

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Генерация пароля 12–16 символов */
function generatePassword(): string {
  const len = 12 + Math.floor(Math.random() * 5);
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const digits = "0123456789";
  const special = "!@#$%^&*()_+-=[]{}|;:,.<>?";
  const all = lowercase + uppercase + digits + special;
  let p = "";
  p += lowercase[Math.floor(Math.random() * lowercase.length)];
  p += uppercase[Math.floor(Math.random() * uppercase.length)];
  p += digits[Math.floor(Math.random() * digits.length)];
  p += special[Math.floor(Math.random() * special.length)];
  for (let i = p.length; i < len; i++) {
    p += all[Math.floor(Math.random() * all.length)];
  }
  return p
    .split("")
    .sort(() => Math.random() - 0.5)
    .join("");
}

/** Отправка письма с данными входа через Resend (тот же шаблон, что в org-create-employee) */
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
        <div class="header"><h1>Вас добавили в SkillPass</h1></div>
        <div class="content">
          <p>Здравствуйте!</p>
          <p>Администратор вашей организации создал для вас аккаунт на платформе SkillPass.</p>
          <div class="credentials">
            <p style="margin-top: 0;"><strong>Данные для входа:</strong></p>
            <div class="credential-item"><div class="label">Email:</div><div class="value">${email}</div></div>
            <div class="credential-item"><div class="label">Пароль:</div><div class="value">${password}</div></div>
          </div>
          <p>Пожалуйста, сохраните эти данные в безопасном месте.</p>
          <p style="text-align: center;"><a href="${loginUrl}" class="button">Войти в систему</a></p>
        </div>
        <div class="footer"><p>Это автоматическое письмо, пожалуйста, не отвечайте на него.</p></div>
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
    body: JSON.stringify({ from, to: [email], subject, html: htmlBody }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    const err = new Error(`Resend API error: ${response.status} ${errorText}`) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }
}

/** Отправка с ретраями при 429 или 5xx */
async function sendCredentialsEmailWithRetry(
  email: string,
  password: string,
  appUrl: string,
  logContext: string,
): Promise<void> {
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt <= RESEND_RETRIES; attempt++) {
    try {
      await sendCredentialsEmail(email, password, appUrl);
      return;
    } catch (e) {
      lastErr = e as Error;
      const status = (e as any)?.status;
      const isRetryable = status === 429 || (typeof status === "number" && status >= 500);
      if (isRetryable && attempt < RESEND_RETRIES) {
        const delay = RESEND_BACKOFF_MS[attempt] ?? 4000;
        console.warn(`[org-import-employees] ${logContext} Resend retry ${attempt + 1}/${RESEND_RETRIES} after ${delay}ms:`, (e as Error).message);
        await sleep(delay);
      } else {
        throw e;
      }
    }
  }
  throw lastErr;
}

type EmployeeInput = {
  login?: string;
  email: string;
  password?: string;
  hire_date: string;
  birth_year?: number;
  position?: string;
  department?: string;
};

type ResultItem = {
  index: number;
  email: string;
  status: "created" | "skipped" | "failed";
  reason?: string;
  intro_event_error?: boolean;
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin, false) });
  if (req.method !== "POST") return fail("method:not-allowed", `Use POST, got ${req.method}`, origin);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) {
      console.error("[org-import-employees] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
      return fail("init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    }
    const srv = createClient(url, srvKey);

    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^\s*Bearer\s+/i, "").trim();
    if (!jwt) return respond(401, { ok: false, error: "No Authorization bearer token" }, origin);

    const { data: authData, error: authError } = await srv.auth.getUser(jwt);
    if (authError) {
      console.error("[org-import-employees] auth.getUser error:", authError.message);
      return respond(401, { ok: false, error: authError.message ?? "Unauthorized" }, origin);
    }
    const caller = authData?.user;
    if (!caller) return respond(401, { ok: false, error: "Unauthorized" }, origin);
    const callerId = caller.id;

    const { data: profile, error: profileErr } = await srv
      .from("profiles")
      .select("role, organization_id")
      .eq("id", callerId)
      .maybeSingle();

    if (profileErr) {
      console.error("[org-import-employees] profiles select error:", profileErr);
      return respond(500, { ok: false, error: "Failed to load caller profile" }, origin);
    }

    const isOrgAdmin = profile?.role === "org_admin";
    const orgId = profile?.organization_id ?? null;

    if (!isOrgAdmin || !orgId) {
      console.warn("[org-import-employees] Forbidden:", { callerId, role: profile?.role, orgId });
      return respond(403, {
        ok: false,
        error: !isOrgAdmin ? "Доступ разрешён только администратору организации" : "У вашего аккаунта не указана организация",
      }, origin);
    }

    let body: { employees?: EmployeeInput[] };
    try {
      const raw = await req.text();
      if (!raw?.trim()) return respond(400, { ok: false, error: "Request body is empty" }, origin);
      body = JSON.parse(raw) as { employees?: EmployeeInput[] };
    } catch (e) {
      console.error("[org-import-employees] JSON parse error:", e);
      return respond(400, { ok: false, error: "Invalid JSON body" }, origin);
    }

    const employees = Array.isArray(body.employees) ? body.employees : [];
    if (employees.length === 0) {
      return respond(400, { ok: false, error: "employees: непустой массив обязателен" }, origin);
    }

    const appUrl = Deno.env.get("APP_URL") || Deno.env.get("APP_PUBLIC_ORIGIN") || "https://skillpass.kz";
    const results: ResultItem[] = [];
    let created = 0;
    let skipped = 0;
    let failed = 0;

    const processOne = async (emp: EmployeeInput, index: number): Promise<void> => {
      const email = typeof emp.email === "string" ? emp.email.trim().toLowerCase() : "";
      if (!email) {
        results.push({ index, email: "", status: "failed", reason: "email обязателен" });
        failed++;
        return;
      }

      let password = typeof emp.password === "string" ? emp.password.trim() : "";
      if (!password || password.length < 6) {
        password = generatePassword();
      }

      const hire_date = typeof emp.hire_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(emp.hire_date.trim()) ? emp.hire_date.trim() : null;
      const full_name = typeof emp.login === "string" ? emp.login.trim() || null : null;
      let birth_year: number | null = null;
      if (emp.birth_year != null) {
        const n = typeof emp.birth_year === "number" ? emp.birth_year : parseInt(String(emp.birth_year), 10);
        if (!Number.isNaN(n) && n >= 1900 && n <= new Date().getFullYear()) birth_year = n;
      }
      const position = typeof emp.position === "string" ? emp.position.trim() || null : null;
      const department = typeof emp.department === "string" ? emp.department.trim() || null : null;

      const { data: createdUser, error: createErr } = await srv.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: full_name ?? "", role: "employee" },
        app_metadata: { role: "employee" },
      });

      if (createErr) {
        const msg = (createErr as any)?.message ?? "";
        if (msg.includes("already registered") || msg.includes("already exists") || msg.includes("User already registered")) {
          console.warn("[org-import-employees] User already exists, index=" + index + ", email=" + email);
          results.push({ index, email, status: "skipped", reason: "already_exists" });
          skipped++;
          return;
        }
        console.error("[org-import-employees] createUser error index=" + index + " email=" + email, createErr);
        results.push({ index, email, status: "failed", reason: msg });
        failed++;
        return;
      }

      if (!createdUser?.user) {
        results.push({ index, email, status: "failed", reason: "Не удалось создать пользователя" });
        failed++;
        return;
      }

      const newUserId = createdUser.user.id;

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
        console.error("[org-import-employees] profiles.upsert error index=" + index + " email=" + email, upsertErr);
        results.push({ index, email, status: "failed", reason: upsertErr.message });
        failed++;
        return;
      }

      const omRow = { org_id: orgId, user_id: newUserId, role: "employee" };
      const { error: omErr } = await srv.from("org_members").insert(omRow).then((r) => r.error);
      if (omErr) {
        await srv.from("org_members").insert({ organization_id: orgId, user_id: newUserId, role: "employee" }).then((r) => r.error);
      }

      try {
        await sendCredentialsEmailWithRetry(email, password, appUrl, `index=${index} email=${email}`);
      } catch (emailErr) {
        console.error("[org-import-employees] sendCredentialsEmail failed index=" + index + " email=" + email, emailErr);
        results.push({ index, email, status: "failed", reason: (emailErr as Error).message ?? "Ошибка отправки письма" });
        failed++;
        return;
      }

      // Событие "Вводный инструктаж" для созданного сотрудника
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
            console.error("[org-import-employees] Failed to create intro briefing event", evErr);
            introEventError = true;
          }
        }
      } catch (e) {
        console.error("[org-import-employees] Failed to create intro briefing event", e);
        introEventError = true;
      }

      // События по пожарной безопасности: только fire_intro. fire_primary и fire_repeat создаются после отметки в журнале.
      try {
        const { data: existingFireIntro } = await srv
          .from("briefing_events")
          .select("id")
          .eq("employee_id", newUserId)
          .eq("briefing_type", "fire_intro")
          .maybeSingle();
        if (!existingFireIntro) {
          const { data: callerProfile } = await srv.from("profiles").select("full_name, position").eq("id", callerId).maybeSingle();
          const instructorFio = (callerProfile?.full_name ?? "").trim() || (caller?.email ?? "").trim() || "—";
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
          await srv.from("briefing_events").insert({ ...basePayload, briefing_type: "fire_intro", scheduled_at: fireIntroAt.toISOString() });
        }
      } catch (e) {
        console.error("[org-import-employees] Fire safety events", e);
      }

      // События по антитеррористической защищённости: только atz_intro
      try {
        const { data: existingAtzIntro } = await srv
          .from("briefing_events")
          .select("id")
          .eq("employee_id", newUserId)
          .eq("briefing_type", "atz_intro")
          .maybeSingle();
        if (!existingAtzIntro) {
          const { data: callerProfile } = await srv.from("profiles").select("full_name, position").eq("id", callerId).maybeSingle();
          const instructorFio = (callerProfile?.full_name ?? "").trim() || (caller?.email ?? "").trim() || "—";
          const instructorPosition = (callerProfile?.position ?? "").trim() || null;
          const empNameSnap = (full_name ?? "").trim() || email || "—";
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
            employee_position_snapshot: position,
            employee_department_snapshot: department,
            employee_birth_year_snapshot: birth_year,
            instructor_name_snapshot: instructorFio,
            instructor_position_snapshot: instructorPosition,
          };
          await srv.from("briefing_events").insert({ ...basePayload, briefing_type: "atz_intro", scheduled_at: atzIntroAt.toISOString() });
        }
      } catch (e) {
        console.error("[org-import-employees] ATZ events", e);
      }

      results.push({ index, email, status: "created", ...(introEventError && { intro_event_error: true }) });
      created++;
    };

    // Ограничение параллельности: чанками по CONCURRENCY
    for (let i = 0; i < employees.length; i += CONCURRENCY) {
      const chunk = employees.slice(i, i + CONCURRENCY);
      await Promise.all(chunk.map((emp, j) => processOne(emp, i + j)));
    }

    const total = employees.length;
    return ok(
      {
        ok: true,
        total,
        created,
        skipped,
        failed,
        results: results.sort((a, b) => a.index - b.index),
      },
      origin,
    );
  } catch (e) {
    console.error("[org-import-employees] Unhandled error:", e);
    return fail("unhandled", e, origin);
  }
});
