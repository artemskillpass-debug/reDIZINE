/**
 * Единый справочник журналов инструктажей по ОТ (РК).
 * Используется в ролях employee и org-admin для списка журналов и маршрутов.
 */
import type { BriefingType } from '@/shared/api/briefingJournal'

export type JournalId = BriefingType

export type JournalConfig = {
  id: JournalId
  title: string
  description: string
  /** Периодичность (например для повторного — раз в 6 мес) */
  periodicity?: string
  /** Маршрут для сотрудника: /Employee/journal/:id */
  employeePath: string
  /** Маршрут для org-admin (в контексте дашборда или /org/journals/:id) */
  orgPath: string
}

const BASE_EMPLOYEE = '/Employee/journal'
const BASE_ORG = '/org/journals'

export const JOURNALS_CONFIG: JournalConfig[] = [
  {
    id: 'intro',
    title: 'Вводный журнал инструктажей',
    description: 'Регистрация вводного инструктажа по охране труда',
    employeePath: `${BASE_EMPLOYEE}/intro`,
    orgPath: `${BASE_ORG}/intro`,
  },
  {
    id: 'workplace',
    title: 'Журнал инструктажа на рабочем месте',
    description: 'Первичный, повторный и внеплановый инструктаж на рабочем месте',
    periodicity: 'Повторный не реже 1 раза в 6 месяцев',
    employeePath: `${BASE_EMPLOYEE}/workplace`,
    orgPath: `${BASE_ORG}/workplace`,
  },
]

export function getJournalById(id: string): JournalConfig | undefined {
  return JOURNALS_CONFIG.find((j) => j.id === id)
}

export function isJournalId(id: string): id is JournalId {
  return JOURNALS_CONFIG.some((j) => j.id === id)
}
