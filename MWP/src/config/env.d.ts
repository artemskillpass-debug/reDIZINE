/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_CHAT_SECRET?: string
  readonly VITE_BACKEND_URL?: string
  /**
   * Только dev: полный URL API вместо прокси /api (например https://api.skillpass.kz).
   * По умолчанию в dev всегда используется /api.
   */
  readonly VITE_DEV_BACKEND_DIRECT?: string
  /** Суффикс ключа localStorage для JWT (например prod_proxy → skillpass_access_token_prod_proxy) */
  readonly VITE_AUTH_STORAGE_SCOPE?: string
  /** Только Vite dev: целевой хост для proxy /api (см. vite.config.ts) */
  readonly VITE_DEV_API_PROXY?: string
  /** Dev: убрать /api из пути при прокси (нужно для отдельного API-хоста без префикса /api в URL) */
  readonly VITE_DEV_API_PROXY_STRIP_PREFIX?: string
  readonly VITE_PUBLIC_SYNC_URL?: string
  readonly VITE_APP_NAME?: string
  readonly VITE_APP_VERSION?: string
  readonly VITE_APP_ENV?: string
  readonly VITE_API_URL?: string
  readonly VITE_SUPERADMIN_EMAIL?: string
  readonly VITE_SUPER_ADMIN_EMAILS?: string
  /** Google reCAPTCHA v3 (публичный site key) для формы входа */
  readonly VITE_RECAPTCHA_SITE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

