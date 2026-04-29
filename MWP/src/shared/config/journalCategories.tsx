/**
 * Категории журналов (ПБ, ОТ, Антитеррор).
 * Общий справочник для org-admin и employee.
 */
import React from 'react'
import { getJournalVariantConfigs, FIRE_JOURNALS, ACCOUNTING_JOURNALS, type JournalVariantConfig } from './journalVariants'
import { getCategoryIcon } from './journalIcons'

export type JournalCategoryKey = 'fire' | 'labor' | 'antiterror' | 'accounting'

export const JOURNAL_CATEGORIES: Array<{
  key: JournalCategoryKey
  title: string
  description: string
  icon: React.ReactNode
}> = [
  {
    key: 'fire',
    title: 'Пожарная безопасность',
    description: 'Журналы и регистрация инструктажей по ПБ',
    icon: getCategoryIcon('fire'),
  },
  {
    key: 'labor',
    title: 'Охрана труда',
    description: 'Журналы инструктажей по охране труда',
    icon: getCategoryIcon('labor'),
  },
  {
    key: 'antiterror',
    title: 'Антитеррористическая защищенность',
    description: 'Журналы инструктажей по антитеррору',
    icon: getCategoryIcon('antiterror'),
  },
  {
    key: 'accounting',
    title: 'Журналы учета',
    description: 'Журналы учёта и регистрации',
    icon: getCategoryIcon('accounting'),
  },
]

/** Идентификатор журнала ПБ (не из BriefingType). Оставлен для обратной совместимости метрик. */
export type FireSafetyJournalId = 'fire_safety'

/**
 * По категориям: fire — 2 журнала (FIRE_JOURNALS), labor — 2, antiterror — 1.
 * getJournalVariantConfigs('fire') возвращает [] — fire рендерится через FIRE_JOURNALS отдельно.
 */
export const JOURNALS_BY_CATEGORY: Record<JournalCategoryKey, JournalVariantConfig[]> = {
  labor: getJournalVariantConfigs('labor'),
  fire: getJournalVariantConfigs('fire'),
  antiterror: getJournalVariantConfigs('antiterror'),
  accounting: [],
}

/** Единый источник счётчика журналов для бейджа "Журналов: X". */
export function getJournalCountByCategory(catKey: JournalCategoryKey): number {
  if (catKey === 'fire') return FIRE_JOURNALS.length
  if (catKey === 'accounting') return ACCOUNTING_JOURNALS.length
  return JOURNALS_BY_CATEGORY[catKey].length
}

export function isJournalCategoryKey(key: string): key is JournalCategoryKey {
  return key === 'fire' || key === 'labor' || key === 'antiterror' || key === 'accounting'
}
