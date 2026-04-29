/**
 * ЭТАП D — BRIEFINGS / JOURNALS
 *
 * Реализованные backend endpoints (POST-мутации):
 *   POST /functions/v1/sign_briefing_event
 *   POST /functions/v1/sign_briefing_journal_instructor
 *   POST /functions/v1/org-create-fire-briefing-event
 *   POST /functions/v1/org-create-labor-briefing-event
 *   POST /functions/v1/org-create-atz-briefing-event
 *   POST /functions/v1/org-delete-briefing-event
 *   POST /functions/v1/org-delete-briefing-journal-entry
 *   POST /functions/v1/update_briefing_event_schedule
 *
 * READ endpoints (подключены через backendReads.ts):
 *   GET /functions/v1/briefing-events?employee_id=
 *   GET /functions/v1/briefing-journal-entries?employee_id=&briefing_type=&journal_domain=
 *   GET /functions/v1/briefing-journal-entries?organization_id=&briefing_type=&journal_domain=
 *
 * Журнал нештатных ситуаций (labor-incident) backend ещё не отдаёт — оставлены
 * заглушки с warning. Когда появится /labor-incident-journal-entries — точечно
 * заменить.
 */

import { apiClient, normalizeList, type BackendListResponse } from '@/lib/apiClient'
import {
  getBriefingEventsList,
  getBriefingJournalEntriesList,
} from './backendReads'
import type {
  BriefingJournalEntry,
  BriefingType,
  BriefingJournalFilters,
  JournalDomain,
} from './briefingJournal'
import type {
  LaborIncidentJournalEntry,
  LaborIncidentJournalFilters,
  LaborIncidentJournalInsert,
  LaborIncidentJournalUpdate,
} from './laborIncidentJournal'

// ── Types (повторяют BriefingEvent из хука, чтобы не создавать циклической зависимости) ──

export type BriefingEventType =
  | 'intro' | 'primary' | 'repeat'
  | 'fire_intro' | 'fire_primary' | 'fire_repeat' | 'fire_unplanned' | 'fire_targeted'
  | 'labor_unplanned' | 'labor_targeted'
  | 'atz_intro' | 'atz_primary' | 'atz_repeat' | 'atz_instruction'

export type BriefingEventStatus = 'assigned' | 'signed' | 'closed' | 'cancelled'

export type BriefingEvent = {
  id: string
  employee_id: string
  briefing_type: BriefingEventType
  scheduled_at: string
  status: BriefingEventStatus
  created_at: string
  employee_signed_at: string | null
  employee_signature_text: string | null
  journal_entry_id: string | null
  location?: string | null
  description?: string | null
}

// ── Response types ────────────────────────────────────────────────────

export interface SignBriefingEventResponse {
  ok: boolean
  where?: string
  error?: string
  event_id?: string
  journal_entry_id?: string
  next_event?: { id: string; briefing_type: string; scheduled_at: string }
  created_primary?: boolean
}

export interface SignBriefingJournalInstructorResponse {
  ok: boolean
  where?: string
  error?: string
  journal_entry_id?: string
}

export interface CreateBriefingEventResponse {
  ok: boolean
  where?: string
  error?: string
  event_id?: string
  briefing_type?: string
  scheduled_at?: string
}

export interface DeleteBriefingEventResponse {
  ok: boolean
  where?: string
  error?: string
  event_id?: string
}

export interface DeleteBriefingJournalEntryResponse {
  ok: boolean
  where?: string
  error?: string
  journal_entry_id?: string
}

export interface UpdateBriefingEventScheduleResponse {
  ok: boolean
  where?: string
  error?: string
}

// ── Mutations (реальные backend вызовы) ───────────────────────────────

/**
 * Сотрудник подписывает событие инструктажа.
 * POST /functions/v1/sign_briefing_event
 */
export async function signBriefingEvent(
  eventId: string,
  signatureText: string
): Promise<SignBriefingEventResponse> {
  return apiClient.post<SignBriefingEventResponse>('/functions/v1/sign_briefing_event', {
    event_id: eventId,
    signature_text: signatureText,
  })
}

/**
 * Инструктор подписывает запись журнала.
 * POST /functions/v1/sign_briefing_journal_instructor
 */
export async function signBriefingJournalInstructor(
  journalEntryId: string
): Promise<SignBriefingJournalInstructorResponse> {
  return apiClient.post<SignBriefingJournalInstructorResponse>(
    '/functions/v1/sign_briefing_journal_instructor',
    { journal_entry_id: journalEntryId }
  )
}

/**
 * Создать событие инструктажа (ОТ/ПБ/АТЗ).
 * Тип определяет endpoint.
 */
