/**
 * Количество записей журналов текущего сотрудника по слотам.
 * MIGRATION: Supabase → custom backend
 * TODO(backend): GET /functions/v1/employee-journal-counts
 * Возвращает нули (graceful degradation) до реализации backend.
 */
import { useState, useEffect, useCallback } from 'react'

export function useEmployeeJournalCounts() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    // TODO(backend): GET /functions/v1/employee-journal-counts?employee_id=
    setCounts({})
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return { counts, loading, reload: load }
}
