/**
 * Метрики по журналам инструктажей для организации (org-admin).
 *
 * Источник данных: backend GET /functions/v1/briefing-journal-entries
 *   ?organization_id=<orgId>&journal_domain=<labor|fire|antiterror>
 *
 * Backend не предоставляет агрегированный stats-эндпоинт, поэтому считаем
 * на клиенте: подгружаем все записи по 3 доменам и группируем по slotId.
 */
import { useState, useEffect, useCallback } from 'react'
import type { JournalMetrics } from '@/shared/components/JournalCardsGrid'
import { getBriefingJournalEntriesForOrg } from '@/shared/api/briefingsApi'
import type { BriefingJournalEntry } from '@/shared/api/briefingJournal'

type DomainStats = {
  totalEntries: number
  employees: Set<string>
}

function aggregate(entries: BriefingJournalEntry[]): DomainStats {
  const employees = new Set<string>()
  for (const e of entries) {
    if (e.employee_id) employees.add(e.employee_id)
  }
  return {
    totalEntries: entries.length,
    employees,
  }
}

function toMetrics(s: DomainStats): JournalMetrics {
  return {
    totalEntries: s.totalEntries,
    employeesCount: s.employees.size,
  }
}

export function useBriefingJournalStats(orgId: string | null) {
  const [metrics, setMetrics] = useState<Record<string, JournalMetrics>>({})
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    if (!orgId) {
      setMetrics({})
      return
    }
    setLoading(true)
    try {
      const [labor, fire, antiterror] = await Promise.all([
        getBriefingJournalEntriesForOrg(orgId, null, undefined, 'labor'),
        getBriefingJournalEntriesForOrg(orgId, null, undefined, 'fire'),
        getBriefingJournalEntriesForOrg(orgId, null, undefined, 'antiterror'),
      ])

      const laborStats = aggregate(labor)
      const fireStats = aggregate(fire)
      const atzStats = aggregate(antiterror)

      setMetrics({
        // ОТ — единый журнал учёта инструктажей
        labor: toMetrics(laborStats),
        // ПБ — журнал инструктажей (огнетушители ведём отдельно вручную, метрик нет)
        fire_instructions: toMetrics(fireStats),
        // АТЗ — единый журнал
        atz_main: toMetrics(atzStats),
      })
    } catch (err) {
      console.error('[useBriefingJournalStats]', err)
      setMetrics({})
    } finally {
      setLoading(false)
    }
  }, [orgId])

  useEffect(() => {
    load()
  }, [load])

  return { metrics, loading, reload: load }
}