export async function createBriefingEvent(
  domain: 'fire' | 'labor' | 'atz',
  payload: {
    employee_id: string
    briefing_type?: string
    scheduled_at: string
    reason?: string
  }
): Promise<CreateBriefingEventResponse> {
  const pathMap = {
    fire: '/functions/v1/org-create-fire-briefing-event',
    labor: '/functions/v1/org-create-labor-briefing-event',
    atz: '/functions/v1/org-create-atz-briefing-event',
  }
  return apiClient.post<CreateBriefingEventResponse>(pathMap[domain], payload)
}

/**
 * Удалить событие инструктажа.
 * POST /functions/v1/org-delete-briefing-event
 */
export async function deleteBriefingEvent(
  eventId: string
): Promise<DeleteBriefingEventResponse> {
  return apiClient.post<DeleteBriefingEventResponse>('/functions/v1/org-delete-briefing-event', {
    event_id: eventId,
  })
}

/**
 * Удалить запись из журнала инструктажей.
 * POST /functions/v1/org-delete-briefing-journal-entry
 */
export async function deleteBriefingJournalEntry(
  journalEntryId: string
): Promise<DeleteBriefingJournalEntryResponse> {
  return apiClient.post<DeleteBriefingJournalEntryResponse>(
    '/functions/v1/org-delete-briefing-journal-entry',
    { journal_entry_id: journalEntryId }
  )
}

/**
 * Обновить расписание события инструктажа.
 * POST /functions/v1/update_briefing_event_schedule
 */
export async function updateBriefingEventSchedule(
  eventId: string,
  scheduledAt: string,
  location?: string
): Promise<UpdateBriefingEventScheduleResponse> {
  return apiClient.post<UpdateBriefingEventScheduleResponse>(
    '/functions/v1/update_briefing_event_schedule',
    {
      event_id: eventId,
      scheduled_at: scheduledAt,
      ...(location !== undefined ? { location } : {}),
    }
  )
}

// ── READ операции (подключены к реальному backend) ───────────────────

/**
 * GET /functions/v1/briefing-events?employee_id=
 * Получить события инструктажей для сотрудника.
 */
export async function getBriefingEvents(employeeId: string): Promise<BriefingEvent[]> {
  const items = await getBriefingEventsList({ employee_id: employeeId })
  return items.map((e) => ({
    id: e.id,
    employee_id: e.employee_id ?? '',
    briefing_type: (e.briefing_type ?? 'intro') as BriefingEventType,
    scheduled_at: e.scheduled_at ?? '',
    status: (e.status ?? 'assigned') as BriefingEventStatus,
    created_at: '',
    employee_signed_at: null,
    employee_signature_text: null,
    journal_entry_id: null,
    location: e.location ?? null,
    description: e.description ?? null,
  }))
}

/**
 * GET /functions/v1/briefing-journal-entries?employee_id=&briefing_type=&journal_domain=
 * Фильтры по диапазону дат / поиску по ФИО применяем на клиенте — backend такие
 * параметры не принимает (см. read.go ListBriefingJournalEntriesInput).
 */
export async function getBriefingJournalEntries(
  employeeId: string,
  briefingType: BriefingType,
  filters?: BriefingJournalFilters,
  journalDomain?: JournalDomain,
): Promise<BriefingJournalEntry[]> {
  const items = await getBriefingJournalEntriesList({
    employee_id: employeeId,
    briefing_type: briefingType,
    ...(journalDomain ? { journal_domain: journalDomain } : {}),
  })
  return applyJournalClientFilters(items.map(mapJournalEntry), filters)
}

/**
 * GET /functions/v1/briefing-journal-entries?organization_id=&briefing_type=&journal_domain=
 * Версия для org-admin (фильтр по орг-id ставит сам backend по роли caller).
 */
export async function getBriefingJournalEntriesForOrg(
  orgId: string,
  journalId: BriefingType | null,
  filters?: BriefingJournalFilters,
  journalDomain?: JournalDomain,
): Promise<BriefingJournalEntry[]> {
  const items = await getBriefingJournalEntriesList({
    organization_id: orgId,
    ...(journalId ? { briefing_type: journalId } : {}),
    ...(journalDomain ? { journal_domain: journalDomain } : {}),
  })
  return applyJournalClientFilters(items.map(mapJournalEntry), filters)
}

// ── маппинг и клиентские фильтры ──────────────────────────────────────

