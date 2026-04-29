import "jsr:@supabase/functions-js/edge-runtime.d.ts"

/**
 * Chat Proxy Edge Function - Публичный чат для лендинга
 * 
 * Архитектура:
 * - verify_jwt = false (публичный доступ, не требует авторизации Supabase)
 * - Защита через секретный заголовок x-chat-secret
 * - Секрет сравнивается с CHAT_SECRET из переменных окружения
 * - Проксирует запросы в n8n webhook
 * 
 * Переменные окружения:
 * - CHAT_SECRET: секретный ключ для проверки заголовка x-chat-secret (обязательно!)
 * - N8N_WEBHOOK_URL: URL webhook в n8n (обязательно!)
 * - N8N_WEBHOOK_SECRET: секрет для аутентификации с n8n (обязательно!)
 * 
 * Деплой:
 * 1. supabase secrets set CHAT_SECRET=ваш-секрет
 * 2. supabase functions deploy chat-proxy
 */

// Функция для получения CORS заголовков
// Разрешаем любые origins, так как защита обеспечивается секретным ключом x-chat-secret
const getCorsHeaders = (origin: string | null) => {
  // Для production используем конкретный origin, если он передан
  // Для localhost разрешаем все известные порты
  const allowedLocalOrigins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
  ]
  
  // Если origin передан и это localhost - проверяем список
  // Если это production (https://) - разрешаем
  // Иначе возвращаем "*" (можно заменить на конкретные домены для безопасности)
  let allowOrigin = "*"
  if (origin) {
    if (origin.startsWith("https://")) {
      // Production домены - разрешаем конкретный origin
      allowOrigin = origin
    } else if (allowedLocalOrigins.includes(origin)) {
      // Разрешённые localhost домены
      allowOrigin = origin
    }
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "x-chat-secret, content-type, x-client-info, apikey",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Credentials": "false",
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") ?? null
  const corsHeaders = getCorsHeaders(origin)

  // Обработка preflight OPTIONS запроса
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    })
  }

  try {
    // 1. Разрешаем только POST
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        {
          status: 405,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    // 2. Проверяем x-chat-secret заголовок
    const chatSecret = req.headers.get("x-chat-secret")
    const expectedSecret = Deno.env.get("CHAT_SECRET")

    if (!expectedSecret) {
      console.error("[chat-proxy] CHAT_SECRET не настроен в переменных окружения")
      return new Response(
        JSON.stringify({ error: "Server misconfigured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    if (!chatSecret || chatSecret !== expectedSecret) {
      console.warn("[chat-proxy] Неверный или отсутствующий x-chat-secret заголовок")
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    // 3. Проверяем JSON
    const contentType = req.headers.get("content-type") || ""
    if (!contentType.includes("application/json")) {
      return new Response(
        JSON.stringify({ error: "Expected application/json" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    // 4. Парсим тело запроса
    const { message, sessionId, userId } = await req.json()

    if (!message || typeof message !== "string") {
      return new Response(
        JSON.stringify({ error: "message is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    // 5. Берем секреты для n8n
    const N8N_WEBHOOK_URL = Deno.env.get("N8N_WEBHOOK_URL")
    const N8N_WEBHOOK_SECRET = Deno.env.get("N8N_WEBHOOK_SECRET")

    if (!N8N_WEBHOOK_URL || !N8N_WEBHOOK_SECRET) {
      return new Response(
        JSON.stringify({ error: "Server misconfigured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    // 6. Отправляем в n8n
    const response = await fetch(N8N_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-secret": N8N_WEBHOOK_SECRET,
      },
      
      body: JSON.stringify({
        message,
        sessionId: sessionId ?? crypto.randomUUID(),
        userId: userId ?? null,
        meta: { source: "skillpass-site" },
      }),
    })

    if (!response.ok) {
      const text = await response.text()
      return new Response(
        JSON.stringify({ error: "n8n error", details: text }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    const data = await response.json()

    if (!data?.reply) {
      return new Response(
        JSON.stringify({ error: "Invalid n8n response" }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      )
    }

    // 7. Возвращаем ответ фронту (всегда JSON)
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (e: any) {
    console.error("[chat-proxy] Ошибка:", e)
    const errorCorsHeaders = getCorsHeaders(req.headers.get("Origin") ?? null)
    return new Response(
      JSON.stringify({ error: e?.message ?? "Unknown error" }),
      {
        status: 500,
        headers: { ...errorCorsHeaders, "Content-Type": "application/json" },
      }
    )
  }
})
