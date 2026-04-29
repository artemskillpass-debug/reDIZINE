/**
 * Helper для мест, где backend-эндпоинт ещё не реализован.
 *
 * Использование:
 *   try {
 *     await notImplemented('POST /functions/v1/marketplace-items')
 *   } catch (e) {
 *     if (isNotImplementedError(e)) {
 *       notify.warn('Функция временно недоступна')
 *       return
 *     }
 *     throw e
 *   }
 *
 * Все вызовы фиксируются в `MWP/report/PENDING_BACKEND_ENDPOINTS.md`,
 * чтобы потом легко найти и заменить на настоящий вызов backend.
 */

/** Маркер ошибки — чтобы UI отличал «не реализовано» от обычной ошибки. */
export const NOT_IMPLEMENTED_ERROR = 'NotImplementedError'

export class NotImplementedError extends Error {
  readonly endpoint: string
  readonly hint?: string

  constructor(endpoint: string, hint?: string) {
    super(
      hint
        ? `Endpoint not implemented: ${endpoint} — ${hint}`
        : `Endpoint not implemented: ${endpoint}`,
    )
    this.name = NOT_IMPLEMENTED_ERROR
    this.endpoint = endpoint
    this.hint = hint
  }
}

/**
 * Бросает `NotImplementedError`. Тип возврата `never` — компилятор поймёт,
 * что после вызова код не выполнится, и не будет ругаться на missing return.
 *
 * @param endpoint  Описание ожидаемого backend-эндпоинта (метод + путь).
 * @param hint      Доп. контекст (что должно произойти после реализации).
 */
export function notImplemented(endpoint: string, hint?: string): never {
  console.warn(`[TODO] Backend endpoint not implemented: ${endpoint}`, hint ?? '')
  throw new NotImplementedError(endpoint, hint)
}

export function isNotImplementedError(err: unknown): err is NotImplementedError {
  if (!err) return false
  if (err instanceof NotImplementedError) return true
  if (typeof err === 'object' && err !== null && 'name' in err) {
    return (err as { name?: string }).name === NOT_IMPLEMENTED_ERROR
  }
  return false
}
