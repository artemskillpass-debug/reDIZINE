/**
 * Единая база URL для запросов к Go API.
 *
 * Приоритет (одинаковый в dev и production, чтобы /api не «терялся»):
 * 1) `VITE_BACKEND_URL` начинается с `/` → относительный путь (например `/api` → Vite proxy в dev,
 *    same-origin в prod). `VITE_DEV_BACKEND_DIRECT` и остальное не читаем.
 * 2) Только в DEV: `VITE_DEV_BACKEND_DIRECT` (полный URL, обход прокси) — если п.1 не сработал.
 * 3) `VITE_BACKEND_URL` с `https?://` → прямой URL.
 * 4) `/api`.
 *
 * VITE_AUTH_STORAGE_SCOPE влияет только на localStorage (authService), не на этот base.
 */
let _warned = false

function stripTrailingSlash(u: string): string {
  return u.replace(/\/$/, '')
}

export function getBackendBaseUrl(): string {
  const fromEnv = (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim()
  const devDirect = (
    import.meta.env.VITE_DEV_BACKEND_DIRECT as string | undefined
  )?.trim()

  let base: string

  if (fromEnv && fromEnv.startsWith('/')) {
    base = stripTrailingSlash(fromEnv)
  } else if (import.meta.env.DEV && devDirect) {
    base = stripTrailingSlash(devDirect)
  } else if (fromEnv && /^https?:\/\//i.test(fromEnv)) {
    base = stripTrailingSlash(fromEnv)
  } else {
    base = '/api'
  }

  if (import.meta.env.DEV && !_warned) {
    _warned = true
    console.info(
      '[SkillPass][api] getBackendBaseUrl() =',
      base,
      '| VITE_BACKEND_URL =',
      fromEnv,
      '| VITE_DEV_BACKEND_DIRECT =',
      devDirect,
    )
  }

  return base
}
