/**
 * Единый слой работы со статусом доставки email, который приходит с бэкенда
 * в ответах /functions/v1/admin-add-user, /admin-create-user-with-courses,
 * /org-create-employee, /org-import-employees.
 *
 * Контракт бэка (см. BACKEND_EMAIL_DELIVERY_SPEC.md):
 *   email_sent?: boolean
 *   email_error?: string  // непустая строка → причина, почему не ушло
 *
 * Политика бэка «мягкая»: если Resend не настроен или упал, бизнес-операция
 * всё равно успешна (ok=true), а поля email_sent=false + email_error сообщают
 * фронту, что пользователю нужно отдать пароль вручную.
 *
 * Этот модуль не тянет React и не зависит от UI — только чистые функции +
 * одна опциональная обёртка над notify.
 */
import { notify } from '@/lib/notify'

/** Форма ответа бэкенда в части полей, связанных с доставкой письма. */
export interface EmailDeliveryInfo {
  email_sent?: boolean | null
  email_error?: string | null
}

export type EmailDeliveryKind = 'sent' | 'failed' | 'unknown'

export interface EmailDeliveryStatus {
  /**
   * - 'sent'    — бэк подтвердил, что письмо ушло (email_sent=true).
   * - 'failed'  — бэк отдал email_sent=false (с причиной или без).
   * - 'unknown' — старый ответ без полей (мягко трактуем как «не знаем»).
   */
  kind: EmailDeliveryKind
  /** Готовое сообщение для toast/модалки, без префикса «Пользователь создан». */
  message: string
  /** Причина сбоя с бэка, если есть (для подробного алерта/лога). */
  reason?: string
}

/**
 * Переводит код ошибки с бэка в человеческую формулировку на русском.
 * Коды согласованы со спекой BACKEND_EMAIL_DELIVERY_SPEC.md.
 */
function humanizeReason(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  const code = raw.trim().toLowerCase()
  switch (code) {
    case 'disabled':
    case 'sender_disabled':
    case 'resend_disabled':
      return 'Сервис отправки писем отключён в настройках сервера'
    case 'invalid_email':
      return 'Некорректный email получателя'
    case 'rate_limited':
      return 'Сервис отправки писем временно перегружен — попробуйте позже'
    case 'unauthorized':
    case 'forbidden':
      return 'Сервер не авторизован в Resend — обратитесь к администратору'
    default:
      return raw
  }
}

/**
 * Основной форматтер: даёт и машиночитаемый `kind`, и готовое сообщение.
 * Удобно использовать, когда надо встроить текст в свой контекст
 * (например, «Сотрудник создан. ${message}»).
 */
export function formatEmailDeliveryStatus(
  info: EmailDeliveryInfo | null | undefined,
): EmailDeliveryStatus {
  const sent = info?.email_sent
  const reason = humanizeReason(info?.email_error)

  if (sent === true) {
    return {
      kind: 'sent',
      message: 'Данные для входа отправлены на email.',
    }
  }

  if (sent === false) {
    return {
      kind: 'failed',
      reason,
      message: reason
        ? `Письмо с данными для входа не отправлено: ${reason}. Передайте пароль вручную.`
        : 'Письмо с данными для входа не отправлено. Передайте пароль вручную.',
    }
  }

  return {
    kind: 'unknown',
    message: '',
  }
}

/**
 * Удобная обёртка: показывает тост с результатом создания пользователя,
 * учитывая успех/провал доставки письма.
 *
 * @param baseSuccessMessage — базовый текст успеха бизнес-операции
 *                             (например, «Сотрудник успешно создан»).
 *                             К нему будет добавлена фраза про письмо.
 * @param info               — ответ бэка (email_sent / email_error).
 */
export function notifyEmailDelivery(
  baseSuccessMessage: string,
  info: EmailDeliveryInfo | null | undefined,
): void {
  const status = formatEmailDeliveryStatus(info)

  // В DevTools → Console: бэкенд не пишет сюда; это ответ API про письмо.
  if (import.meta.env.DEV) {
    console.info('[SkillPass][email-delivery]', {
      email_sent: info?.email_sent,
      email_error: info?.email_error ?? null,
      kind: status.kind,
    })
  }

  if (status.kind === 'sent') {
    notify.success(`${baseSuccessMessage}. ${status.message}`)
    return
  }

  if (status.kind === 'failed') {
    notify.warn(`${baseSuccessMessage}, однако ${lowerFirst(status.message)}`, 7000)
    return
  }

  notify.success(baseSuccessMessage)
}

function lowerFirst(s: string): string {
  if (!s) return s
  return s.charAt(0).toLowerCase() + s.slice(1)
}
