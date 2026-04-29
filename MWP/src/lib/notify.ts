/**
 * Лёгкий toast-сервис без внешних зависимостей.
 *
 * Использование в коде:
 *   import { notify } from '@/lib/notify'
 *   notify.success('Сохранено')
 *   notify.error('Ошибка сети')
 *   notify.warn('Функция временно недоступна')
 *   notify.info('Подсказка')
 *
 * UI рендерится один раз на всё приложение через <Toaster /> (см. lib/Toaster.tsx).
 *
 * Реализация: pub/sub без useState вне компонентов, чтобы не плодить контексты.
 */

export type ToastVariant = 'success' | 'error' | 'warn' | 'info'

export type Toast = {
  id: string
  variant: ToastVariant
  message: string
  /** TTL мс, по умолчанию 4000. */
  ttl?: number
}

type Listener = (toasts: Toast[]) => void

const _toasts: Toast[] = []
const _listeners = new Set<Listener>()

function emit() {
  for (const l of _listeners) l([..._toasts])
}

function push(variant: ToastVariant, message: string, ttl = 4000) {
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `t-${Date.now()}-${Math.random().toString(36).slice(2)}`
  _toasts.push({ id, variant, message, ttl })
  emit()
  if (ttl > 0) {
    setTimeout(() => dismiss(id), ttl)
  }
}

export function dismiss(id: string) {
  const idx = _toasts.findIndex((t) => t.id === id)
  if (idx >= 0) {
    _toasts.splice(idx, 1)
    emit()
  }
}

export function subscribeToasts(listener: Listener): () => void {
  _listeners.add(listener)
  listener([..._toasts])
  return () => {
    _listeners.delete(listener)
  }
}

export const notify = {
  success: (message: string, ttl?: number) => push('success', message, ttl),
  error: (message: string, ttl?: number) => push('error', message, ttl ?? 5000),
  warn: (message: string, ttl?: number) => push('warn', message, ttl),
  info: (message: string, ttl?: number) => push('info', message, ttl),
}
