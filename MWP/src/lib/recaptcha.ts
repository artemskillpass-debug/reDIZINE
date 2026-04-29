/**
 * Google reCAPTCHA v3: лениво подгружаем скрипт, на сабмите — execute(action).
 * Ключ: VITE_RECAPTCHA_SITE_KEY; без ключа бэкенд с RECAPTCHA_SECRET вернёт 403.
 */

const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY?.trim()

let scriptLoad: Promise<void> | null = null

function loadRecaptchaScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve()
  }
  if (window.grecaptcha?.ready) {
    return Promise.resolve()
  }
  if (!siteKey) {
    return Promise.resolve()
  }
  if (scriptLoad) {
    return scriptLoad
  }
  if (document.querySelector('script[data-skillpass-recaptcha]') && window.grecaptcha) {
    return Promise.resolve()
  }
  scriptLoad = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`
    s.async = true
    s.defer = true
    s.dataset.skillpassRecaptcha = '1'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('reCAPTCHA: load failed'))
    document.head.appendChild(s)
  })
  return scriptLoad
}

/**
 * Возвращает токен для action (например "login") или пустую строку, если ключ не задан.
 */
export async function getRecaptchaToken(action: string): Promise<string> {
  if (!siteKey) {
    return ''
  }
  await loadRecaptchaScript()
  const g = window.grecaptcha
  if (!g?.execute) {
    return ''
  }
  return new Promise((resolve, reject) => {
    g.ready(() => {
      g.execute!(siteKey, { action })
        .then((token) => resolve(token))
        .catch(reject)
    })
  })
}

export function isRecaptchaConfigured(): boolean {
  return Boolean(siteKey)
}

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void
      execute?: (key: string, opts: { action: string }) => Promise<string>
    }
  }
}

export {}
