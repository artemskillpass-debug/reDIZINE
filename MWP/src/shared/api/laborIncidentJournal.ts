/**
 * API журнала учёта несчастных случаев (labor_incident_journal_entries).
 * Org-admin: CRUD по записям своей организации (RLS).
 */

export type LaborIncidentJournalEntry = {
  id: string
  org_id: string
  created_by: string | null
  created_at: string
  updated_at: string
  incident_date: string | null
  victim_full_name: string | null
  birth_year: number | null
  work_experience: string | null
  profession_position: string | null
  incident_place: string | null
  circumstances: string | null
  injury_severity: string | null
  act_date_and_number: string | null
  guilt_degree: string | null
  official_signature: string | null
  row_no: number | null
  status: 'draft' | 'final' | null
}

export type LaborIncidentJournalFilters = {
  dateFrom?: string
  dateTo?: string
  searchFio?: string
}

export type LaborIncidentJournalInsert = {
  org_id: string
  incident_date?: string | null
  victim_full_name?: string | null
  birth_year?: number | null
  work_experience?: string | null
  profession_position?: string | null
  incident_place?: string | null
  circumstances?: string | null
  injury_severity?: string | null
  act_date_and_number?: string | null
  guilt_degree?: string | null
  official_signature?: string | null
  row_no?: number | null
  status?: 'draft' | 'final' | null
}

export type LaborIncidentJournalUpdate = Partial<Omit<LaborIncidentJournalInsert, 'org_id'>>
