/**
 * Глобальный контейнер для toast-уведомлений.
 * Слушает `subscribeToasts` из `@/lib/notify`.
 *
 * Подключается один раз на корне приложения (см. App.tsx).
 */
import { useEffect, useState } from 'react'
import { subscribeToasts, dismiss, type Toast } from '@/lib/notify'

const VARIANT_STYLES: Record<Toast['variant'], string> = {
  success:
    'bg-green-600 text-white border-green-700',
  error:
    'bg-red-600 text-white border-red-700',
  warn:
    'bg-amber-500 text-white border-amber-600',
  info:
    'bg-gray-800 text-white border-gray-900 dark:bg-gray-200 dark:text-gray-900 dark:border-gray-300',
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => subscribeToasts(setToasts), [])

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-3 rounded-lg border shadow-lg px-4 py-3 ${VARIANT_STYLES[t.variant]} animate-in slide-in-from-bottom-2`}
        >
          <span className="flex-1 text-sm leading-snug whitespace-pre-line">
            {t.message}
          </span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="text-white/80 hover:text-white text-lg leading-none"
            aria-label="Закрыть уведомление"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
