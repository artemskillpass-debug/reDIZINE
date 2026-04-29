// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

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

const respond = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: cors(origin) });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors(origin, false) });
  }

  if (req.method !== "POST") {
    return respond(405, { ok: false, error: "Method not allowed" }, origin);
  }

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) {
      return respond(500, { ok: false, error: "Missing server configuration" }, origin);
    }

    const srv = createClient(url, srvKey);

    // Проверяем JWT — должен быть org_admin
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^\s*Bearer\s+/i, "").trim();
    if (!jwt) {
      return respond(401, { ok: false, error: "Authorization token required" }, origin);
    }

    const { data: authData, error: authError } = await srv.auth.getUser(jwt);
    if (authError || !authData?.user) {
      return respond(401, { ok: false, error: "Invalid or expired token" }, origin);
    }

    const callerId = authData.user.id;

    const { data: profile, error: profileErr } = await srv
      .from("profiles")
      .select("role, organization_id")
      .eq("id", callerId)
      .maybeSingle();

    if (profileErr || !profile) {
      return respond(500, { ok: false, error: "Failed to load user profile" }, origin);
    }

    if (profile.role !== "org_admin") {
      return respond(403, { ok: false, error: "Only org_admin can generate sync tokens" }, origin);
    }

    const orgId = profile.organization_id;
    if (!orgId) {
      return respond(403, { ok: false, error: "User is not associated with any organization" }, origin);
    }

    // Генерируем новый токен через pgcrypto
    const { data: tokenData, error: tokenErr } = await srv
      .rpc("generate_sync_token")
      .single();

    let newToken: string;

    if (tokenErr || !tokenData) {
      // Fallback: генерируем токен на стороне Deno если RPC недоступна
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      newToken = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
    } else {
      newToken = tokenData as string;
    }

    // Сохраняем токен в organizations
    const { error: updateErr } = await srv
      .from("organizations")
      .update({
        sync_token: newToken,
        sync_token_created_at: new Date().toISOString(),
      })
      .eq("id", orgId);

    if (updateErr) {
      console.error("[generate-sync-token] update error:", updateErr);
      return respond(500, { ok: false, error: "Failed to save sync token" }, origin);
    }

    return respond(200, {
      ok: true,
      token: newToken,
      org_id: orgId,
    }, origin);
  } catch (e) {
    console.error("[generate-sync-token] Unhandled error:", e);
    return respond(500, { ok: false, error: (e as Error)?.message ?? "Internal error" }, origin);
  }
});
