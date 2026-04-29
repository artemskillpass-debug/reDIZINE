/**
 * JWT Auth Service — замена Supabase Auth на backend JWT
 *
 * Backend endpoints:
 *   POST /auth/login         — публичный, возвращает { ok, access_token, user }
 *   GET  /functions/v1/auth/me — требует Authorization: Bearer <token>
 *
 * База URL: getBackendBaseUrl() — в dev при VITE_BACKEND_URL=/api всегда прокси (см. backendBaseUrl.ts).
 * Токен хранится в localStorage под ключом с учётом VITE_AUTH_STORAGE_SCOPE.
 */

import { getBackendBaseUrl } from './backendBaseUrl'

function authStorageKey(): string {
  const scope = (
    import.meta.env.VITE_AUTH_STORAGE_SCOPE as string | undefined
  )?.trim()
  return scope ? `skillpass_access_token_${scope}` : 'skillpass_access_token'
}

/** Кеш последнего успешного вызова me(), живёт 30 секунд */
let _meCache: { result: MeResult; ts: number } | null = null
const ME_CACHE_TTL_MS = 30_000

/**
 * Счётчик сессии — увеличивается при setToken/removeToken/logout.
 * Нужен для useSyncExternalStore в useAuthInfo: иначе эффект с [] никогда
 * не увидит токен, сохранённый после login в том же дереве (до навигации).
 */
let _authEpoch = 0
const _authListeners = new Set<() => void>()

export function subscribeAuthStorage(cb: () => void): () => void {
  _authListeners.add(cb)
  return () => {
    _authListeners.delete(cb)
  }
}

export function getAuthEpoch(): number {
  return _authEpoch
}

function notifyAuthChange(): void {
  _authEpoch += 1
  _authListeners.forEach((fn) => {
    fn()
  })
}

const BACKEND_URL = getBackendBaseUrl()
if (import.meta.env.DEV) {
  // eslint-disable-next-line no-console -- отладка: должен совпадать с прокси /api, не с https://api…
  console.log('[SkillPass][auth] BACKEND_URL =', BACKEND_URL)
}

export interface AuthUser {
  user_id: string
  email: string
  role: string
  organization_id: string
}

export interface LoginResult {
  ok: boolean
  access_token?: string
  token_type?: string
  expires_in?: number
  user?: AuthUser
  error?: string
  where?: string
  /** Второй шаг: пароль верный, нужен TOTP (super_admin + 2FA). */
  requires_2fa?: boolean
  challenge_id?: string
}

export interface MeResult {
  ok: boolean
  user?: AuthUser
  error?: string
  where?: string
}