function mapJournalEntry(
  e: import('./backendReads').BriefingJournalEntryListItem,
): BriefingJournalEntry {
  return {
    id: e.id,
    org_id: e.org_id ?? null,
    journal_domain: (e.journal_domain ?? undefined) as JournalDomain | undefined,
    employee_id: e.employee_id ?? '',
    employee_fio: e.employee_fio ?? '',
    birth_year: e.birth_year ?? null,
    position: e.position ?? null,
    department: e.department ?? null,
    briefing_type: (e.briefing_type ?? 'intro') as BriefingType,
    training_kind: (e.training_kind ?? null) as BriefingJournalEntry['training_kind'],
    unplanned_reason: e.unplanned_reason ?? null,
    briefing_date: e.briefing_date ?? '',
    instructor_fio: e.instructor_fio ?? '',
    instructor_position: e.instructor_position ?? null,
    instructor_id: null,
    instructor_signature_text: null,
    employee_signed_at: null,
    instructor_signed_at: null,
    status: (e.status ?? 'pending') as BriefingJournalEntry['status'],
    next_due_at: e.next_due_at ?? null,
    created_at: '',
  }
}

function applyJournalClientFilters(
  rows: BriefingJournalEntry[],
  filters?: BriefingJournalFilters,
): BriefingJournalEntry[] {
  if (!filters) return rows
  let out = rows
  if (filters.dateFrom) {
    out = out.filter((r) => r.briefing_date >= filters.dateFrom!)
  }
  if (filters.dateTo) {
    out = out.filter((r) => r.briefing_date <= filters.dateTo!)
  }
  if (filters.searchFio?.trim()) {
    const q = filters.searchFio.trim().toLowerCase()
    out = out.filter((r) => (r.employee_fio ?? '').toLowerCase().includes(q))
  }
  if (filters.briefingKind && filters.briefingKind !== 'all') {
    out = out.filter((r) => r.briefing_type === filters.briefingKind)
  }
  if (filters.laborBriefingKind && filters.laborBriefingKind !== 'all') {
    out = out.filter((r) => r.briefing_type === filters.laborBriefingKind)
  }
  return out
}

/**
 * GET /functions/v1/labor-incident-journal-entries?organization_id=
 * Фильтры по диапазону дат / поиску по ФИО применяем на клиенте — backend
 * принимает только organization_id (см. catalog.go).
 */
export async function getLaborIncidentJournalEntries(
  orgId: string,
  filters?: LaborIncidentJournalFilters
): Promise<LaborIncidentJournalEntry[]> {
  const raw = await apiClient.getWithParams<
    BackendListResponse<LaborIncidentJournalEntry>
  >('/functions/v1/labor-incident-journal-entries', { organization_id: orgId })
  const norm = normalizeList<LaborIncidentJournalEntry>(raw)
  return applyLaborIncidentClientFilters(norm.items, filters)
}

/** POST /functions/v1/labor-incident-journal-entries */
export async function createLaborIncidentJournalEntry(
  payload: LaborIncidentJournalInsert
): Promise<{ data: LaborIncidentJournalEntry | null; error: string | null }> {
  try {
    const data = await apiClient.post<LaborIncidentJournalEntry>(
      '/functions/v1/labor-incident-journal-entries',
      payload,
    )
    return { data, error: null }
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Не удалось создать запись',
    }
  }
}

/** PATCH /functions/v1/labor-incident-journal-entries/:id */
export async function updateLaborIncidentJournalEntry(
  id: string,
  payload: LaborIncidentJournalUpdate
): Promise<{ error: string | null }> {
  try {
    await apiClient.patch<LaborIncidentJournalEntry>(
      `/functions/v1/labor-incident-journal-entries/${id}`,
      payload,
    )
    return { error: null }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Не удалось обновить запись',
    }
  }
}

/** DELETE /functions/v1/labor-incident-journal-entries/:id */
export async function deleteLaborIncidentJournalEntry(
  id: string
): Promise<{ error: string | null }> {
  try {
    await apiClient.delete<{ ok?: boolean }>(
      `/functions/v1/labor-incident-journal-entries/${id}`,
    )
    return { error: null }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Не удалось удалить запись',
    }
  }
}

function applyLaborIncidentClientFilters(
  rows: LaborIncidentJournalEntry[],
  filters?: LaborIncidentJournalFilters,
): LaborIncidentJournalEntry[] {
  if (!filters) return rows
  let out = rows
  if (filters.dateFrom) {
    out = out.filter((r) => (r.incident_date ?? '') >= filters.dateFrom!)
  }
  if (filters.dateTo) {
    out = out.filter((r) => (r.incident_date ?? '') <= filters.dateTo!)
  }
  if (filters.searchFio?.trim()) {
    const q = filters.searchFio.trim().toLowerCase()
    out = out.filter((r) => (r.victim_full_name ?? '').toLowerCase().includes(q))
  }
  return out
}
