// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED = new Set([
  "http://localhost:3000",
  Deno.env.get("APP_PUBLIC_ORIGIN") ?? "",
].filter(Boolean));

const cors = (origin: string | null, includeContentType = true) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
  ...(includeContentType && { "Content-Type": "application/json" }),
});

const ok = (body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status: 200, headers: cors(origin) });

const fail = (where: string, err: unknown, origin: string | null) => {
  const body = {
    ok: false,
    where,
    error:
      (err as any)?.message ??
      (typeof err === "string" ? err : JSON.stringify(err)),
  };
  // Всегда возвращаем 200, чтобы Supabase клиент мог правильно обработать ответ
  return ok(body, origin);
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") {
    return new Response(null, { 
      status: 200, 
      headers: cors(origin, false) 
    });
  }

  // Проверка метода запроса
  if (req.method !== "POST") {
    return fail("method:not-allowed", `Method ${req.method} not allowed. Use POST.`, origin);
  }

  try {
    console.log(`[admin-delete-organization] ${req.method} request received`);
    
    // 0) Инициализация
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!supabaseUrl || !serviceKey) {
      console.error("[admin-delete-organization] Missing secrets");
      return fail("init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    }
    const admin = createClient(supabaseUrl, serviceKey);

    // 1) Авторизация вызывающего
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) {
      console.error("[admin-delete-organization] No JWT token");
      return fail("auth:jwt", "No Authorization bearer token", origin);
    }

    const { data: caller, error: getUserErr } = await admin.auth.getUser(jwt);
    if (getUserErr || !caller?.user) {
      return fail("auth:getUser", getUserErr ?? "No user", origin);
    }
    const ownerId = caller.user.id;

    // 2) Проверка супер-админа
    try {
      let isSuper = false;

      const { data: roles, error: rolesErr } = await admin
        .from("rbac_user_roles")
        .select("role")
        .eq("user_id", ownerId);

      if (!rolesErr && roles?.some((r) => r.role === "super_admin")) isSuper = true;

      if (!isSuper) {
        const { data: prof } = await admin
          .from("profiles")
          .select("role")
          .eq("id", ownerId)
          .maybeSingle();

        const emails = (Deno.env.get("SUPER_ADMIN_EMAILS") || "")
          .split(",")
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean);

        const byProfile = prof?.role === "super_admin";
        const byList = emails.includes((caller.user.email ?? "").toLowerCase());
        isSuper = byProfile || byList;
      }

      if (!isSuper) {
        return fail("auth:forbidden", "Forbidden (not super_admin)", origin);
      }
    } catch (e) {
      return fail("auth:roles-check", e, origin);
    }

    // 3) Входные данные
    let payload: any;
    try {
      payload = await req.json();
      console.log(`[admin-delete-organization] Parsed payload:`, payload);
    } catch (e) {
      console.error("[admin-delete-organization] JSON parse error:", e);
      return fail("input:json", `Invalid JSON: ${e instanceof Error ? e.message : String(e)}`, origin);
    }

    const { organization_id } = payload;
    console.log(`[admin-delete-organization] organization_id: ${organization_id}`);

    if (!organization_id || typeof organization_id !== "string" || organization_id.trim() === "") {
      console.error("[admin-delete-organization] Invalid organization_id");
      return fail("input:validate", "organization_id is required and must be a non-empty string", origin);
    }

    // 4) Проверка, что организация существует
    const { data: targetOrg, error: targetErr } = await admin
      .from("organizations")
      .select("id, name")
      .eq("id", organization_id)
      .maybeSingle();

    if (targetErr || !targetOrg) {
      return fail("target:not-found", "Organization not found", origin);
    }

    // 5) Подсчет пользователей, связанных с организацией
    const { count: usersCount, error: countErr } = await admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", organization_id);

    if (countErr) {
      console.warn("Failed to count users:", countErr);
    }

    // 6) Отвязка пользователей от организации (установка organization_id в null)
    const { error: unlinkErr } = await admin
      .from("profiles")
      .update({ organization_id: null })
      .eq("organization_id", organization_id);

    if (unlinkErr) {
      console.warn("Failed to unlink users from organization:", unlinkErr);
      // Не критично, продолжаем удаление
    }

    // 7) Удаление организации
    const { error: delOrgErr } = await admin
      .from("organizations")
      .delete()
      .eq("id", organization_id);

    if (delOrgErr) {
      return fail("org.delete", delOrgErr, origin);
    }

    return ok({ 
      ok: true, 
      organizationId: organization_id,
      usersAffected: usersCount || 0 
    }, origin);
  } catch (e) {
    console.error("[admin-delete-organization] Unhandled error:", e);
    return fail("unhandled", e, req.headers.get("Origin"));
  }
});

