/**
 * API для журнала ТО систем автоматической пожарной сигнализации (АПС).
 * MIGRATION: Supabase → custom backend
 * TODO(backend): CRUD /functions/v1/aps-categories, /aps-journals, /aps-entries
 * Все функции — typed TODO stubs. Возвращают пустые данные до реализации backend.
 */

export type ApsCategory = {
  id: string
  org_id: string
  title: string
  description: string | null
  created_at: string
}

export type ApsJournal = {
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

export type ApsEntry = {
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

export type ApsEntryForm = {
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

export type ApsJournalFormKey = (typeof JOURNAL_FORM_KEYS)[number]

export function toApsJournalFormFields(j: ApsJournal | null): Record<ApsJournalFormKey, string> {
  if (!j) {
    return JOURNAL_FORM_KEYS.reduce((acc, k) => ({ ...acc, [k]: '' }), {} as Record<ApsJournalFormKey, string>)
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

export function toDbApsJournal(
  form: Record<ApsJournalFormKey, string>,
  categoryId: string,
  orgId: string
) {
  return {
    category_id: categoryId,
    org_id: orgId,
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

export function emptyApsEntryForm(): ApsEntryForm {
  return {
    work_date: '', system_types: '', work_description: '',
    replaced_items: '', executor_signature: '', customer_signature: '',
  }
}

// ── Categories CRUD (TODO stubs) ─────────────────────────────────────

export async function fetchApsCategories(_orgId: string): Promise<ApsCategory[]> {
  console.warn('[apsJournal] fetchApsCategories: backend endpoint not implemented. Returns [].')
  return []
}

export async function createApsCategory(
  _orgId: string, _title: string, _description?: string
): Promise<ApsCategory> {
  console.warn('[apsJournal] createApsCategory: backend endpoint not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function updateApsCategory(
  _id: string, _updates: { title?: string; description?: string }
): Promise<ApsCategory> {
  console.warn('[apsJournal] updateApsCategory: backend endpoint not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function deleteApsCategory(_id: string): Promise<void> {
  console.warn('[apsJournal] deleteApsCategory: backend endpoint not implemented.')
  throw new Error('Backend endpoint not implemented')
}

// ── Journal header (TODO stubs) ───────────────────────────────────────

export async function fetchApsJournal(_categoryId: string): Promise<ApsJournal | null> {
  console.warn('[apsJournal] fetchApsJournal: backend endpoint not implemented. Returns null.')
  return null
}

export async function upsertApsJournal(
  _form: Record<ApsJournalFormKey, string>,
  _categoryId: string,
  _orgId: string,
  _existingId?: string
): Promise<ApsJournal> {
  console.warn('[apsJournal] upsertApsJournal: backend endpoint not implemented.')
  throw new Error('Backend endpoint not implemented')
}

// ── Service entries (TODO stubs) ──────────────────────────────────────

export async function fetchApsEntries(_categoryId: string): Promise<ApsEntry[]> {
  console.warn('[apsJournal] fetchApsEntries: backend endpoint not implemented. Returns [].')
  return []
}

export async function createApsEntry(
  _orgId: string, _categoryId: string, _form: ApsEntryForm
): Promise<ApsEntry> {
  console.warn('[apsJournal] createApsEntry: backend endpoint not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function updateApsEntry(_id: string, _form: ApsEntryForm): Promise<ApsEntry> {
  console.warn('[apsJournal] updateApsEntry: backend endpoint not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function deleteApsEntry(_id: string): Promise<void> {
  console.warn('[apsJournal] deleteApsEntry: backend endpoint not implemented.')
  throw new Error('Backend endpoint not implemented')
}
