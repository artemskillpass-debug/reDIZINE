/**
 * БЛОК 1 — ПОЛЬЗОВАТЕЛИ / АДМИНКА
 *
 * API-обёртки для перенесённых с Supabase Edge Functions сценариев.
 * Все вызовы идут на наш Go backend через единый apiClient (JWT в Authorization).
 *
 * Backend endpoints:
 *   POST /functions/v1/admin-add-user
 *   POST /functions/v1/admin-update-user
 *   POST /functions/v1/admin-delete-user     (single + batch)
 *   POST /functions/v1/org-create-employee
 *   POST /functions/v1/org-import-employees
 *   POST /functions/v1/admin-delete-organization
 *
 * Контракт максимально совместим со старыми edge-functions:
 *   - поля payload и ответа сохранены (camelCase + snake_case алиасы)
 *   - форма `{ ok, error, where, ... }` остаётся
 *   - user_id / userId одновременно доступны через нормализатор
 */
import { apiClient } from '@/lib/apiClient'

// ─────────────────────────────────────────────────────────────
// Общие типы
// ─────────────────────────────────────────────────────────────

export type UserRole = 'employee' | 'org_admin' | 'super_admin' | 'vendor'

export interface ApiResult {
  ok: boolean
  where?: string
  error?: string
  warning?: string
}

// ─────────────────────────────────────────────────────────────
// admin-add-user
// ─────────────────────────────────────────────────────────────

export interface AdminAddUserPayload {
  email: string
  password: string
  /** Принимается в обоих написаниях: fullName и full_name */
  full_name?: string | null
  fullName?: string | null
  /** Для super_admin: обязательно если нужен org_admin. Для org_admin подставляется сервером. */
  org_id?: string | null
  company_id?: string | null
  make_org_admin?: boolean
  /**
   * Legacy-поля: раньше edge function принимал их, новый backend их пока не использует.
   * Оставляем в типе ради совместимости с UI-формами.
   */
  role?: string | null
  hire_date?: string | null
  birth_year?: number | null
  position?: string | null
  department?: string | null
  responsibility_area?: string | null
}

export interface AdminAddUserResponse extends ApiResult {
  /** Новый backend кладёт в `user_id`, старый edge function — в `userId`. Нормализуем ниже. */
  user_id?: string
  userId?: string
  email?: string
  password?: string
  organization_id?: string
  role?: string
  email_sent?: boolean
  email_error?: string
}

/**
 * Создать пользователя (админский сценарий).
 * Возвращает {ok, user_id, userId, ...} — оба поля для совместимости со старым UI.
 */
export async function adminAddUser(
  payload: AdminAddUserPayload,
): Promise<AdminAddUserResponse> {
  const body: Record<string, unknown> = {
    email: payload.email,
    password: payload.password,
    fullName: payload.fullName ?? payload.full_name ?? null,
    full_name: payload.full_name ?? payload.fullName ?? null,
    company_id: payload.company_id ?? null,
    org_id: payload.org_id ?? payload.company_id ?? null,
    make_org_admin: payload.make_org_admin ?? false,
  }
  // Прокидываем legacy-поля «как есть» — backend игнорирует неизвестные поля.
  if (payload.role != null) body.role = payload.role
  if (payload.hire_date != null) body.hire_date = payload.hire_date
  if (payload.birth_year != null) body.birth_year = payload.birth_year
  if (payload.position != null) body.position = payload.position
  if (payload.department != null) body.department = payload.department
  if (payload.responsibility_area != null) body.responsibility_area = payload.responsibility_area

  const raw = await apiClient.post<AdminAddUserResponse>(
    '/functions/v1/admin-add-user',
    body,
  )

  const id = raw.user_id ?? raw.userId ?? undefined
  return { ...raw, user_id: id, userId: id }
}

// ─────────────────────────────────────────────────────────────
// admin-create-user-with-courses
// (super_admin: создаёт пользователя и сразу выдаёт ему курсы)
// ─────────────────────────────────────────────────────────────

export interface AdminCreateUserWithCoursesPayload {
  email: string
  password: string
  full_name?: string | null
  /** ID опубликованных курсов, которые нужно выдать пользователю (может быть пустым). */
  course_ids?: string[]
  /** Ограничить доступ по времени (до access_until). */
  limit_access?: boolean
  /** ISO-строка с датой окончания доступа. Обязательна, если limit_access=true. */
  access_until?: string | null
}

export interface AdminCreateUserWithCoursesGrantedCourse {
  id: string
  title: string
}

export interface AdminCreateUserWithCoursesResponse extends ApiResult {
  user_id?: string
  userId?: string
  user_created?: boolean
  courses_granted?: AdminCreateUserWithCoursesGrantedCourse[]
  limit_access?: boolean
  access_until?: string | null
  email_sent?: boolean
  email_error?: string
}

/**
 * Создать пользователя и сразу выдать ему курсы (super_admin).
 * Тело совместимо со старой edge function.
 */
