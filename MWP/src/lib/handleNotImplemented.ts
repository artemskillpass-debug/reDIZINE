/**
 * Удобный обработчик ошибок для форм / экшенов в UI.
 * Поведение:
 *   - если ошибка — `NotImplementedError`, показывает toast «Функция временно недоступна»
 *     (с подсказкой про конкретный backend-эндпоинт в консоли).
 *   - иначе — пробрасывает ошибку дальше / показывает обычный error-toast.
 *
 * Пример:
 *   try {
 *     await createCompany(data)
 *   } catch (e) {
 *     handleApiError(e, 'Не удалось создать компанию')
 *   }
 */
import { isNotImplementedError } from './notImplemented'
import { notify } from './notify'

export function handleApiError(
  err: unknown,
  fallbackMessage = 'Произошла ошибка. Попробуйте позже.',
): void {
  if (isNotImplementedError(err)) {
    notify.warn(
      'Функция временно недоступна.\nЭтот раздел будет включён после реализации backend-эндпоинта.',
    )
    return
  }
  const message = err instanceof Error ? err.message : fallbackMessage
  notify.error(message || fallbackMessage)
}
