// @ts-nocheck
/**
 * Создание следующего события ПБ после отметки в журнале: после intro → fire_primary, после primary → fire_repeat.
 * Вызывается клиентом после успешной вставки в fire_safety_briefings и закрытия события.
 */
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

    const employeeId = body?.employee_id ?? body?.employeeId;
    const completedType = body?.completed_type ?? body?.completedType;
    const briefingDateStr = body?.briefing_date ?? body?.briefingDate ?? null;

    if (!employeeId) return fail("input", "employee_id required", origin);
    const isSelf = uid === employeeId;
    if (!isSelf) {
      const { data: callerProfile } = await srv.from("profiles").select("role, organization_id").eq("id", uid).maybeSingle();
      const { data: empProfile } = await srv.from("profiles").select("organization_id").eq("id", employeeId).maybeSingle();
      const isOrgAdminSameOrg = callerProfile?.role && ["org_admin", "admin", "owner", "super_admin"].includes(callerProfile.role)
        && callerProfile.organization_id && callerProfile.organization_id === empProfile?.organization_id;
      if (!isOrgAdminSameOrg) return fail("forbidden", "Only the employee or org-admin of same organization can create next event", origin);
    }
    if (completedType !== "intro" && completedType !== "primary") return fail("input", "completed_type must be intro or primary", origin);

    const { data: profile, error: profileErr } = await srv
      .from("profiles")
      .select("organization_id, full_name, position, department, birth_year")
      .eq("id", employeeId)
      .maybeSingle();
    if (profileErr || !profile?.organization_id) return fail("profile", profileErr?.message ?? "Profile or organization not found", origin);

    const orgId = profile.organization_id;
    const empNameSnap = (profile.full_name ?? "").trim() || (user?.email ?? "") || "—";

    let instructorId: string | null = null;
    let instructorFio = "—";
    let instructorPosition: string | null = null;
    const { data: orgAdmin } = await srv
      .from("profiles")
      .select("id, full_name, position")
      .eq("organization_id", orgId)
      .in("role", ["org_admin", "admin", "owner", "super_admin"])
.order("id", { ascending: true })
.limit(1)
      .maybeSingle();
    if (orgAdmin) {
      instructorId = orgAdmin.id;
      instructorFio = (orgAdmin.full_name ?? "").trim() || "—";
      instructorPosition = (orgAdmin.position ?? "").trim() || null;
    }

    const basePayload = {
      employee_id: employeeId,
      organization_id: orgId,
      status: "assigned",
      created_by: uid,
      location: null,
      instructor_id: instructorId,
      instructor_fio: instructorFio,
      instructor_position: instructorPosition,
      employee_name_snapshot: empNameSnap,
      employee_position_snapshot: profile.position ?? null,
      employee_department_snapshot: profile.department ?? null,
      employee_birth_year_snapshot: profile.birth_year ?? null,
      instructor_name_snapshot: instructorFio,
      instructor_position_snapshot: instructorPosition,
    };

    const baseDate = briefingDateStr
      ? new Date(briefingDateStr + "T12:00:00.000Z")
      : new Date();
    baseDate.setHours(9, 0, 0, 0);

    if (completedType === "intro") {
      const { data: existingRows } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", employeeId)
        .eq("briefing_type", "fire_primary")
        .limit(1);
      const hasExisting = Array.isArray(existingRows) && existingRows.length > 0;
      if (hasExisting) return ok({ ok: true, created: null, message: "fire_primary already exists" }, origin);

      const nextDay = addDays(baseDate, 1);
      nextDay.setHours(9, 0, 0, 0);
      const scheduledAt = nextDay.toISOString();
      const { error: insErr } = await srv.from("briefing_events").insert({
        ...basePayload,
        briefing_type: "fire_primary",
        scheduled_at: scheduledAt,
      });
      if (insErr) {
        console.error("[create_next_fire_briefing_event] insert_primary failed", insErr);
        return fail("insert_primary", insErr, origin);
      }
      console.log("[create_next_fire_briefing_event] created fire_primary for employee", employeeId, "at", scheduledAt);
      return ok({ ok: true, created: "fire_primary" }, origin);
    }

    if (completedType === "primary") {
      const { data: existingRepeatRows } = await srv
        .from("briefing_events")
        .select("id")
        .eq("employee_id", employeeId)
        .eq("briefing_type", "fire_repeat")
        .limit(1);
      const hasExistingRepeat = Array.isArray(existingRepeatRows) && existingRepeatRows.length > 0;
      if (hasExistingRepeat) return ok({ ok: true, created: null, message: "fire_repeat already exists" }, origin);

      const { data: orgRow } = await srv.from("organizations").select("object_type").eq("id", orgId).maybeSingle();
      const objectType = (orgRow as any)?.object_type ?? null;
      const repeatMonths = objectType === "education" || objectType === "healthcare" ? 6
        : objectType === "office" ? 24
        : 12;
      const scheduledAt = addMonths(baseDate, repeatMonths);

      const { error: insErr } = await srv.from("briefing_events").insert({
        ...basePayload,
        briefing_type: "fire_repeat",
        scheduled_at: scheduledAt.toISOString(),
      });
      if (insErr) return fail("insert_repeat", insErr, origin);
      return ok({ ok: true, created: "fire_repeat" }, origin);
    }

    return fail("input", "completed_type must be intro or primary", origin);
  } catch (e) {
    console.error("[create_next_fire_briefing_event]", e);
    return fail("unhandled", e, origin);
  }
});
