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
const ok = (body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body, null, 2), { status: 200, headers: cors(origin, true) });
const fail = (where: string, err: unknown, origin: string | null) =>
  ok({ ok: false, where, error: (err as any)?.message ?? (typeof err === "string" ? err : JSON.stringify(err)) }, origin);

const INSTRUCTOR_SIGNATURE_TEXT = "Подтверждаю проведение инструктажа";

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: cors(origin, false) });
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

    const entryId = body?.journal_entry_id ?? body?.entry_id ?? body?.id;
    if (!entryId || typeof entryId !== "string") return fail("input", "journal_entry_id required", origin);

    const { data: entry, error: entryErr } = await srv
      .from("briefing_journal_entries")
      .select("id, org_id, instructor_signed_at, status")
      .eq("id", entryId)
      .maybeSingle();

    if (entryErr || !entry) return fail("entry", entryErr?.message ?? "Entry not found", origin);
    if (entry.instructor_signed_at) return fail("state", "Instructor already signed", origin);

    const { data: adminProfile } = await srv.from("profiles").select("role, organization_id").eq("id", uid).maybeSingle();
    const isOrgAdmin = adminProfile?.role && ["org_admin", "admin", "owner", "super_admin"].includes(adminProfile.role);
    if (!isOrgAdmin || !adminProfile?.organization_id) return fail("forbidden", "Org-admin with organization required", origin);
    if (entry.org_id !== adminProfile.organization_id) return fail("forbidden", "Entry not in your organization", origin);

    const now = new Date();
    const { error: updateErr } = await srv
      .from("briefing_journal_entries")
      .update({
        instructor_id: uid,
        instructor_signed_at: now.toISOString(),
        instructor_signature_text: INSTRUCTOR_SIGNATURE_TEXT,
        status: "approved",
      })
      .eq("id", entryId);

    if (updateErr) return fail("update", updateErr.message, origin);
    return ok({ ok: true }, origin);
  } catch (e) {
    console.error("sign_briefing_journal_instructor error:", e);
    return fail("unhandled", e, origin);
  }
});
