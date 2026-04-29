/**
 * Загрузка всех записей журналов ОТ текущего сотрудника (вводный + на рабочем месте).
 * Источник: backend GET /functions/v1/briefing-journal-entries
 *   ?employee_id=&briefing_type=intro&journal_domain=labor
 */
import { useState, useEffect, useCallback } from 'react'
import { authService } from '@/lib/authService'
import { getBriefingJournalEntries } from '@/shared/api/briefingsApi'
import type { BriefingJournalEntry } from '@/shared/api/briefingJournal'

export function useEmployeeLaborJournalEntries() {
  const [entries, setEntries] = useState<BriefingJournalEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const me = await authService.me()
      if (!me.ok || !me.user) {
        setError('Пользователь не авторизован')
        setEntries([])
        setLoading(false)
        return
      }
      const data = await getBriefingJournalEntries(me.user.user_id, 'intro', {}, 'labor')
      setEntries(data)
    } catch (err: any) {
      setError(err?.message ?? 'Ошибка загрузки')
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return { entries, loading, error, reload: load }
}
