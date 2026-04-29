// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

/** CORS — по аналогии с approve-course-purchase */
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

/** Отправка email через Resend: приветствие, курсы, данные для входа (или «используйте существующий пароль»), доступ до даты при limit_access */
async function sendUserWithCoursesEmail(
  email: string,
  password: string | null,
  courses: Array<{ id: string; title: string }>,
  appUrl: string,
  limitAccess: boolean,
  accessUntil: string | null,
): Promise<void> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    throw new Error("RESEND_API_KEY not configured");
  }

  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "no-reply@skillpass.kz";
  const fromName = Deno.env.get("RESEND_FROM_NAME") ?? "SkillPass — обучение и сертификаты";
  const from = `${fromName} <${fromEmail}>`;
  const subject = "Доступ к курсам SkillPass";

  const coursesList = courses.length ? courses.map((c) => `• ${c.title}`).join("<br>") : "—";
  const passwordSection = password
    ? `
      <div class="credential-item">
        <div class="label">Пароль:</div>
        <div class="value">${password}</div>
      </div>
    `
    : '<p style="color: #666; font-size: 14px;">Используйте ваш существующий пароль для входа.</p>';

  const accessUntilSection =
    limitAccess && accessUntil
      ? `<p style="margin-top: 16px; color: #666; font-size: 14px;"><strong>Доступ до:</strong> ${new Date(accessUntil).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })}</p>`
      : "";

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
        .courses-list { background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10B981; }
        .button { display: inline-block; background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
        .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Вам открыт доступ к курсам</h1>
        </div>
        <div class="content">
          <p>Здравствуйте!</p>
          <p>Вам назначены курсы на платформе SkillPass.</p>
          
          <div class="courses-list">
            <p style="margin-top: 0;"><strong>Курсы:</strong></p>
            <div>${coursesList}</div>
          </div>
          ${accessUntilSection}

          <div class="credentials">
            <p style="margin-top: 0;"><strong>Данные для входа:</strong></p>
            <div class="credential-item">
              <div class="label">Email:</div>
              <div class="value">${email}</div>
            </div>
            ${passwordSection}
          </div>
          
          <p>Пожалуйста, сохраните эти данные в безопасном месте.</p>
          <p style="text-align: center;">
            <a href="${appUrl}/login" class="button">Войти в систему</a>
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
      Authorization: `Bearer ${resendApiKey}`,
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
      return fail("init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    }
    const srv = createClient(url, srvKey);

    // Проверка авторизации
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) {
      return fail("auth:jwt", "No Authorization bearer token", origin);
    }

    const { data: u } = await srv.auth.getUser(jwt);
    const caller = u?.user;
    if (!caller) {
      return fail("auth:getUser", "Unauthorized", origin);
    }
    const callerId = caller.id;

    // Проверка прав: только super_admin (как в approve-course-purchase)
    let isSuper = false;
    const { data: rolesTbl } = await srv.from("rbac_user_roles").select("role").eq("user_id", callerId);
    if (rolesTbl?.some((r: any) => r.role === "super_admin")) {
      isSuper = true;
    }
    if (!isSuper) {
      const { data: prof } = await srv.from("profiles").select("role").eq("id", callerId).maybeSingle();
      if (prof?.role === "super_admin") {
        isSuper = true;
      }
    }
    if (!isSuper) {
      const allow = (Deno.env.get("SUPER_ADMIN_EMAILS") || "")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (allow.includes((caller.email ?? "").toLowerCase())) {
        isSuper = true;
      }
    }
    if (!isSuper) {
      return fail("auth:forbidden", "Forbidden: only super_admin can create user with courses", origin);
    }

    // Парсинг тела
    let body: any;
    try {
      const raw = await req.text();
      if (!raw || raw.trim() === "") {
        return fail("input:empty", "Request body is empty", origin);
      }
      body = JSON.parse(raw.trim());
    } catch (e) {
      return fail("input:parse", `Invalid JSON: ${(e as any)?.message}`, origin);
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const fullName = body.full_name != null ? String(body.full_name).trim() || null : null;
    const password = typeof body.password === "string" ? body.password : "";
    const courseIds = Array.isArray(body.course_ids) ? body.course_ids.filter((id: any) => typeof id === "string") : [];
    const limitAccess = body.limit_access === true || body.limit_access === "true";
    const accessUntil =
      limitAccess && body.access_until && typeof body.access_until === "string"
        ? new Date(body.access_until).toISOString()
        : null;

    if (!email) {
      return fail("input:email", "email is required", origin);
    }
    if (!password) {
      return fail("input:password", "password is required", origin);
    }

    // Курсы: только опубликованные по переданным id
    let courses: Array<{ id: string; title: string }> = [];
    if (courseIds.length > 0) {
      const { data: coursesRows, error: coursesErr } = await srv
        .from("courses")
        .select("id, title")
        .in("id", courseIds)
        .eq("status", "published");
      if (coursesErr) {
        return fail("courses:fetch", `Failed to fetch courses: ${coursesErr.message}`, origin);
      }
      courses = (coursesRows || []).map((c: any) => ({ id: c.id, title: c.title || c.id }));
    }

    // Создание/поиск пользователя
    let userId: string;
    let userCreated = false;
    let passwordToSend: string | null = password;

    const { data: created, error: createError } = await srv.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName ?? "", role: "employee" },
      app_metadata: { role: "employee" },
    });

    if (createError) {
      const msg = (createError as any)?.message || "";
      if (
        msg.includes("already registered") ||
        msg.includes("already exists") ||
        msg.includes("User already registered")
      ) {
        const { data: listData } = await srv.auth.admin.listUsers();
        const existingUser = listData?.users?.find((u) => u.email?.toLowerCase() === email);
        if (!existingUser) {
          return fail("auth:user-not-found", "User exists but could not be found", origin);
        }
        userId = existingUser.id;
        passwordToSend = null;
      } else {
        return fail("auth:create-user", `Failed to create user: ${msg}`, origin);
      }
    } else if (created?.user) {
      userId = created.user.id;
      userCreated = true;
    } else {
      return fail("auth:create-user", "User creation returned no user", origin);
    }

    // Профиль
    const { error: profileErr } = await srv
      .from("profiles")
      .upsert(
        {
          id: userId,
          email,
          full_name: fullName,
          role: "employee",
          created_by: callerId,
        },
        { onConflict: "id" },
      );
    if (profileErr) {
      return fail("profiles:upsert", profileErr.message, origin);
    }

    // Назначение курсов: та же схема, что в модалке «Назначить курс» — assignments с expires_at
    const expiresAt = limitAccess && accessUntil ? accessUntil : null;
    const coursesGranted: Array<{ id: string; title: string }> = [];

    for (const course of courses) {
      const row = {
        course_id: course.id,
        user_id: userId,
        status: "assigned",
        expires_at: expiresAt,
      };
      const { error: assignErr } = await srv
        .from("assignments")
        .upsert(row, { onConflict: "course_id,user_id" });
      if (!assignErr) {
        coursesGranted.push({ id: course.id, title: course.title });
      }
    }

    // Email
    const appUrl = Deno.env.get("APP_URL") || "https://skillpass.kz";
    let emailSent = false;
    let emailError: string | undefined;

    try {
      await sendUserWithCoursesEmail(
        email,
        passwordToSend,
        coursesGranted,
        appUrl,
        limitAccess,
        accessUntil,
      );
      emailSent = true;
    } catch (e) {
      emailError = (e as any)?.message ?? String(e);
    }

    return ok(
      {
        ok: true,
        user_id: userId,
        user_created: userCreated,
        courses_granted: coursesGranted,
        limit_access: limitAccess,
        access_until: accessUntil,
        email_sent: emailSent,
        ...(emailError && { email_error: emailError }),
      },
      origin,
    );
  } catch (e) {
    console.error("[admin-create-user-with-courses] Unhandled error:", e);
    return fail("unhandled", e, origin);
  }
});
