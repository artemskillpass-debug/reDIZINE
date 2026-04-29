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

/** Генерация безопасного пароля */
function generatePassword(length: number = 14): string {
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const numbers = "0123456789";
  const symbols = "!@#$%^&*";
  const all = lowercase + uppercase + numbers + symbols;
  
  let password = "";
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += symbols[Math.floor(Math.random() * symbols.length)];
  
  for (let i = password.length; i < length; i++) {
    password += all[Math.floor(Math.random() * all.length)];
  }
  
  return password.split("").sort(() => Math.random() - 0.5).join("");
}

/** Отправка email через Resend */
async function sendCourseAccessEmail(
  email: string,
  password: string | null,
  courses: Array<{ title: string; id: string }>,
  appUrl: string,
): Promise<void> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    throw new Error("RESEND_API_KEY not configured");
  }

  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "no-reply@skillpass.kz";
  const fromName = Deno.env.get("RESEND_FROM_NAME") ?? "SkillPass — обучение и сертификаты";
  const from = `${fromName} <${fromEmail}>`;
  const subject = "Доступ к курсу SkillPass";
  
  const coursesList = courses.map(c => `• ${c.title}`).join("<br>");
  const passwordSection = password 
    ? `
      <div class="credential-item">
        <div class="label">Пароль:</div>
        <div class="value">${password}</div>
      </div>
    `
    : '<p style="color: #666; font-size: 14px;">Используйте ваш существующий пароль для входа.</p>';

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
          <h1>Ваша покупка одобрена!</h1>
        </div>
        <div class="content">
          <p>Здравствуйте!</p>
          <p>Ваша заявка на покупку курса успешно одобрена.</p>
          
          <div class="courses-list">
            <p style="margin-top: 0;"><strong>Вам открыт доступ к курсам:</strong></p>
            <div>${coursesList}</div>
          </div>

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
    throw new Error(`Resend API error: ${response.status} ${errorText}`);
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin, false) });
  if (req.method !== "POST") return fail("method:not-allowed", `Use POST, got ${req.method}`, origin);

  try {
    // 0) Инициализация
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) {
      return fail("init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    }
    const srv = createClient(url, srvKey);

    // 1) Проверка авторизации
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

    // 2) Проверка прав: только super_admin
    let isSuper = false;
    const { data: rolesTbl } = await srv
      .from("rbac_user_roles")
      .select("role")
      .eq("user_id", callerId);
    if (rolesTbl?.some((r: any) => r.role === "super_admin")) {
      isSuper = true;
    }

    if (!isSuper) {
      const { data: prof } = await srv
        .from("profiles")
        .select("role")
        .eq("id", callerId)
        .maybeSingle();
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
      return fail("auth:forbidden", "Forbidden: only super_admin can approve requests", origin);
    }

    // 3) Парсинг тела запроса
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

    const requestId = body.request_id || body.requestId || body.id;
    if (!requestId) {
      return fail("input:request_id", "request_id is required", origin);
    }

    // 4) Получение заявки
    const { data: request, error: requestError } = await srv
      .from("course_purchase_requests")
      .select("id, contact_email, contact_person, company_name, courses_data, status, created_at")
      .eq("id", requestId)
      .maybeSingle();

    if (requestError || !request) {
      return fail("request:not-found", "Course purchase request not found", origin);
    }

    if (request.status !== "pending" && request.status !== "in_progress") {
      return fail("request:already-processed", `Request is already ${request.status}`, origin);
    }

    if (!request.contact_email || !request.contact_email.trim()) {
      return fail("request:no-email", "Request has no contact_email", origin);
    }

    const email = request.contact_email.trim().toLowerCase();
    const fullName = request.contact_person || request.company_name || null;

    // 5) Получение курсов из courses_data
    let coursesData: any[] = [];
    if (request.courses_data && Array.isArray(request.courses_data)) {
      coursesData = request.courses_data;
    } else if (request.courses_data && typeof request.courses_data === 'string') {
      try {
        coursesData = JSON.parse(request.courses_data);
      } catch (e) {
        console.error("[approve-course-purchase] Failed to parse courses_data:", e);
      }
    }

    if (coursesData.length === 0) {
      return fail("request:no-courses", "No courses found in courses_data", origin);
    }

    // 6) Находим курсы по title в таблице courses
    const courseTitles = coursesData.map((c: any) => c.title).filter(Boolean);
    if (courseTitles.length === 0) {
      return fail("request:no-course-titles", "No course titles found in courses_data", origin);
    }

    const { data: courses, error: coursesError } = await srv
      .from("courses")
      .select("id, title")
      .in("title", courseTitles)
      .eq("status", "published");

    if (coursesError) {
      return fail("courses:fetch", `Failed to fetch courses: ${coursesError.message}`, origin);
    }

    if (!courses || courses.length === 0) {
      return fail("courses:not-found", `No published courses found for titles: ${courseTitles.join(", ")}`, origin);
    }

    const foundCourseIds = courses.map((c: any) => c.id);
    const foundCourseTitles = courses.map((c: any) => c.title);

    // 7) Создание/получение пользователя
    let userId: string;
    let password: string | null = null;
    let userCreated = false;

    // Генерируем пароль заранее
    const newPassword = generatePassword(14);

    const { data: created, error: createError } = await srv.auth.admin.createUser({
      email,
      password: newPassword,
      email_confirm: true,
      user_metadata: {
        full_name: fullName || "",
        role: "employee",
      },
      app_metadata: {
        role: "employee",
      },
    });

    if (createError) {
      const errorMsg = (createError as any)?.message || "";
      if (errorMsg.includes("already registered") || errorMsg.includes("already exists") || errorMsg.includes("User already registered")) {
        // Пользователь существует - находим его
        const { data: existingUsers } = await srv.auth.admin.listUsers();
        const existingUser = existingUsers?.users?.find((u) => u.email?.toLowerCase() === email);
        
        if (!existingUser) {
          return fail("auth:user-not-found", "User exists but could not be found", origin);
        }

        userId = existingUser.id;
        // Пароль не нужен для существующего пользователя
        password = null;
      } else {
        return fail("auth:create-user", `Failed to create user: ${errorMsg}`, origin);
      }
    } else if (created?.user) {
      userId = created.user.id;
      password = newPassword;
      userCreated = true;
    } else {
      return fail("auth:create-user", "User creation returned no user", origin);
    }

    // 9) Создание/обновление профиля
    const profileRow: any = {
      id: userId,
      email,
      full_name: fullName,
      role: "employee",
      created_by: callerId,
    };

    const { error: profileError } = await srv
      .from("profiles")
      .upsert(profileRow, { onConflict: "id" });

    if (profileError) {
      console.error("[approve-course-purchase] Profile upsert error:", profileError);
    }

    // 10) Выдача доступа к курсам (создание assignments)
    const assignmentsToCreate = foundCourseIds.map((courseId: string) => ({
      course_id: courseId,
      user_id: userId,
      status: "assigned",
      progress: 0,
    }));

    const coursesGranted: string[] = [];
    for (const assignment of assignmentsToCreate) {
      const { error: assignmentError } = await srv
        .from("assignments")
        .upsert(assignment, { onConflict: "course_id,user_id" });

      if (!assignmentError) {
        const course = courses.find((c: any) => c.id === assignment.course_id);
        if (course) {
          coursesGranted.push(course.title);
        }
      } else {
        console.warn(`[approve-course-purchase] Failed to create assignment for course ${assignment.course_id}:`, assignmentError);
      }
    }

    if (coursesGranted.length === 0) {
      return fail("assignments:failed", "Failed to grant access to any courses", origin);
    }

    // 11) Обновление заявки
    const updateData: any = {
      status: "approved",
    };

    try {
      const { error: updateRequestError } = await srv
        .from("course_purchase_requests")
        .update({
          ...updateData,
          approved_at: new Date().toISOString(),
          approved_by: callerId,
        })
        .eq("id", requestId);

      if (updateRequestError && updateRequestError.message?.includes("column")) {
        const { error: simpleUpdateError } = await srv
          .from("course_purchase_requests")
          .update(updateData)
          .eq("id", requestId);

        if (simpleUpdateError) {
          return fail("request:update", `Failed to update request: ${simpleUpdateError.message}`, origin);
        }
      } else if (updateRequestError) {
        return fail("request:update", `Failed to update request: ${updateRequestError.message}`, origin);
      }
    } catch (e) {
      const { error: fallbackError } = await srv
        .from("course_purchase_requests")
        .update(updateData)
        .eq("id", requestId);

      if (fallbackError) {
        return fail("request:update", `Failed to update request: ${fallbackError.message}`, origin);
      }
    }

    // 12) Отправка email
    const appUrl = Deno.env.get("APP_URL") || "https://skillpass.kz";
    let emailSent = false;
    let emailError: string | null = null;

    try {
      const coursesForEmail = courses.filter((c: any) => coursesGranted.includes(c.title));
      await sendCourseAccessEmail(email, password, coursesForEmail, appUrl);
      emailSent = true;
    } catch (e) {
      emailError = (e as any)?.message || String(e);
      console.error("[approve-course-purchase] Email send error:", emailError);
    }

    // 13) Возврат результата
    return ok(
      {
        ok: true,
        request_id: requestId,
        user_id: userId,
        user_created: userCreated,
        courses_granted: coursesGranted,
        email_sent: emailSent,
        ...(emailError && { email_error: emailError }),
      },
      origin,
    );
  } catch (e) {
    console.error("[approve-course-purchase] Unhandled error:", e);
    return fail("unhandled", e, origin);
  }
});
