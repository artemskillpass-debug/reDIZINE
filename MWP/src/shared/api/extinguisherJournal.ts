/**
 * API для журнала огнетушителей: категории, паспорта, записи ТО.
 * MIGRATION: Supabase → custom backend
 * TODO(backend): CRUD /functions/v1/extinguisher-categories, /extinguisher-passports, /extinguisher-service-records
 * Все функции — typed TODO stubs до реализации backend.
 */

export type ExtinguisherCategory = {
  id: string
  org_id: string
  title: string
  description: string | null
  created_at: string
}

export type ExtinguisherPassport = {
  id: string
  category_id: string
  org_id: string
  number: string | null
  date_commissioning: string | null
  location: string | null
  type_brand: string | null
  manufacturer: string | null
  factory_number: string | null
  date_manufacture: string | null
  otv_brand: string | null
  created_at: string
  updated_at: string
}

export type ExtinguisherServiceRecord = {
  id: string
  passport_id: string
  date_and_type: string | null
  appearance: string | null
  total_mass: string | null
  pressure_or_gas_mass: string | null
  mobility_state: string | null
  measures_taken: string | null
  responsible_person: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

const PASSPORT_KEYS = [
  'number', 'dateCommissioning', 'location', 'typeBrand',
  'manufacturer', 'factoryNumber', 'dateManufacture', 'otvBrand',
] as const

export function toFormFields(p: ExtinguisherPassport | null): Record<string, string> {
  if (!p) {
    return PASSPORT_KEYS.reduce((acc, k) => ({ ...acc, [k]: '' }), {} as Record<string, string>)
  }
  return {
    number: p.number ?? '',
    dateCommissioning: p.date_commissioning ?? '',
    location: p.location ?? '',
    typeBrand: p.type_brand ?? '',
    manufacturer: p.manufacturer ?? '',
    factoryNumber: p.factory_number ?? '',
    dateManufacture: p.date_manufacture ?? '',
    otvBrand: p.otv_brand ?? '',
  }
}

export function toDbPassport(form: Record<string, string>, categoryId: string, orgId: string) {
  return {
    number: form.number || null,
    date_commissioning: form.dateCommissioning || null,
    location: form.location || null,
    type_brand: form.typeBrand || null,
    manufacturer: form.manufacturer || null,
    factory_number: form.factoryNumber || null,
    date_manufacture: form.dateManufacture || null,
    otv_brand: form.otvBrand || null,
    category_id: categoryId,
    org_id: orgId,
  }
}

// ── Categories CRUD (TODO stubs) ─────────────────────────────────────

export async function fetchExtinguisherCategories(_orgId: string): Promise<ExtinguisherCategory[]> {
  console.warn('[extinguisherJournal] fetchExtinguisherCategories: backend endpoint not implemented. Returns [].')
  return []
}

export async function createExtinguisherCategory(
  _orgId: string, _title: string, _description?: string
): Promise<ExtinguisherCategory> {
  console.warn('[extinguisherJournal] createExtinguisherCategory: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function updateExtinguisherCategory(
  _id: string, _updates: { title?: string; description?: string }
): Promise<ExtinguisherCategory> {
  console.warn('[extinguisherJournal] updateExtinguisherCategory: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function deleteExtinguisherCategory(_id: string): Promise<void> {
  console.warn('[extinguisherJournal] deleteExtinguisherCategory: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

// ── Passport (TODO stubs) ─────────────────────────────────────────────

export async function fetchExtinguisherPassport(_categoryId: string): Promise<ExtinguisherPassport | null> {
  console.warn('[extinguisherJournal] fetchExtinguisherPassport: not implemented. Returns null.')
  return null
}

export async function upsertExtinguisherPassport(
  _form: Record<string, string>, _categoryId: string, _orgId: string, _existingId?: string
): Promise<ExtinguisherPassport> {
  console.warn('[extinguisherJournal] upsertExtinguisherPassport: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

// ── Service records (TODO stubs) ──────────────────────────────────────

export async function fetchExtinguisherServiceRecords(_passportId: string): Promise<ExtinguisherServiceRecord[]> {
  console.warn('[extinguisherJournal] fetchExtinguisherServiceRecords: not implemented. Returns [].')
  return []
}

export async function saveExtinguisherServiceRecords(
  _passportId: string,
  _rows: Array<{
    id?: string
    date_and_type?: string
    appearance?: string
    total_mass?: string
    pressure_or_gas_mass?: string
    mobility_state?: string
    measures_taken?: string
    responsible_person?: string
  }>
): Promise<void> {
  console.warn('[extinguisherJournal] saveExtinguisherServiceRecords: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

// ── Service Entries (TODO stubs) ──────────────────────────────────────

export type ExtinguisherServiceEntry = {
  id: string
  org_id: string
  category_id: string
  service_date: string
  service_type: string | null
  appearance: string | null
  mass: string | null
  pressure_or_gas_mass: string | null
  chassis_state: string | null
  actions_taken: string | null
  responsible: string | null
  created_at: string
  updated_at: string
}

export type ServiceEntryForm = {
  service_date: string
  service_type: string
  appearance: string
  mass: string
  pressure_or_gas_mass: string
  chassis_state: string
  actions_taken: string
  responsible: string
}

export function emptyServiceEntryForm(): ServiceEntryForm {
  return {
    service_date: '', service_type: '', appearance: '', mass: '',
    pressure_or_gas_mass: '', chassis_state: '', actions_taken: '', responsible: '',
  }
}

export async function fetchServiceEntries(_categoryId: string): Promise<ExtinguisherServiceEntry[]> {
  console.warn('[extinguisherJournal] fetchServiceEntries: not implemented. Returns [].')
  return []
}

export async function createServiceEntry(
  _orgId: string, _categoryId: string, _form: ServiceEntryForm
): Promise<ExtinguisherServiceEntry> {
  console.warn('[extinguisherJournal] createServiceEntry: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function updateServiceEntry(
  _id: string, _form: ServiceEntryForm
): Promise<ExtinguisherServiceEntry> {
  console.warn('[extinguisherJournal] updateServiceEntry: not implemented.')
  throw new Error('Backend endpoint not implemented')
}

export async function deleteServiceEntry(_id: string): Promise<void> {
  console.warn('[extinguisherJournal] deleteServiceEntry: not implemented.')
  throw new Error('Backend endpoint not implemented')
}
