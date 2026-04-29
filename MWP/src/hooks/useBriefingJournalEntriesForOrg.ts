/**
 * Загрузка записей журналов инструктажей для организации (org-admin).
 * Источник данных: backend GET /functions/v1/briefing-journal-entries
 *   ?organization_id=&briefing_type=&journal_domain=
 * (через `briefingsApi.getBriefingJournalEntriesForOrg`).
 */
import { useState, useEffect, useCallback } from 'react'
import { getBriefingJournalEntriesForOrg } from '@/shared/api/briefingsApi'
import type { BriefingJournalEntry, BriefingType, JournalDomain, FireBriefingKind, LaborBriefingKind, TrainingKind } from '@/shared/api/briefingJournal'

export type OrgBriefingFilters = {
  dateFrom?: string
  dateTo?: string
  searchFio?: string
  employeeId?: string
  status?: 'draft' | 'pending' | 'approved' | 'all'
  briefingKind?: FireBriefingKind | 'all'
  laborBriefingKind?: LaborBriefingKind | 'all'
  atzTrainingKind?: TrainingKind | 'all'
}

export function useBriefingJournalEntriesForOrg(
  orgId: string | null,
  journalId: BriefingType | null,
  filters: OrgBriefingFilters = {},
  journalDomain: JournalDomain = 'labor'
) {
  const [entries, setEntries] = useState<BriefingJournalEntry[]>([])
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
      const data = await getBriefingJournalEntriesForOrg(
        orgId,
        journalId,
        filters,
        journalDomain
      )
      setEntries(data)
    } catch (err: any) {
      setError(err?.message ?? 'Ошибка загрузки')
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [
    orgId,
    journalId,
    journalDomain,
    filters.dateFrom,
    filters.dateTo,
    filters.searchFio,
    filters.employeeId,
    filters.status,
    filters.briefingKind,
    filters.laborBriefingKind,
    filters.atzTrainingKind,
  ])

  useEffect(() => {
    load()
  }, [load])

  return { entries, loading, error, reload: load }
}