export async function adminCreateUserWithCourses(
  payload: AdminCreateUserWithCoursesPayload,
): Promise<AdminCreateUserWithCoursesResponse> {
  const body: Record<string, unknown> = {
    email: payload.email,
    password: payload.password,
    full_name: payload.full_name ?? null,
    course_ids: payload.course_ids ?? [],
    limit_access: payload.limit_access ?? false,
    access_until: payload.access_until ?? null,
  }
  const raw = await apiClient.post<AdminCreateUserWithCoursesResponse>(
    '/functions/v1/admin-create-user-with-courses',
    body,
  )
  const id = raw.user_id ?? raw.userId ?? undefined
  return { ...raw, user_id: id, userId: id }
}

// ─────────────────────────────────────────────────────────────
// admin-update-user
// ─────────────────────────────────────────────────────────────

export interface AdminUpdateUserPayload {
  user_id: string
  password?: string
  full_name?: string | null
  role?: UserRole | string | null
  responsibility_area?: string | null
  position?: string | null
}

export interface AdminUpdateUserResponse extends ApiResult {
  user_id?: string
}

export async function adminUpdateUser(
  payload: AdminUpdateUserPayload,
): Promise<AdminUpdateUserResponse> {
  return apiClient.post<AdminUpdateUserResponse>('/functions/v1/admin-update-user', payload)
}

// ─────────────────────────────────────────────────────────────
// admin-delete-user
// ─────────────────────────────────────────────────────────────

export interface AdminDeleteUserSingleResponse extends ApiResult {
  mode?: 'single'
  user_id?: string
}

export interface AdminDeleteUserBatchResponse extends ApiResult {
  mode?: 'batch'
  total?: number
  successCount?: number
  failureCount?: number
  successes?: Array<{ userId?: string }>
  failures?: Array<{ userId?: string; where?: string; error?: string }>
  warnings?: string[]
}

export type AdminDeleteUserResponse =
  | AdminDeleteUserSingleResponse
  | AdminDeleteUserBatchResponse

/**
 * Удалить одного пользователя.
 * Использует одиночный режим (user_id в теле).
 */
export async function adminDeleteUser(
  userId: string,
): Promise<AdminDeleteUserSingleResponse> {
  return apiClient.post<AdminDeleteUserSingleResponse>('/functions/v1/admin-delete-user', {
    user_id: userId,
  })
}

/**
 * Удалить пакетом пользователей.
 * Использует batch-режим: один запрос, сервер возвращает сводку {total, successCount, failureCount, successes, failures}.
 */
export async function adminDeleteUsers(
  userIds: string[],
): Promise<AdminDeleteUserBatchResponse> {
  return apiClient.post<AdminDeleteUserBatchResponse>('/functions/v1/admin-delete-user', {
    user_ids: userIds,
  })
}

// ─────────────────────────────────────────────────────────────
// org-create-employee
// ─────────────────────────────────────────────────────────────

export interface OrgCreateEmployeePayload {
  email: string
  password: string
  full_name?: string | null
  hire_date?: string | null
  birth_year?: number | null
  position?: string | null
  department?: string | null
}

export interface OrgCreateEmployeeResponse extends ApiResult {
  user_id?: string
  email?: string
  intro_event_error?: boolean
  fire_event_error?: boolean
  atz_event_error?: boolean
  email_sent?: boolean
  email_error?: string
}

export async function orgCreateEmployee(
  payload: OrgCreateEmployeePayload,
): Promise<OrgCreateEmployeeResponse> {
  return apiClient.post<OrgCreateEmployeeResponse>(
    '/functions/v1/org-create-employee',
    payload,
  )
}

// ─────────────────────────────────────────────────────────────
// org-import-employees
// ─────────────────────────────────────────────────────────────

export interface OrgImportEmployeeItem {
  login?: string
  email: string
  password?: string
  hire_date?: string | null
  birth_year?: number | null
  position?: string | null
  department?: string | null
}

export interface OrgImportEmployeesResultItem {
  index: number
  email: string
  status: 'created' | 'skipped' | 'failed'
  reason?: string
  intro_event_error?: boolean
}

export interface OrgImportEmployeesResponse extends ApiResult {
  total?: number
  created?: number
  skipped?: number
  failed?: number
  results?: OrgImportEmployeesResultItem[]
}

export async function orgImportEmployees(
  employees: OrgImportEmployeeItem[],
): Promise<OrgImportEmployeesResponse> {
  return apiClient.post<OrgImportEmployeesResponse>(
    '/functions/v1/org-import-employees',
    { employees },
  )
}

// ─────────────────────────────────────────────────────────────
// admin-delete-organization
// ─────────────────────────────────────────────────────────────

export interface AdminDeleteOrganizationResponse extends ApiResult {
  organizationId?: string
  usersAffected?: number
}

/**
 * Удалить организацию (super_admin). Backend: POST /functions/v1/admin-delete-organization
 */
export async function adminDeleteOrganization(
  organizationId: string,
): Promise<AdminDeleteOrganizationResponse> {
  return apiClient.post<AdminDeleteOrganizationResponse>(
    '/functions/v1/admin-delete-organization',
    { organization_id: organizationId },
  )
}
