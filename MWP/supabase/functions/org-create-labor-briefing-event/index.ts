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

    const employeeId = body?.employee_id ?? body?.employeeId ?? null;
    const briefingType = body?.briefing_type ?? body?.briefingType ?? null;
    const scheduledAtRaw = body?.scheduled_at ?? body?.scheduledAt ?? null;
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 2000) : null;

    if (!employeeId || typeof employeeId !== "string") return fail("input", "employee_id required", origin);
    if (briefingType !== "labor_unplanned" && briefingType !== "labor_targeted") return fail("input", "briefing_type must be labor_unplanned or labor_targeted", origin);
    if (!scheduledAtRaw) return fail("input", "scheduled_at required", origin);
    if (briefingType === "labor_unplanned" && (!reason || !reason.trim())) return fail("input", "reason required for labor_unplanned", origin);
    if (briefingType === "labor_targeted" && (!reason || !reason.trim())) return fail("input", "reason required for labor_targeted", origin);

    const scheduledAt = new Date(scheduledAtRaw);
    if (Number.isNaN(scheduledAt.getTime())) return fail("input", "scheduled_at must be valid ISO date", origin);

    const { data: adminProfile } = await srv.from("profiles").select("role, organization_id, full_name, position").eq("id", uid).maybeSingle();
    const isOrgAdmin = adminProfile?.role && ["org_admin", "admin", "owner", "super_admin"].includes(adminProfile.role);
    if (!isOrgAdmin || !adminProfile?.organization_id) return fail("forbidden", "Org-admin with organization required", origin);

    const { data: empProfile } = await srv.from("profiles").select("id, organization_id, full_name, position, department, birth_year").eq("id", employeeId).maybeSingle();
    if (!empProfile || empProfile.organization_id !== adminProfile.organization_id) return fail("forbidden", "Employee not in your organization", origin);

    const instructorFio = (adminProfile.full_name ?? "").trim() || (user?.email ?? "") || "—";
    const instructorPosition = (adminProfile.position ?? "").trim() || null;

    const insertPayload: Record<string, unknown> = {
      employee_id: employeeId,
      organization_id: adminProfile.organization_id,
      briefing_type: briefingType,
      scheduled_at: scheduledAt.toISOString(),
      status: "assigned",
      created_by: uid,
      instructor_id: uid,
      instructor_fio: instructorFio,
      instructor_position: instructorPosition,
      instructor_name_snapshot: instructorFio,
      instructor_position_snapshot: instructorPosition,
      employee_name_snapshot: (empProfile.full_name ?? "").trim() || "—",
      employee_position_snapshot: empProfile.position ?? null,
      employee_department_snapshot: empProfile.department ?? null,
      employee_birth_year_snapshot: empProfile.birth_year ?? null,
      employee_deleted_snapshot: false,
    };
    if (reason) insertPayload.unplanned_reason = reason;

    const { data: inserted, error: insertErr } = await srv
      .from("briefing_events")
      .insert(insertPayload)
      .select("id, briefing_type, scheduled_at")
      .single();

    if (insertErr || !inserted) return fail("insert", insertErr?.message ?? "Failed to create event", origin);

    return ok({ ok: true, event_id: inserted.id, briefing_type: inserted.briefing_type, scheduled_at: inserted.scheduled_at }, origin);
  } catch (e) {
    console.error("org-create-labor-briefing-event error:", e);
    return fail("unhandled", e, origin);
  }
});