export const authService = {
  getToken(): string | null {
    return localStorage.getItem(authStorageKey())
  },

  setToken(token: string): void {
    _meCache = null
    localStorage.setItem(authStorageKey(), token)
    notifyAuthChange()
  },

  removeToken(): void {
    _meCache = null
    localStorage.removeItem(authStorageKey())
    notifyAuthChange()
  },

  isAuthenticated(): boolean {
    return !!this.getToken()
  },

  /**
   * POST /auth/2fa/verify-login — завершение входа при 2FA.
   * При успехе кладёт access_token в localStorage.
   */
  async verify2FALogin(
    challengeId: string,
    code: string,
  ): Promise<LoginResult> {
    try {
      const res = await fetch(`${BACKEND_URL}/auth/2fa/verify-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challenge_id: challengeId, code }),
      })
      const raw = (await res.json()) as Record<string, unknown>
      const ok = Boolean(raw.ok ?? raw.OK)
      const access_token =
        typeof raw.access_token === 'string'
          ? raw.access_token
          : undefined
      const user = raw.user as AuthUser | undefined
      const data: LoginResult = {
        ok,
        access_token,
        token_type: raw.token_type as string | undefined,
        expires_in: raw.expires_in as number | undefined,
        user,
        error: raw.error as string | undefined,
        where: raw.where as string | undefined,
      }
      if (data.ok && data.access_token) {
        this.setToken(data.access_token)
      }
      return data
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Ошибка подключения к серверу'
      return { ok: false, error: message }
    }
  },

  /** POST /auth/login */
  async login(
    email: string,
    password: string,
    recaptchaToken: string = '',
  ): Promise<LoginResult> {
    try {
      const res = await fetch(`${BACKEND_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          recaptcha_token: recaptchaToken,
        }),
      })

      const raw = (await res.json()) as Record<string, unknown>
      const ok = Boolean(raw.ok ?? raw.OK)
      const access_token =
        typeof raw.access_token === 'string'
          ? raw.access_token
          : typeof raw.accessToken === 'string'
            ? raw.accessToken
            : undefined
      const user = raw.user as AuthUser | undefined
      const requires2fa = Boolean(
        (raw as { requires_2fa?: boolean }).requires_2fa,
      )
      const challengeId =
        typeof (raw as { challenge_id?: string }).challenge_id === 'string'
          ? (raw as { challenge_id: string }).challenge_id
          : undefined

      const data: LoginResult = {
        ok,
        access_token,
        token_type: raw.token_type as string | undefined,
        expires_in: raw.expires_in as number | undefined,
        user,
        error: raw.error as string | undefined,
        where: raw.where as string | undefined,
        requires_2fa: requires2fa,
        challenge_id: challengeId,
      }

      if (data.ok && data.access_token && !data.requires_2fa) {
        this.setToken(data.access_token)
      }

      return data
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Ошибка подключения к серверу'
      return { ok: false, error: message }
    }
  },

  /** GET /functions/v1/auth/me — восстанавливает пользователя после перезагрузки.
   *  Результат кешируется на ME_CACHE_TTL_MS мс, чтобы убрать повторные вызовы
   *  при одновременном рендере нескольких компонентов (ProtectedRoute + DashboardLayout + Header). */
  async me(): Promise<MeResult> {
    const token = this.getToken()
    if (!token) {
      _meCache = null
      return { ok: false, error: 'no token' }
    }

    if (_meCache && Date.now() - _meCache.ts < ME_CACHE_TTL_MS) {
      return _meCache.result
    }

    try {
      const res = await fetch(`${BACKEND_URL}/functions/v1/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      const text = await res.text()
      let data: MeResult
      try {
        data = text.trim() ? (JSON.parse(text) as MeResult) : { ok: false }
      } catch {
        this.removeToken()
        _meCache = null
        return { ok: false, error: 'invalid response' }
      }

      if (!res.ok || !data.ok) {
        this.removeToken()
        _meCache = null
      } else {
        _meCache = { result: data, ts: Date.now() }
      }

      return data
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Ошибка подключения к серверу'
      return { ok: false, error: message }
    }
  },

  logout(): void {
    this.removeToken()
  },

  /** Заголовки Authorization для любых fetch-запросов к backend */
  getAuthHeaders(): Record<string, string> {
    const token = this.getToken()
    if (!token) return {}
    return { Authorization: `Bearer ${token}` }
  },

  /**
   * Возвращает текущего пользователя или null.
   * Возвращает совместимый объект с полем `id` (= user_id из backend JWT)
   * — удобно использовать вместо прежнего auth-провайдера.
   *
   * Использование:
   *   const user = await authService.getCurrentUser()
   *   if (!user) return
   *   user.id // UUID
   */
  async getCurrentUser(): Promise<
    { id: string; email: string; role: string; organization_id: string } | null
  > {
    const result = await this.me()
    if (!result.ok || !result.user) return null
    return {
      id: result.user.user_id,
      email: result.user.email,
      role: result.user.role,
      organization_id: result.user.organization_id,
    }
  },

  /** Быстрый доступ только к id текущего пользователя. */
  async getCurrentUserId(): Promise<string | null> {
    const user = await this.getCurrentUser()
    return user?.id ?? null
  },
}
