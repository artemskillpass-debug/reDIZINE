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
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: cors(origin, false) });
  }
  if (req.method !== "POST") return fail("method", "Use POST", origin);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !srvKey) return fail("init", "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", origin);
    const srv = createClient(url, srvKey);

    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) return fail("auth", "No Authorization bearer token", origin);

    const { data: { user } } = await srv.auth.getUser(jwt);
    const uid = user?.id;
    if (!uid) return fail("auth", "Unauthorized", origin);

    let body: any;
    try {
      const raw = await req.text();
      if (!raw?.trim()) return fail("input", "Body is empty", origin);
      body = JSON.parse(raw);
    } catch {
      return fail("input", "Invalid JSON body", origin);
    }

    const eventId = body?.event_id ?? body?.eventId;
    const scheduledAtRaw = body?.scheduled_at ?? body?.scheduledAt ?? null;
    const location = body?.location ?? body?.place ?? null;

    if (!eventId || typeof eventId !== "string") return fail("input", "event_id required", origin);
    if (!scheduledAtRaw) return fail("input", "scheduled_at required", origin);

    const scheduledAt = new Date(scheduledAtRaw);
    if (Number.isNaN(scheduledAt.getTime())) return fail("input", "scheduled_at must be valid ISO date", origin);

    const { data: event, error: eventErr } = await srv
      .from("briefing_events")
      .select("id, employee_id, briefing_type, status")
      .eq("id", eventId)
      .maybeSingle();

    if (eventErr || !event) return fail("event", eventErr?.message ?? "Event not found", origin);
    const editableTypes = ["primary", "repeat", "fire_primary", "fire_repeat", "fire_unplanned", "fire_targeted", "labor_unplanned", "labor_targeted", "atz_primary", "atz_repeat"];
    if (!editableTypes.includes(event.briefing_type)) return fail("forbidden", "Only primary/repeat/unplanned/targeted briefing (ОТ, ПБ, АТЗ) can be rescheduled here", origin);
    if (event.status !== "assigned") return fail("state", "Only events with status assigned can be edited", origin);

    const { data: adminProfile } = await srv.from("profiles").select("role, organization_id").eq("id", uid).maybeSingle();
    const isOrgAdmin = adminProfile?.role && ["org_admin", "admin", "owner", "super_admin"].includes(adminProfile.role);
    if (!isOrgAdmin || !adminProfile?.organization_id) return fail("forbidden", "Org-admin with organization required", origin);

    const { data: empProfile } = await srv.from("profiles").select("organization_id").eq("id", event.employee_id).maybeSingle();
    if (empProfile?.organization_id !== adminProfile.organization_id) return fail("forbidden", "Employee not in your organization", origin);

    const updatePayload: Record<string, unknown> = {
      scheduled_at: scheduledAt.toISOString(),
    };
    if (location !== undefined) updatePayload.location = location == null || String(location).trim() === "" ? null : String(location).trim();

    const { error: updateErr } = await srv
      .from("briefing_events")
      .update(updatePayload)
      .eq("id", eventId);

    if (updateErr) return fail("update", updateErr.message, origin);

    return ok({ ok: true }, origin);
  } catch (e) {
    console.error("update_briefing_event_schedule error:", e);
    return fail("unhandled", e, origin);
  }
});
