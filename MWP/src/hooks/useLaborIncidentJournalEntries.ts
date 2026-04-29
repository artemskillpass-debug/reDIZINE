/**
 * Загрузка и CRUD записей журнала несчастных случаев для организации (org-admin).
 * MIGRATION: Supabase → custom backend
 * TODO(backend): CRUD /functions/v1/labor-incident-journal-entries
 */
import { useState, useEffect, useCallback } from 'react'
import {
  getLaborIncidentJournalEntries,
  createLaborIncidentJournalEntry,
  updateLaborIncidentJournalEntry,
  deleteLaborIncidentJournalEntry,
} from '@/shared/api/briefingsApi'
import type {
  LaborIncidentJournalEntry,
  LaborIncidentJournalFilters,
  LaborIncidentJournalInsert,
  LaborIncidentJournalUpdate,
} from '@/shared/api/laborIncidentJournal'

export function useLaborIncidentJournalEntries(
  orgId: string | null,
  filters: LaborIncidentJournalFilters = {}
) {
  const [entries, setEntries] = useState<LaborIncidentJournalEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!orgId) {
      setEntries([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await getLaborIncidentJournalEntries(orgId, filters)
      setEntries(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки')
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [orgId, filters.dateFrom, filters.dateTo, filters.searchFio])

  useEffect(() => {
    load()
  }, [load])

  const create = useCallback(
    async (
      payload: Omit<LaborIncidentJournalInsert, 'org_id'>
    ): Promise<{ data: LaborIncidentJournalEntry | null; error: string | null }> => {
      if (!orgId) return { data: null, error: 'Организация не выбрана' }
      const result = await createLaborIncidentJournalEntry({ org_id: orgId, ...payload })
      if (!result.error) await load()
      return result
    },
    [orgId, load]
  )

  const update = useCallback(
    async (id: string, payload: LaborIncidentJournalUpdate): Promise<{ error: string | null }> => {
      const result = await updateLaborIncidentJournalEntry(id, payload)
      if (!result.error) await load()
      return result
    },
    [load]
  )

  const remove = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      const result = await deleteLaborIncidentJournalEntry(id)
      if (!result.error) await load()
      return result
    },
    [load]
  )

  return { entries, loading, error, reload: load, create, update, remove }
}
