/**
 * Базовый HTTP-клиент для запросов к custom backend.
 * Автоматически добавляет Authorization: Bearer <token> из authService.
 *
 * Dev: по умолчанию `/api` → Vite proxy (см. backendBaseUrl.ts, vite.config.ts).
 * Prod: VITE_BACKEND_URL при сборке (часто https://api.skillpass.kz).
 */
import { authService } from './authService'
import { getBackendBaseUrl } from './backendBaseUrl'

const BACKEND_URL = getBackendBaseUrl()

export interface ApiError {
  ok: false
  error: string
  where?: string
  status: number
}

/**
 * Превращает объект параметров в query-строку.
 * Пропускает null/undefined и пустые строки. Числа/булевы приводит к строке.
 *
 * Пример:
 *   buildQuery({ status: 'pending', org_id: undefined }) → '?status=pending'
 */
export function buildQuery(
  params?: Record<string, string | number | boolean | null | undefined>,
): string {
  if (!params) return ''
  const usp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) continue
    const str = typeof value === 'string' ? value : String(value)
    if (str === '') continue
    usp.append(key, str)
  }
  const qs = usp.toString()
  return qs ? `?${qs}` : ''
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = authService.getToken()
  const url = `${BACKEND_URL}${path}`

  if (import.meta.env.DEV) {
    console.debug('[SkillPass][api]', options.method ?? 'GET', url)
  }

  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(options.headers ?? {}),
    },
  })

  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const data = await res.json()
      message = data?.error ?? data?.message ?? message
    } catch {
      // ignore
    }
    const err = new Error(message) as Error & { status: number }
    err.status = res.status
    throw err
  }

  const text = await res.text()
  if (!text.trim()) {
    return {} as T
  }
  let data: unknown
  try {
    data = JSON.parse(text) as unknown
  } catch {
    return text as unknown as T
  }
  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    const rec = data as Record<string, unknown>
    const okVal = rec.ok ?? rec.OK
    if (okVal === false) {
      const msg = rec.error ?? rec.Error
      throw new Error(
        typeof msg === 'string' && msg.length > 0 ? msg : 'Request failed',
      )
    }
  }
  return data as T
}

export const apiClient = {
  /** GET без query. */
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),

  /**
   * GET с query-параметрами. Параметры со значением null/undefined/'' выкидываются.
   * Удобно для эндпоинтов вида `/functions/v1/courses?status=published&search=x`.
   */
  getWithParams: <T>(
    path: string,
    params?: Record<string, string | number | boolean | null | undefined>,
  ) => request<T>(`${path}${buildQuery(params)}`, { method: 'GET' }),

  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'DELETE',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
}

/**
 * Типичный shape ответа list-эндпоинта бэкенда.
 *
 * Backend возвращает поля Result БЕЗ json-тегов (Go: capitalized) — так получается
 * `{ OK, Where, Error, Warning, items }`. Однако некоторые слои (middleware,
 * вспомогательные хендлеры) кладут lowercase. Мы поддерживаем оба варианта.
 */
export interface BackendListResponse<TItem> {
  ok?: boolean
  OK?: boolean
  where?: string
  Where?: string
  error?: string
  Error?: string
  warning?: string
  Warning?: string
  items?: TItem[] | null
  Items?: TItem[] | null
}

/**
 * Нормализованная форма list-ответа: всегда `{ ok, items, error, where }` lowercase.
 */
export interface NormalizedListResponse<TItem> {
  ok: boolean
  items: TItem[]
  error?: string
  where?: string
}

/** Привести list-ответ бэкенда к удобной lowercase-форме. */
export function normalizeList<TItem>(
  raw: BackendListResponse<TItem> | null | undefined,
): NormalizedListResponse<TItem> {
  const ok = raw?.ok ?? raw?.OK ?? false
  const items = (raw?.items ?? raw?.Items ?? []) as TItem[]
  const error = raw?.error ?? raw?.Error
  const where = raw?.where ?? raw?.Where
  return { ok, items, error, where }
}

/**
 * Action-эндпоинты Go backend часто возвращают `Result` без json-тегов,
 * поэтому поля приходят с большой буквы: { OK, Where, Error, Warning }.
 * Эта утилита нормализует ответ к lowercase-форме, поддерживая оба регистра.
 *
 * Пример:
 *   const res = await apiClient.post(...)
 *   const { ok, error } = normalizeActionResult(res)
 *   if (!ok) throw new Error(error || 'fallback')
 */
export function normalizeActionResult(raw: unknown): {
  ok: boolean
  error?: string
  where?: string
  warning?: string
} {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    ok: Boolean(r.ok ?? r.OK ?? false),
    error: (r.error ?? r.Error) as string | undefined,
    where: (r.where ?? r.Where) as string | undefined,
    warning: (r.warning ?? r.Warning) as string | undefined,
  }
}
