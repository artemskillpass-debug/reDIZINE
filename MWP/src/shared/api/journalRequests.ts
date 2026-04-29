/**
 * Заявки «Запрос журнала» от org-admin.
 */

export type JournalRequestPayload = {
  journal_title: string
  journal_type: string
  legal_basis: string
}

export type JournalRequest = {
  id: string
  org_id: string
  org_name: string | null
  created_by_user_id: string | null
  created_by_name: string | null
  created_by_position: string | null
  payload: JournalRequestPayload
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

export type JournalRequestInsert = {
  org_id: string
  org_name?: string | null
  created_by_user_id?: string | null
  created_by_name?: string | null
  created_by_position?: string | null
  payload: JournalRequestPayload
  status?: 'pending' | 'approved' | 'rejected'
}
