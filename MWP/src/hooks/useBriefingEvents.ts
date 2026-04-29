/**
 * Загрузка событий инструктажей (briefing_events) для текущего сотрудника.
 * Используется в Employee/Календарь и журналах (intro, primary, repeat).
 *
 * Источник данных: backend GET /functions/v1/briefing-events?employee_id=
 * + GET /functions/v1/briefing-journal-entries?employee_id=&journal_domain=
 * (через `briefingsApi`).
 */
import { useState, useEffect, useCallback } from 'react'
import { authService } from '@/lib/authService'
import { getBriefingEvents, getBriefingJournalEntries } from '@/shared/api/briefingsApi'

export type BriefingEventType = 'intro' | 'primary' | 'repeat' | 'fire_intro' | 'fire_primary' | 'fire_repeat' | 'fire_unplanned' | 'fire_targeted' | 'labor_unplanned' | 'labor_targeted' | 'atz_intro' | 'atz_primary' | 'atz_repeat' | 'atz_instruction'
export type BriefingEventStatus = 'assigned' | 'signed' | 'closed' | 'cancelled'

export type BriefingEvent = {
  id: string
  employee_id: string
  briefing_type: BriefingEventType
  scheduled_at: string
  status: BriefingEventStatus
  created_at: string
  employee_signed_at: string | null
  employee_signature_text: string | null
  journal_entry_id: string | null
  location?: string | null
  description?: string | null
}

const FIRE_INTRO = 'fire_intro'
const FIRE_PRIMARY = 'fire_primary'
const FIRE_REPEAT = 'fire_repeat'
const ATZ_INTRO = 'atz_intro'
const ATZ_PRIMARY = 'atz_primary'
const ATZ_REPEAT = 'atz_repeat'
const COMPLETED_STATUSES: BriefingEventStatus[] = ['closed', 'signed']

function isFireType(t: string): t is 'fire_intro' | 'fire_primary' | 'fire_repeat' | 'fire_unplanned' | 'fire_targeted' {
  return t === FIRE_INTRO || t === FIRE_PRIMARY || t === FIRE_REPEAT || t === 'fire_unplanned' || t === 'fire_targeted'
}

function isLaborType(t: string): t is 'intro' | 'primary' | 'repeat' | 'labor_unplanned' | 'labor_targeted' {
  return t === 'intro' || t === 'primary' || t === 'repeat' || t === 'labor_unplanned' || t === 'labor_targeted'
}

function isAtzType(t: string): t is 'atz_intro' | 'atz_primary' | 'atz_repeat' | 'atz_instruction' {
  return t === ATZ_INTRO || t === ATZ_PRIMARY || t === ATZ_REPEAT || t === 'atz_instruction'
}

export function useBriefingEvents() {
  const [events, setEvents] = useState<BriefingEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const me = await authService.me()
      if (!me.ok || !me.user) {
        setEvents([])
        setLoading(false)
        return
      }
      const userId = me.user.user_id

      const [allEvents, fireJournalEntries, atzJournalEntries, laborJournalEntries] =
        await Promise.all([
          getBriefingEvents(userId) as Promise<BriefingEvent[]>,
          getBriefingJournalEntries(userId, 'intro', {}, 'fire'),
          getBriefingJournalEntries(userId, 'intro', {}, 'antiterror'),
          getBriefingJournalEntries(userId, 'intro', {}, 'labor'),
        ])

      const fireJournalTypes = new Set(fireJournalEntries.map((r) => r.briefing_type))
      const atzJournalTypes = new Set(atzJournalEntries.map((r) => r.briefing_type))
      const laborJournalTypes = new Set(laborJournalEntries.map((r) => r.briefing_type))

      const laborIntroCompleted =
        allEvents.some((e) => e.briefing_type === 'intro' && COMPLETED_STATUSES.includes(e.status)) ||
        laborJournalTypes.has('intro')
      const laborPrimaryCompleted =
        allEvents.some((e) => e.briefing_type === 'primary' && COMPLETED_STATUSES.includes(e.status)) ||
        laborJournalTypes.has('primary')

      const fireIntroCompleted =
        allEvents.some((e) => e.briefing_type === FIRE_INTRO && COMPLETED_STATUSES.includes(e.status)) ||
        fireJournalTypes.has('intro')
      const firePrimaryCompleted =
        allEvents.some((e) => e.briefing_type === FIRE_PRIMARY && COMPLETED_STATUSES.includes(e.status)) ||
        fireJournalTypes.has('primary')
      const atzIntroCompleted =
        allEvents.some((e) => e.briefing_type === ATZ_INTRO && COMPLETED_STATUSES.includes(e.status)) ||
        atzJournalTypes.has('intro')
      const atzPrimaryCompleted =
        allEvents.some((e) => e.briefing_type === ATZ_PRIMARY && COMPLETED_STATUSES.includes(e.status)) ||
        atzJournalTypes.has('primary')

      const gated = allEvents.filter((e) => {
        if (isFireType(e.briefing_type)) {
          if (e.briefing_type === FIRE_INTRO) return true
          if (e.briefing_type === FIRE_PRIMARY) return fireIntroCompleted
          if (e.briefing_type === FIRE_REPEAT) return firePrimaryCompleted
          if (e.briefing_type === 'fire_unplanned' || e.briefing_type === 'fire_targeted') return true
        }
        if (isAtzType(e.briefing_type)) {
          if (e.briefing_type === 'atz_instruction') return true
          if (e.briefing_type === ATZ_INTRO) return true
          if (e.briefing_type === ATZ_PRIMARY) return atzIntroCompleted
          if (e.briefing_type === ATZ_REPEAT) return atzPrimaryCompleted
        }
        if (isLaborType(e.briefing_type)) {
          if (e.briefing_type === 'labor_unplanned' || e.briefing_type === 'labor_targeted') return true
          if (e.briefing_type === 'intro') return true
          if (e.briefing_type === 'primary') return laborIntroCompleted
          if (e.briefing_type === 'repeat') return laborPrimaryCompleted
        }
        return true
      })

      setEvents(gated)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки')
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return { events, loading, error, reload: load }
}
