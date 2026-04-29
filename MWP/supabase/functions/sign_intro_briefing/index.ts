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
    const signatureText = body?.signature_text ?? body?.signatureText ?? "";

    if (!eventId || typeof eventId !== "string") return fail("input", "event_id required", origin);

    const { data: event, error: eventErr } = await srv
      .from("briefing_events")
      .select("id, employee_id, briefing_type, scheduled_at, status, instructor_fio, instructor_position, instructor_id")
      .eq("id", eventId)
      .maybeSingle();

    if (eventErr || !event) return fail("event", eventErr?.message ?? "Event not found", origin);
    if (event.employee_id !== uid) return fail("forbidden", "Not your event", origin);
    if (event.briefing_type !== "intro") return fail("forbidden", "Only intro briefing", origin);
    if (event.status !== "assigned") return fail("state", "Event already signed or closed", origin);

    const now = new Date();
    const scheduledAt = new Date(event.scheduled_at);
    if (scheduledAt > now) return fail("time", "scheduled_at must be in the past to sign", origin);

    const { data: profile } = await srv
      .from("profiles")
      .select("full_name, organization_id, birth_year, position, department")
      .eq("id", uid)
      .maybeSingle();

    const rawName = (profile?.full_name ?? "").trim();
    const fallbackEmail = (user?.email ?? "").trim();
    const employeeFio = rawName || fallbackEmail || "Без имени";
    const briefingDate = event.scheduled_at.slice(0, 10);

    let instructorFio = (event.instructor_fio ?? "").trim() || null;
    let instructorPosition = (event.instructor_position ?? "").trim() || null;
    if (!instructorFio && profile?.organization_id) {
      const { data: orgAdmin } = await srv
        .from("profiles")
        .select("full_name, position")
        .eq("organization_id", profile.organization_id)
        .in("role", ["org_admin", "admin", "owner", "super_admin"])
        .limit(1)
        .maybeSingle();
      if (orgAdmin) {
        instructorFio = (orgAdmin.full_name ?? "").trim() || "—";
        instructorPosition = (orgAdmin.position ?? "").trim() || null;
      }
    }
    if (!instructorFio) instructorFio = "—";

    const { data: journalRow, error: journalErr } = await srv
      .from("briefing_journal_entries")
      .insert({
        org_id: profile?.organization_id ?? null,
        employee_id: uid,
        employee_fio: employeeFio,
        birth_year: profile?.birth_year ?? null,
        position: profile?.position ?? null,
        department: profile?.department ?? null,
        briefing_type: "intro",
        briefing_date: briefingDate,
        instructor_fio: instructorFio,
        instructor_position: instructorPosition,
        instructor_id: event.instructor_id ?? null,
        employee_signed_at: now.toISOString(),
        instructor_signed_at: null,
        instructor_signature_text: null,
        status: "pending",
        next_due_at: null,
      })
      .select("id")
      .single();

    if (journalErr || !journalRow) return fail("journal", journalErr?.message ?? "Failed to create journal entry", origin);

    const { error: updateErr } = await srv
      .from("briefing_events")
      .update({
        employee_signed_at: now.toISOString(),
        employee_signature_text: String(signatureText).slice(0, 2000),
        status: "closed",
        journal_entry_id: journalRow.id,
      })
      .eq("id", eventId);

    if (updateErr) return fail("update", updateErr.message, origin);

    return ok({ ok: true, journal_entry_id: journalRow.id }, origin);
  } catch (e) {
    console.error("sign_intro_briefing error:", e);
    return fail("unhandled", e, origin);
  }
});
