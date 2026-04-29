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
  // Гарантируем хотя бы по одному символу каждого типа
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += symbols[Math.floor(Math.random() * symbols.length)];
  
  // Заполняем остальное случайными символами
  for (let i = password.length; i < length; i++) {
    password += all[Math.floor(Math.random() * all.length)];
  }
  
  // Перемешиваем символы
  return password.split("").sort(() => Math.random() - 0.5).join("");
}

/** Отправка email через Resend */
async function sendCredentialsEmail(
  email: string,
  password: string,
  appUrl: string,
): Promise<void> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    throw new Error("RESEND_API_KEY not configured");
  }

  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "no-reply@skillpass.kz";
  const fromName = Deno.env.get("RESEND_FROM_NAME") ?? "SkillPass — обучение и сертификаты";
  const from = `${fromName} <${fromEmail}>`;
  const subject = "SkillPass: Ваша заявка одобрена";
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
          <h1>Ваша заявка одобрена!</h1>
        </div>
        <div class="content">
          <p>Здравствуйте!</p>
          <p>Ваша заявка на доступ к платформе SkillPass успешно одобрена.</p>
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

    // Проверка через SUPER_ADMIN_EMAILS (если настроено)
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
      .from("access_requests")
      .select("id, email, company_name, target_company_id, message, status, created_at")
      .eq("id", requestId)
      .maybeSingle();

    if (requestError || !request) {
      return fail("request:not-found", "Access request not found", origin);
    }

    if (request.status === "approved") {
      return fail("request:already-approved", "Request is already approved", origin);
    }

    if (!request.email || !request.email.trim()) {
      return fail("request:no-email", "Request has no email", origin);
    }

    const email = request.email.trim().toLowerCase();
    const orgId = request.target_company_id || null;

    // 5) Генерация пароля
    const password = generatePassword(14);

    // 6) Создание/обновление пользователя в Auth
    let userId: string;
    let userCreated = false;

    // Пытаемся создать пользователя
    const { data: created, error: createError } = await srv.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: request.company_name || "",
        role: "employee",
      },
      app_metadata: {
        role: "employee",
      },
    });

    if (createError) {
      // Если ошибка из-за того, что пользователь уже существует
      const errorMsg = (createError as any)?.message || "";
      if (errorMsg.includes("already registered") || errorMsg.includes("already exists") || errorMsg.includes("User already registered")) {
        // Пользователь существует - находим его и обновляем пароль
        const { data: existingUsers } = await srv.auth.admin.listUsers();
        const existingUser = existingUsers?.users?.find((u) => u.email?.toLowerCase() === email);
        
        if (!existingUser) {
          return fail("auth:user-not-found", "User exists but could not be found", origin);
        }

        userId = existingUser.id;
        const { error: updateError } = await srv.auth.admin.updateUserById(userId, {
          password,
          email_confirm: true,
        });
        
        if (updateError) {
          return fail("auth:update-password", `Failed to update password: ${updateError.message}`, origin);
        }
      } else {
        // Другая ошибка при создании
        return fail("auth:create-user", `Failed to create user: ${errorMsg}`, origin);
      }
    } else if (created?.user) {
      // Пользователь успешно создан
      userId = created.user.id;
      userCreated = true;
    } else {
      return fail("auth:create-user", "User creation returned no user", origin);
    }

    // 7) Создание/обновление профиля
    const profileRow: any = {
      id: userId,
      email,
      full_name: request.company_name || null,
      role: "employee",
      organization_id: orgId,
      created_by: callerId,
    };

    const { error: profileError } = await srv
      .from("profiles")
      .upsert(profileRow, { onConflict: "id" });

    if (profileError) {
      console.error("[approve-access-request] Profile upsert error:", profileError);
      // Если профиль не создался, но пользователь создан - это проблема, но не критично
      // Логируем и продолжаем
    }

    // 8) Обновление заявки
    const updateData: any = {
      status: "approved",
    };

    // Проверяем, есть ли поля approved_at и approved_by в таблице
    // Пытаемся обновить их, если они есть (не упадём, если их нет)
    try {
      const { error: updateRequestError } = await srv
        .from("access_requests")
        .update({
          ...updateData,
          approved_at: new Date().toISOString(),
          approved_by: callerId,
        })
        .eq("id", requestId);

      // Если ошибка из-за отсутствия полей - пробуем без них
      if (updateRequestError && updateRequestError.message?.includes("column")) {
        const { error: simpleUpdateError } = await srv
          .from("access_requests")
          .update(updateData)
          .eq("id", requestId);

        if (simpleUpdateError) {
          return fail("request:update", `Failed to update request: ${simpleUpdateError.message}`, origin);
        }
      } else if (updateRequestError) {
        return fail("request:update", `Failed to update request: ${updateRequestError.message}`, origin);
      }
    } catch (e) {
      // Fallback: обновляем только status
      const { error: fallbackError } = await srv
        .from("access_requests")
        .update(updateData)
        .eq("id", requestId);

      if (fallbackError) {
        return fail("request:update", `Failed to update request: ${fallbackError.message}`, origin);
      }
    }

    // 9) Отправка email
    const appUrl = Deno.env.get("APP_URL") || "https://skillpass.kz";
    let emailSent = false;
    let emailError: string | null = null;

    try {
      await sendCredentialsEmail(email, password, appUrl);
      emailSent = true;
    } catch (e) {
      emailError = (e as any)?.message || String(e);
      console.error("[approve-access-request] Email send error:", emailError);
      // НЕ возвращаем ошибку, если пользователь создан - это важно для админа
      // Вернём предупреждение в ответе
    }

    // 10) Возврат результата
    if (emailSent) {
      return ok(
        {
          ok: true,
          request_id: requestId,
          user_id: userId,
          email,
          user_created: userCreated,
        },
        origin,
      );
    } else {
      // Пользователь создан, но email не отправлен - возвращаем предупреждение
      return ok(
        {
          ok: true,
          request_id: requestId,
          user_id: userId,
          email,
          user_created: userCreated,
          warning: "User created but email not sent",
          email_error: emailError,
        },
        origin,
      );
    }
  } catch (e) {
    console.error("[approve-access-request] Unhandled error:", e);
    return fail("unhandled", e, origin);
  }
});
