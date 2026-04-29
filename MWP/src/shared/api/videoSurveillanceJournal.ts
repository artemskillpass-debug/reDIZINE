/**
 * API для журнала ТО систем видеонаблюдения.
 * MIGRATION: Supabase → custom backend
 * TODO(backend): CRUD /functions/v1/video-surveillance-categories, /video-surveillance-journals, /video-surveillance-entries
 * Все функции — typed TODO stubs до реализации backend.
 */

export type VideoSurveillanceCategory = {
  id: string
  org_id: string
  title: string
  description: string | null
  created_at: string
}

export type VideoSurveillanceJournal = {
  id: string
  category_id: string
  org_id: string
  object_name: string | null
  systems_list: string | null
  contract_number: string | null
  annual_cost: string | null
  customer_bank_details: string | null
  executor_bank_details: string | null
  responsible_person: string | null
  order_number: string | null
  executor_persons: string | null
  created_at: string
  updated_at: string
}

export type VideoSurveillanceEntry = {
  id: string
  org_id: string
  category_id: string
  work_date: string
  system_types: string | null
  work_description: string | null
  replaced_items: string | null
  executor_signature: string | null
  customer_signature: string | null
  created_at: string
  updated_at: string
}

export type VideoSurveillanceEntryForm = {
  work_date: string
  system_types: string
  work_description: string
  replaced_items: string
  executor_signature: string
  customer_signature: string
}

const JOURNAL_FORM_KEYS = [
  'objectName', 'systemsList', 'contractNumber', 'annualCost',
  'customerBankDetails', 'executorBankDetails', 'responsiblePerson',
  'orderNumber', 'executorPersons',
] as const

export type JournalFormKey = (typeof JOURNAL_FORM_KEYS)[number]

export function toJournalFormFields(j: VideoSurveillanceJournal | null): Record<JournalFormKey, string> {
  if (!j) {
    return JOURNAL_FORM_KEYS.reduce((acc, k) => ({ ...acc, [k]: '' }), {} as Record<JournalFormKey, string>)
  }
  return {
    objectName: j.object_name ?? '',
    systemsList: j.systems_list ?? '',
    contractNumber: j.contract_number ?? '',
    annualCost: j.annual_cost ?? '',
    customerBankDetails: j.customer_bank_details ?? '',
    executorBankDetails: j.executor_bank_details ?? '',
    responsiblePerson: j.responsible_person ?? '',
    orderNumber: j.order_number ?? '',
    executorPersons: j.executor_persons ?? '',
  }
}

export function toDbJournal(
  form: Record<JournalFormKey, string>, categoryId: string, orgId: string
) {
  return {
    category_id: categoryId, org_id: orgId,
    object_name: form.objectName || null,
    systems_list: form.systemsList || null,
    contract_number: form.contractNumber || null,
    annual_cost: form.annualCost || null,
    customer_bank_details: form.customerBankDetails || null,
    executor_bank_details: form.executorBankDetails || null,
    responsible_person: form.responsiblePerson || null,
    order_number: form.orderNumber || null,
    executor_persons: form.executorPersons || null,
  }
}

export function emptyEntryForm(): VideoSurveillanceEntryForm {
  return {
    work_date: '', system_types: '', work_description: '',
    replaced_items: '', executor_signature: '', customer_signature: '',
  }
}

// ── Categories CRUD (TODO stubs) ─────────────────────────────────────

export async function fetchVsCategories(_orgId: string): Promise<VideoSurveillanceCategory[]> {
  console.warn('[videoSurveillanceJournal] fetchVsCategories: not implemented. Returns [].')
  return []
}

export async function createVsCategory(
  _orgId: string, _title: string, _description?: string
): Promise<VideoSurveillanceCategory> {
  console.warn('[videoSurveillanceJournal] createVsCategory: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function updateVsCategory(
  _id: string, _updates: { title?: string; description?: string }
): Promise<VideoSurveillanceCategory> {
  console.warn('[videoSurveillanceJournal] updateVsCategory: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function deleteVsCategory(_id: string): Promise<void> {
  console.warn('[videoSurveillanceJournal] deleteVsCategory: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

// ── Journal header (TODO stubs) ───────────────────────────────────────

export async function fetchVsJournal(_categoryId: string): Promise<VideoSurveillanceJournal | null> {
  console.warn('[videoSurveillanceJournal] fetchVsJournal: not implemented. Returns null.')
  return null
}

export async function upsertVsJournal(
  _form: Record<JournalFormKey, string>, _categoryId: string,
  _orgId: string, _existingId?: string
): Promise<VideoSurveillanceJournal> {
  console.warn('[videoSurveillanceJournal] upsertVsJournal: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

// ── Service entries (TODO stubs) ──────────────────────────────────────

export async function fetchVsEntries(_categoryId: string): Promise<VideoSurveillanceEntry[]> {
  console.warn('[videoSurveillanceJournal] fetchVsEntries: not implemented. Returns [].')
  return []
}

export async function createVsEntry(
  _orgId: string, _categoryId: string, _form: VideoSurveillanceEntryForm
): Promise<VideoSurveillanceEntry> {
  console.warn('[videoSurveillanceJournal] createVsEntry: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function updateVsEntry(
  _id: string, _form: VideoSurveillanceEntryForm
): Promise<VideoSurveillanceEntry> {
  console.warn('[videoSurveillanceJournal] updateVsEntry: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function deleteVsEntry(_id: string): Promise<void> {
  console.warn('[videoSurveillanceJournal] deleteVsEntry: not implemented.')
  throw new Error('Backend endpoint not implemented')
}
