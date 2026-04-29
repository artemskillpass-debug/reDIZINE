import { cors } from "./cors.ts";

export function respond(status: number, body: unknown, origin: string | null, includeCT = true) {
  return new Response(JSON.stringify(body, null, 2), { status, headers: cors(origin, includeCT) });
}

export function ok(body: unknown, origin: string | null) {
  return respond(200, body, origin);
}

export function fail(status: number, where: string, err: unknown, origin: string | null) {
  return respond(
    status,
    { ok: false, where, error: (err as any)?.message ?? (typeof err === "string" ? err : JSON.stringify(err)) },
    origin,
  );
}



















