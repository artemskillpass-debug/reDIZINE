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

function addDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}
function addMonths(d: Date, months: number): Date {
  const out = new Date(d);
  out.setMonth(out.getMonth() + months);
  return out;
}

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
      .select("id, employee_id, organization_id, briefing_type, scheduled_at, status, instructor_fio, instructor_position, instructor_id, unplanned_reason")
      .eq("id", eventId)
      .maybeSingle();

    if (eventErr || !event) return fail("event", eventErr?.message ?? "Event not found", origin);
    if (event.employee_id !== uid) return fail("forbidden", "Not your event", origin);
    const bt = typeof event.briefing_type === "string" ? event.briefing_type.trim() : "";
    const isFire = ["fire_intro", "fire_primary", "fire_repeat", "fire_unplanned", "fire_targeted"].includes(bt);
    const isAtz = ["atz_intro", "atz_primary", "atz_repeat", "atz_instruction"].includes(bt);
    const isLabor = ["intro", "primary", "repeat", "labor_unplanned", "labor_targeted"].includes(bt);
    if (!isFire && !isAtz && !isLabor) return fail("forbidden", `Unknown briefing type: ${JSON.stringify(event.briefing_type)}`, origin);
    if (event.status !== "assigned") return fail("state", "Event already signed or closed", origin);

    const journalDomain = isFire ? "fire" : isAtz ? "antiterror" : "labor";
    const mappedBriefingType = isFire
      ? (bt === "fire_intro" ? "intro" : bt === "fire_primary" ? "primary" : bt === "fire_repeat" ? "repeat" : bt === "fire_unplanned" ? "unplanned" : "targeted")
      : isAtz
        ? (bt === "atz_instruction" ? "intro" : event.briefing_type === "atz_intro" ? "intro" : event.briefing_type === "atz_primary" ? "primary" : "repeat")
        : (bt === "labor_unplanned" ? "unplanned" : bt === "labor_targeted" ? "targeted" : event.briefing_type);

    const now = new Date();
    const scheduledAt = new Date(event.scheduled_at);
    if (scheduledAt > now) return fail("time", "scheduled_at must be in the past to sign", origin);

    // Профиль сотрудника: ФИО и поля для журнала из public.profiles (id = auth.uid())
    const { data: profile } = await srv
      .from("profiles")
      .select("full_name, organization_id, birth_year, position, department")
      .eq("id", uid)
      .maybeSingle();

    // employee_fio: только из профиля (full_name) или auth (email), никогда не записывать '-' или '—'
    const rawName = (profile?.full_name ?? "").trim();
    const fallbackEmail = (user?.email ?? "").trim();
    const employeeFio = rawName || fallbackEmail || "Без имени";
    const briefingDate = event.scheduled_at.slice(0, 10);

    // Инструктор: из события (instructor_fio/instructor_position), иначе — любой org-admin организации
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

    const trainingKind = mappedBriefingType === "primary" || mappedBriefingType === "repeat"
      ? mappedBriefingType
      : null;

    // ОТ: reason для всех типов — авто-текст для intro/primary/repeat, из события для unplanned/targeted
    const LABOR_REASON_INTRO = "Вводный инструктаж при приеме на работу (первичный допуск)";
    const LABOR_REASON_PRIMARY = "Первичный инструктаж на рабочем месте (допуск к самостоятельной работе)";
    const LABOR_REASON_REPEAT = "Плановый повторный инструктаж (в установленный срок)";
    let reasonForJournal: string | null = null;
    if (journalDomain === "labor") {
      if (mappedBriefingType === "intro") reasonForJournal = LABOR_REASON_INTRO;
      else if (mappedBriefingType === "primary") reasonForJournal = LABOR_REASON_PRIMARY;
      else if (mappedBriefingType === "repeat") reasonForJournal = LABOR_REASON_REPEAT;
      else if ((mappedBriefingType === "unplanned" || mappedBriefingType === "targeted") && (event as any).unplanned_reason)
        reasonForJournal = String((event as any).unplanned_reason).trim().slice(0, 2000);
    } else if (mappedBriefingType === "unplanned" && (event as any).unplanned_reason) {
      reasonForJournal = String((event as any).unplanned_reason).trim().slice(0, 2000);
    }

    // АТЗ MVP: подпись проводившего ставится в момент отметки сотрудника (instructor_signed_at = now).
    const atzInstructorSignedAt = isAtz ? now.toISOString() : null;
    const journalPayload: Record<string, unknown> = {
      org_id: profile?.organization_id ?? null,
      employee_id: uid,
      employee_fio: employeeFio,
      birth_year: profile?.birth_year ?? null,
      position: profile?.position ?? null,
      department: profile?.department ?? null,
      briefing_type: mappedBriefingType,
      training_kind: trainingKind,
      journal_domain: journalDomain,
      briefing_date: briefingDate,
      instructor_fio: instructorFio,
      instructor_position: instructorPosition,
      instructor_id: event.instructor_id ?? null,
      employee_signed_at: now.toISOString(),
      instructor_signed_at: atzInstructorSignedAt,
      instructor_signature_text: null,
      status: "pending",
      next_due_at: null,
    };
    if (reasonForJournal !== null) (journalPayload as any).unplanned_reason = reasonForJournal;

    const { data: journalRow, error: journalErr } = await srv
      .from("briefing_journal_entries")
      .insert(journalPayload)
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

    let nextEvent: { id: string; briefing_type: string; scheduled_at: string } | null = null;

    const basePayloadFire = {
      employee_id: uid,
      organization_id: profile?.organization_id ?? event?.organization_id ?? null,
      status: "assigned",
      created_by: uid,
      location: null,
      instructor_id: event?.instructor_id ?? null,
      instructor_fio: instructorFio,
      instructor_position: instructorPosition,
      employee_name_snapshot: (profile?.full_name ?? "").trim() || (user?.email ?? "") || "—",
      employee_position_snapshot: profile?.position ?? null,
      employee_department_snapshot: profile?.department ?? null,
      employee_birth_year_snapshot: profile?.birth_year ?? null,
      instructor_name_snapshot: instructorFio,
      instructor_position_snapshot: instructorPosition,
    };

    if (event.briefing_type === "fire_intro") {
      const { data: existingFirePrimary } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", uid)
        .eq("briefing_type", "fire_primary")
        .maybeSingle();
      if (!existingFirePrimary) {
        const nextScheduled = addDays(now, 1);
        nextScheduled.setHours(9, 0, 0, 0);
        const { data: inserted } = await srv.from("briefing_events").insert({
          ...basePayloadFire,
          briefing_type: "fire_primary",
          scheduled_at: nextScheduled.toISOString(),
        }).select("id, briefing_type, scheduled_at").maybeSingle();
        if (inserted) nextEvent = inserted;
      }
    } else if (event.briefing_type === "atz_intro") {
      const { data: existingAtzPrimary } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", uid)
        .eq("briefing_type", "atz_primary")
        .maybeSingle();
      if (!existingAtzPrimary) {
        const nextScheduled = addDays(now, 1);
        nextScheduled.setHours(9, 0, 0, 0);
        const { data: inserted } = await srv.from("briefing_events").insert({
          ...basePayloadFire,
          briefing_type: "atz_primary",
          scheduled_at: nextScheduled.toISOString(),
        }).select("id, briefing_type, scheduled_at").maybeSingle();
        if (inserted) nextEvent = inserted;
      }
    } else if (event.briefing_type === "atz_primary") {
      const { data: existingAtzRepeat } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", uid)
        .eq("briefing_type", "atz_repeat")
        .maybeSingle();
      if (!existingAtzRepeat) {
        const { data: orgRow } = await srv.from("organizations").select("object_type").eq("id", profile?.organization_id ?? "").maybeSingle();
        const objectType = (orgRow as any)?.object_type ?? null;
        const repeatMonths = objectType === "education" || objectType === "healthcare" ? 6 : objectType === "office" ? 24 : 12;
        const nextScheduled = addMonths(now, repeatMonths);
        nextScheduled.setHours(9, 0, 0, 0);
        const { data: inserted } = await srv.from("briefing_events").insert({
          ...basePayloadFire,
          briefing_type: "atz_repeat",
          scheduled_at: nextScheduled.toISOString(),
        }).select("id, briefing_type, scheduled_at").maybeSingle();
        if (inserted) nextEvent = inserted;
      }
    } else if (event.briefing_type === "fire_primary") {
      const { data: existingFireRepeat } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", uid)
        .eq("briefing_type", "fire_repeat")
        .maybeSingle();
      if (!existingFireRepeat) {
        const { data: orgRow } = await srv.from("organizations").select("object_type").eq("id", profile?.organization_id ?? "").maybeSingle();
        const objectType = (orgRow as any)?.object_type ?? null;
        const repeatMonths = objectType === "education" || objectType === "healthcare" ? 6 : objectType === "office" ? 24 : 12;
        const nextScheduled = addMonths(now, repeatMonths);
        nextScheduled.setHours(9, 0, 0, 0);
        const { data: inserted } = await srv.from("briefing_events").insert({
          ...basePayloadFire,
          briefing_type: "fire_repeat",
          scheduled_at: nextScheduled.toISOString(),
        }).select("id, briefing_type, scheduled_at").maybeSingle();
        if (inserted) nextEvent = inserted;
      }
    } else if (event.briefing_type === "intro") {
      const { data: existingPrimary } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", uid)
        .eq("briefing_type", "primary")
        .eq("status", "assigned")
        .maybeSingle();
      if (!existingPrimary) {
        const nextScheduled = addDays(now, 1);
        const empNameSnap = (profile?.full_name ?? "").trim() || (user?.email ?? "") || "—";
        const { data: inserted, error: insErr } = await srv
          .from("briefing_events")
          .insert({
            employee_id: uid,
            organization_id: profile?.organization_id ?? event?.organization_id ?? null,
            briefing_type: "primary",
            scheduled_at: nextScheduled.toISOString(),
            status: "assigned",
            created_by: uid,
            location: null,
            employee_name_snapshot: empNameSnap,
            employee_position_snapshot: profile?.position ?? null,
            employee_department_snapshot: profile?.department ?? null,
            employee_birth_year_snapshot: profile?.birth_year ?? null,
            instructor_name_snapshot: (event?.instructor_fio ?? "").trim() || null,
            instructor_position_snapshot: (event?.instructor_position ?? "").trim() || null,
          })
          .select("id, briefing_type, scheduled_at")
          .maybeSingle();
        if (insErr) {
          console.error("[sign_briefing_event] primary insert error:", insErr.message, insErr.code, insErr.details);
        }
        if (!insErr && inserted) nextEvent = inserted;
      }
    } else if (event.briefing_type === "primary" || event.briefing_type === "repeat") {
      const { data: existingRepeat } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", uid)
        .eq("briefing_type", "repeat")
        .eq("status", "assigned")
        .maybeSingle();
      if (!existingRepeat) {
        const nextScheduled = addMonths(now, 6);
        const empNameSnap = (profile?.full_name ?? "").trim() || (user?.email ?? "") || "—";
        const { data: inserted, error: insErr } = await srv
          .from("briefing_events")
          .insert({
            employee_id: uid,
            organization_id: profile?.organization_id ?? event?.organization_id ?? null,
            briefing_type: "repeat",
            scheduled_at: nextScheduled.toISOString(),
            status: "assigned",
            created_by: uid,
            employee_name_snapshot: empNameSnap,
            employee_position_snapshot: profile?.position ?? null,
            employee_department_snapshot: profile?.department ?? null,
            employee_birth_year_snapshot: profile?.birth_year ?? null,
            instructor_name_snapshot: (event?.instructor_fio ?? "").trim() || null,
            instructor_position_snapshot: (event?.instructor_position ?? "").trim() || null,
          })
          .select("id, briefing_type, scheduled_at")
          .maybeSingle();
        if (insErr) {
          console.error("[sign_briefing_event] repeat insert error:", insErr.message);
        }
        if (!insErr && inserted) nextEvent = inserted;
      }
    }

    const createdPrimary = (event.briefing_type === "intro" && nextEvent?.briefing_type === "primary") ||
      (event.briefing_type === "fire_intro" && nextEvent?.briefing_type === "fire_primary") ||
      (event.briefing_type === "atz_intro" && nextEvent?.briefing_type === "atz_primary");
    return ok({ ok: true, journal_entry_id: journalRow.id, next_event: nextEvent, created_primary: createdPrimary }, origin);
  } catch (e) {
    console.error("sign_briefing_event error:", e);
    return fail("unhandled", e, origin);
  }
});
