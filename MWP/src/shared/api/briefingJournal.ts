/**
 * API журналов инструктажей по ОТ (briefing_journal_entries).
 * Сотрудник читает только свои записи (RLS по employee_id = auth.uid()).
 */

export type BriefingType = 'intro' | 'primary' | 'repeat' | 'workplace' | 'unplanned' | 'targeted'

/** Вид инструктажа в объединённом журнале «на рабочем месте». */
export type TrainingKind = 'primary' | 'repeat' | 'unscheduled'

/** Виды инструктажа по ПБ для единого журнала (приказная форма). */
export type FireBriefingKind = 'intro' | 'primary' | 'repeat' | 'unplanned' | 'targeted'

/** Виды инструктажа в журнале «на рабочем месте» ОТ (для фильтра). */
export type LaborBriefingKind = 'primary' | 'repeat' | 'unplanned' | 'targeted'

export type JournalDomain = 'labor' | 'fire' | 'antiterror'

export type BriefingJournalEntry = {
  id: string
  org_id: string | null
  journal_domain?: JournalDomain
  employee_id: string
  employee_fio: string
  birth_year: number | null
  position: string | null
  department: string | null
  briefing_type: BriefingType
  /** Заполняется для записей в объединённом журнале; для старых primary/repeat может быть null (вывод из briefing_type). */
  training_kind?: TrainingKind | null
  /** Причина проведения внепланового инструктажа. Только для briefing_type=unplanned. */
  unplanned_reason?: string | null
  briefing_date: string
  instructor_fio: string
  instructor_position: string | null
  instructor_id: string | null
  instructor_signature_text: string | null
  employee_signed_at: string | null
  instructor_signed_at: string | null
  status: 'draft' | 'pending' | 'approved'
  next_due_at: string | null
  created_at: string
}

export type BriefingJournalFilters = {
  dateFrom?: string
  dateTo?: string
  searchFio?: string
  /** Для единого журнала ПБ: фильтр по виду инструктажа */
  briefingKind?: FireBriefingKind | 'all'
  /** Для журнала ОТ «на рабочем месте»: фильтр по виду инструктажа */
  laborBriefingKind?: LaborBriefingKind | 'all'
}
