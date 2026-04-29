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

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin, false) });
  if (req.method !== "POST") return fail("method:not-allowed", `Use POST, got ${req.method}`, origin);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) return fail("init:secrets", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    const srv = createClient(url, srvKey);

    // 1) auth
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) return fail("auth:jwt", "No Authorization bearer token", origin);

    const { data: who } = await srv.auth.getUser(jwt);
    const caller = who?.user;
    if (!caller) return fail("auth:getUser", "Unauthorized", origin);
    const callerId = caller.id;

    // 2) parse body
    let body: any;
    try {
      body = await req.json();
    } catch (e) {
      return fail("input:parse", "Invalid JSON body", origin);
    }

    const { user_id, password, full_name, role, responsibility_area, position } = body;

    if (!user_id) {
      return fail("input:user_id", "user_id is required", origin);
    }

    // 3) Проверяем права: super_admin или org_admin из той же организации
    const { data: callerProfile } = await srv
      .from("profiles")
      .select("role, organization_id")
      .eq("id", callerId)
      .single();

    if (!callerProfile) {
      return fail("auth:profile", "Caller profile not found", origin);
    }

    const isSuperAdmin = callerProfile.role === "super_admin";
    const isOrgAdmin = callerProfile.role === "org_admin";

    if (!isSuperAdmin && !isOrgAdmin) {
      return fail("auth:forbidden", "Forbidden: not admin", origin);
    }

    // Получаем профиль целевого пользователя
    const { data: targetProfile } = await srv
      .from("profiles")
      .select("id, role, organization_id")
      .eq("id", user_id)
      .single();

    if (!targetProfile) {
      return fail("input:not-found", "Target user not found", origin);
    }

    // Проверяем права org_admin: может обновлять только пользователей из своей организации
    if (isOrgAdmin && !isSuperAdmin) {
      if (!callerProfile.organization_id || callerProfile.organization_id !== targetProfile.organization_id) {
        return fail("auth:org", "Forbidden: can only update users from same organization", origin);
      }
    }

    const updates: Record<string, any> = {};

    // 4) Обновляем пароль, если указан
    if (password && password.trim()) {
      const { error: passwordError } = await srv.auth.admin.updateUserById(user_id, {
        password: password.trim(),
      });

      if (passwordError) {
        return fail("auth:password", `Password update failed: ${passwordError.message}`, origin);
      }
    }

    // Обновляем профиль
    if (full_name !== undefined) {
      updates.full_name = full_name?.trim() || null;
    }

    if (role !== undefined) {
      updates.role = role;
      
      // Обновляем rbac_user_roles
      if (role === "org_admin") {
        await srv.from("rbac_user_roles").upsert(
          { user_id, role: "org_admin" },
          { onConflict: "user_id,role" }
        );
      } else {
        await srv.from("rbac_user_roles").delete()
          .eq("user_id", user_id)
          .eq("role", "org_admin");
      }
    }

    if (responsibility_area !== undefined) {
      const finalRole = role !== undefined ? role : targetProfile.role;
      updates.responsibility_area = finalRole === "org_admin" && responsibility_area?.trim()
        ? responsibility_area.trim()
        : null;
    }

    if (position !== undefined) {
      updates.position = position != null && String(position).trim() ? String(position).trim() : null;
    }

    // 5) Обновляем профиль
    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await srv
        .from("profiles")
        .update(updates)
        .eq("id", user_id);

      if (updateError) {
        return fail("profiles:update", `Profile update failed: ${updateError.message}`, origin);
      }
    }

    return ok({ ok: true, user_id }, origin);
  } catch (error) {
    console.error("Error in admin-update-user:", error);
    return fail("exception", error, origin);
  }
});

