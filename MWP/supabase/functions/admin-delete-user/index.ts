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
// Всегда возвращаем 200, но с ok: false для ошибок (стандарт Supabase Edge Functions)
const fail = (where: string, err: unknown, origin: string | null) =>
  ok({ ok: false, where, error: (err as any)?.message ?? (typeof err === "string" ? err : JSON.stringify(err)) }, origin);

/** helpers */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** tolerant body parser: JSON / text / form-urlencoded */
async function parseBody(req: Request) {
  // ВАЖНО: читаем тело только ОДИН раз как текст, чтобы избежать "Body already consumed"
  let raw: string;
  try {
    raw = await req.text();
  } catch (e) {
    throw new Error(`Failed to read request body: ${(e as any)?.message || String(e)}`);
  }

  const ct = (req.headers.get("content-type") || "").toLowerCase();
  const trimmed = raw.trim();

  // 1) если похоже на JSON — пробуем распарсить
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      ct.includes("application/json")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // не JSON, продолжаем
    }
  }

  // 2) если это form-urlencoded — достанем user_id
  if (ct.includes("application/x-www-form-urlencoded") || trimmed.includes("=")) {
    try {
      const sp = new URLSearchParams(trimmed);
      const uid = sp.get("user_id") ?? sp.get("userId");
      if (uid) return { user_id: uid };
    } catch {
      // не form-urlencoded
    }
  }

  // 3) иногда прилетает "[object Object]" — это точно не JSON
  if (trimmed === "[object Object]") {
    throw new Error('"[object Object]" is not valid JSON');
  }

  // ничего не вышло
  throw new Error("Body must be JSON with { user_id }");
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? null;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin, false) });
  if (req.method !== "POST") return fail("method:not-allowed", `Use POST, got ${req.method}`, origin);

  try {
    // 0) init (ENV)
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

    // 2) роли
    let isSuper = false;
    let isOrgAdmin = false;

    // Проверяем роли в таблице rbac_user_roles
    const { data: rolesTbl, error: rolesErr } = await srv.from("rbac_user_roles").select("role").eq("user_id", callerId);
    if (!rolesErr && rolesTbl) {
      if (rolesTbl.some((r: any) => r.role === "super_admin")) isSuper = true;
      if (rolesTbl.some((r: any) => r.role === "org_admin")) isOrgAdmin = true;
    }

    // Если роли не найдены в rbac_user_roles, проверяем profiles
    if (!isSuper || !isOrgAdmin) {
      const { data: prof, error: profErr } = await srv
        .from("profiles")
        .select("role, organization_id, email")
        .eq("id", callerId)
        .maybeSingle();
      
      if (!profErr && prof) {
        if (!isSuper && prof.role === "super_admin") isSuper = true;
        if (!isOrgAdmin && prof.role === "org_admin") isOrgAdmin = true;
      }

      // Проверяем email в списке супер-админов
      const allow = (Deno.env.get("SUPER_ADMIN_EMAILS") || "")
        .split(",")
        .map(s => s.trim().toLowerCase())
        .filter(Boolean);
      if (!isSuper && caller.email && allow.includes(caller.email.toLowerCase())) {
        isSuper = true;
      }
    }

    // Если пользователь не является ни super_admin, ни org_admin - запрещаем
    if (!isSuper && !isOrgAdmin) {
      return fail("auth:forbidden", "Forbidden (not super_admin or org_admin)", origin);
    }

    // Для org_admin заранее узнаем его организацию (один раз)
    let callerOrgId: string | null = null;
    if (!isSuper && isOrgAdmin) {
      const { data: callerProf, error: callerProfErr } = await srv
        .from("profiles")
        .select("organization_id")
        .eq("id", callerId)
        .maybeSingle();

      if (callerProfErr) {
        console.error("Error fetching caller profile:", callerProfErr);
        return fail("auth:caller-profile", "Failed to fetch caller profile", origin);
      }

      callerOrgId = callerProf?.organization_id ?? null;
      if (!callerOrgId) {
        return fail("auth:no-org", "org_admin has no organization_id", origin);
      }
    }

    // 3) input (терпимый парсер)
    let body: any;
    try {
      body = await parseBody(req);
    } catch (e) {
      return fail("input:json", e, origin);
    }

    type DeleteResult = {
      ok: boolean;
      userId: string;
      where?: string;
      error?: string;
      warnings: string[];
    };

    const normalizeIds = (value: unknown): string[] => {
      if (!value) return [];
      if (Array.isArray(value)) {
        return value.map((v) => (v == null ? "" : String(v))).map((v) => v.trim()).filter(Boolean);
      }
      if (typeof value === "object") {
        const entries = Object.entries(value as Record<string, unknown>);
        if (entries.every(([key]) => /^\d+$/.test(key))) {
          return entries
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([, v]) => (v == null ? "" : String(v)))
            .map((v) => v.trim())
            .filter(Boolean);
        }
      }
      if (typeof value === "string") return value.split(",").map((v) => v.trim()).filter(Boolean);
      return [];
    };

    const listIds = [
      ...normalizeIds(body.user_ids),
      ...normalizeIds(body.userIds),
      ...normalizeIds(body.ids),
    ];
    const uniqueList = Array.from(new Set(listIds));

    const deleteOne = async (targetUserId: string): Promise<DeleteResult> => {
      const warnings: string[] = [];
      if (!targetUserId) {
        return { ok: false, userId: "", where: "input:validate", error: "user_id required", warnings };
      }
      if (targetUserId === callerId) {
        return { ok: false, userId: targetUserId, where: "input:self-delete", error: "You cannot delete yourself", warnings };
      }

      let target: { id: string; role: string | null; organization_id: string | null; email: string | null; full_name?: string | null; position?: string | null; department?: string | null; birth_year?: number | null } | null = null;
      try {
        const { data: t } = await srv
          .from("profiles")
          .select("id, role, organization_id, email, full_name, position, department, birth_year")
          .eq("id", targetUserId)
          .maybeSingle();
        target = t as typeof target;
      } catch (e) {
        console.error("Error fetching target profile:", e);
        return { ok: false, userId: targetUserId, where: "target:fetch", error: (e as any)?.message || String(e), warnings };
      }

      if (!target) {
        return { ok: false, userId: targetUserId, where: "target:not-found", error: "User not found", warnings };
      }

      if (!isSuper && isOrgAdmin) {
        if (target.organization_id !== callerOrgId) {
          return {
            ok: false,
            userId: targetUserId,
            where: "auth:org-scope",
            error: `org_admin can delete only users from their organization. Target org: ${target.organization_id}, Caller org: ${callerOrgId}`,
            warnings,
          };
        }

        if (target.role === "super_admin" || target.role === "org_admin") {
          return { ok: false, userId: targetUserId, where: "auth:role-scope", error: "org_admin cannot delete admins", warnings };
        }
      }

      // Перед удалением: пометить события инструктажей (snapshot для аудит-истории; после deleteUser FK SET NULL)
      try {
        const { error: upErr } = await srv
          .from("briefing_events")
          .update({
            employee_deleted_snapshot: true,
            employee_name_snapshot: (target as any).full_name ?? (target as any).email ?? null,
            employee_position_snapshot: (target as any).position ?? null,
            employee_department_snapshot: (target as any).department ?? null,
            employee_birth_year_snapshot: (target as any).birth_year ?? null,
            organization_id: target.organization_id ?? null,
          })
          .eq("employee_id", targetUserId);
        if (upErr) {
          console.error("[admin-delete-user] briefing_events snapshot update error:", upErr);
          warnings.push(`briefing_events:${upErr.message}`);
        }
      } catch (e) {
        console.error("[admin-delete-user] Failed to update briefing_events snapshot", e);
        warnings.push(`briefing_events:${(e as any)?.message || String(e)}`);
      }

      if (target.organization_id) {
        try {
          const { error: e1 } = await srv
            .from("org_members")
            .delete()
            .eq("user_id", targetUserId)
            .eq("org_id", target.organization_id);
          if (e1) {
            const { error: e2 } = await srv
              .from("org_members")
              .delete()
              .eq("user_id", targetUserId)
              .eq("organization_id", target.organization_id);
            if (e2 && !e2.message.includes("does not exist")) {
              warnings.push(`org_members:${e2.message}`);
            }
          }
        } catch (e) {
          console.warn("org_members table may not exist:", e);
        }
      }

      try {
        const { error: e2 } = await srv.from("rbac_user_roles").delete().eq("user_id", targetUserId);
        if (e2 && !e2.message.includes("does not exist")) {
          warnings.push(`rbac_user_roles:${e2.message}`);
        }
      } catch (e) {
        console.warn("rbac_user_roles deletion warning:", e);
      }

      try {
        await srv.from("assignments").delete().eq("user_id", targetUserId);
      } catch (e) {
        console.warn("assignments deletion warning:", e);
      }

      try {
        await srv.from("company_users").delete().eq("user_id", targetUserId);
      } catch (e) {
        console.warn("company_users table may not exist:", e);
      }

      const { error: delAuthErr } = await srv.auth.admin.deleteUser(targetUserId);
      if (delAuthErr) {
        console.error("Error deleting user from auth:", delAuthErr);
        return { ok: false, userId: targetUserId, where: "auth.admin.deleteUser", error: delAuthErr.message, warnings };
      }

      try {
        const { error: delProfErr } = await srv.from("profiles").delete().eq("id", targetUserId);
        if (delProfErr && !delProfErr.message.includes("does not exist")) {
          warnings.push(`profiles:${delProfErr.message}`);
        }
      } catch (e) {
        console.warn("Error deleting profile:", e);
        warnings.push(`profiles:${(e as any)?.message || String(e)}`);
      }

      let gone = false;
      for (let i = 0; i < 5; i++) {
        const { data: check, error: chErr } = await srv.from("profiles").select("id").eq("id", targetUserId).maybeSingle();
        if (!chErr && !check) { gone = true; break; }
        await sleep(150);
      }
      if (!gone) warnings.push("verify: profile row still visible (eventual consistency)");

      return { ok: true, userId: targetUserId, warnings };
    };

    if (uniqueList.length > 0) {
      const results: DeleteResult[] = [];
      for (const id of uniqueList) {
        const res = await deleteOne(id);
        results.push(res);
      }

      const successes = results.filter((r) => r.ok);
      const failures = results.filter((r) => !r.ok);
      const warnings = results.flatMap((r) => r.warnings ?? []);

      return ok(
        {
          ok: failures.length === 0,
          mode: "batch-delete",
          total: uniqueList.length,
          successCount: successes.length,
          failureCount: failures.length,
          successes: successes.map((s) => ({ userId: s.userId })),
          failures: failures.map((f) => ({
            userId: f.userId,
            where: f.where,
            error: f.error,
          })),
          warnings,
        },
        origin,
      );
    }

    const targetUserId = (body.user_id ?? body.userId ?? "").toString().trim();
    const result = await deleteOne(targetUserId);
    if (result.ok) {
      return ok({ ok: true, userId: result.userId, warnings: result.warnings }, origin);
    }

    return ok(
      {
        ok: false,
        userId: result.userId,
        where: result.where,
        error: result.error,
        warnings: result.warnings,
      },
      origin,
    );
  } catch (e) {
    console.error("Unhandled error in admin-delete-user:", e);
    return fail("unhandled", e, origin);
  }
});
