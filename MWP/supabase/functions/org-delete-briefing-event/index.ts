// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED = new Set(
  ["http://localhost:3000", "http://127.0.0.1:3000", Deno.env.get("APP_PUBLIC_ORIGIN") ?? ""].filter(Boolean),
);
const cors = (origin: string | null, includeCT = true) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : (ALLOWED.size ? [...ALLOWED][0] : "*"),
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
  if (req.method !== "POST") return fail("method", "Use POST", origin);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) return fail("init", "Missing env", origin);
    const srv = createClient(url, srvKey);

    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "").trim();
    if (!jwt) return fail("auth", "No Authorization", origin);

    const { data: { user } } = await srv.auth.getUser(jwt);
    if (!user?.id) return fail("auth", "Unauthorized", origin);

    let body: any;
    try {
      const raw = await req.text();
      if (!raw?.trim()) return fail("input", "Body required", origin);
      body = JSON.parse(raw);
    } catch {
      return fail("input", "Invalid JSON", origin);
    }

    const eventId = body?.event_id ?? body?.eventId;
    if (!eventId || typeof eventId !== "string") return fail("input", "event_id required", origin);

    const { data: adminProfile } = await srv.from("profiles").select("role, organization_id").eq("id", user.id).maybeSingle();
    const isOrgAdmin = adminProfile?.role && ["org_admin", "admin", "owner", "super_admin"].includes(adminProfile.role);
    if (!isOrgAdmin || !adminProfile?.organization_id) return fail("forbidden", "Org-admin with organization required", origin);

    const { data: event, error: eventErr } = await srv
      .from("briefing_events")
      .select("id, organization_id, status, employee_id, employee_deleted_snapshot")
      .eq("id", eventId)
      .maybeSingle();

    if (eventErr || !event) return fail("event", eventErr?.message ?? "Event not found", origin);
    if (event.organization_id !== adminProfile.organization_id) return fail("forbidden", "Event not in your organization", origin);

    const isOrphaned = event.employee_id == null || event.employee_deleted_snapshot === true;
    if (!isOrphaned && event.status !== "assigned") {
      return fail("state", "Удалять можно только события со статусом «Назначено» (ещё не подписанные).", origin);
    }

    const { error: delErr } = await srv.from("briefing_events").delete().eq("id", eventId);
    if (delErr) return fail("delete", delErr.message, origin);

    return ok({ ok: true }, origin);
  } catch (e) {
    console.error("org-delete-briefing-event:", e);
    return fail("unhandled", e, origin);
  }
});
