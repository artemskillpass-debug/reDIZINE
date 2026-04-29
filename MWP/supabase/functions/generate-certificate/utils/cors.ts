// @ts-nocheck
/** CORS */
const ALLOWED = new Set(
  ["http://localhost:3000", Deno.env.get("APP_PUBLIC_ORIGIN") ?? ""].filter(Boolean),
);

export function cors(origin: string | null, includeCT = true) {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
    ...(includeCT && { "Content-Type": "application/json" }),
  };
}

