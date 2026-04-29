/**
 * БЛОК 2 — ЗАЯВКИ / ПОКУПКИ
 *
 * API-обёртки для перенесённых с Supabase Edge Functions сценариев одобрения
 * заявок. Все вызовы идут на наш Go backend через единый apiClient (JWT в
 * Authorization). Проверка прав (super_admin) выполняется на бэкенде.
 *
 * Backend endpoints:
 *   POST /functions/v1/approve-access-request
 *   POST /functions/v1/approve-course-purchase
 *
 * Контракт ответа максимально совместим со старой edge function — структура
 * `{ ok, user_id, user_created, email, ... }` сохранена, типы расширены, чтобы
 * UI мог не использовать `any`.
 */
import { apiClient } from '@/lib/apiClient'

// ─────────────────────────────────────────────────────────────
// Общие типы
// ─────────────────────────────────────────────────────────────

export interface ApiResult {
  ok: boolean
  where?: string
  error?: string
  warning?: string
}

// ─────────────────────────────────────────────────────────────
// approve-access-request
// ─────────────────────────────────────────────────────────────

export interface ApproveAccessRequestPayload {
  /**
   * Необязательные дополнительные параметры — сохранены ради обратной
   * совместимости со старой edge function. Backend их игнорирует.
   */
  target_company_id?: string
  courses?: string[]
}

export interface ApproveAccessRequestResponse extends ApiResult {
  request_id?: string
  user_id?: string
  organization_id?: string
  email?: string
  /** Пароль, сгенерированный при создании нового пользователя. */
  password?: string
  /** Алиас password из старой edge function. */
  temporary_password?: string
  email_sent?: boolean
  email_error?: string
  user_created?: boolean
}

/**
 * Одобрить заявку на доступ к платформе (super_admin).
 * POST /functions/v1/approve-access-request
 */
export async function approveAccessRequest(
  requestId: string,
  options?: ApproveAccessRequestPayload,
): Promise<ApproveAccessRequestResponse> {
  return apiClient.post<ApproveAccessRequestResponse>(
    '/functions/v1/approve-access-request',
    {
      request_id: requestId,
      ...(options ?? {}),
    },
  )
}

// ─────────────────────────────────────────────────────────────
// approve-course-purchase
// ─────────────────────────────────────────────────────────────

export interface ApproveCoursePurchasePayload {
  /**
   * Необязательные поля, сохранены ради совместимости. Backend принимает
   * только `request_id` и читает всё остальное из БД.
   */
  [key: string]: unknown
}

export interface ApproveCoursePurchaseResponse extends ApiResult {
  request_id?: string
  user_id?: string
  email?: string
  /** Список фактически назначенных курсов (по названиям). */
  courses_granted?: string[]
  email_sent?: boolean
  email_error?: string
  user_created?: boolean
}

/**
 * Одобрить заявку на покупку курсов (super_admin).
 * POST /functions/v1/approve-course-purchase
 */
export async function approveCoursePurchase(
  requestId: string,
  options?: ApproveCoursePurchasePayload,
): Promise<ApproveCoursePurchaseResponse> {
  return apiClient.post<ApproveCoursePurchaseResponse>(
    '/functions/v1/approve-course-purchase',
    {
      request_id: requestId,
      ...(options ?? {}),
    },
  )
}
