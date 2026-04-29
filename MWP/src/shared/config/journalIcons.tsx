/**
 * Уникальные иконки для списков журналов (org-admin).
 * Категории: ПБ, ОТ, АТЗ. Внутри категорий: вводный, на рабочем месте, единый журнал ПБ/АТЗ.
 */
import React from 'react'
import {
  Flame,
  HardHat,
  Shield,
  FireExtinguisher,
  ClipboardList,
  Factory,
  ShieldAlert,
  TriangleAlert,
  Camera,
  Bell,
} from 'lucide-react'
import type { JournalCategoryKey } from './journalCategories'

const ICON_SIZE = 24
const iconProps = { size: ICON_SIZE, className: 'shrink-0', 'aria-hidden': true }

/** Иконка категории журналов (уровень 1: ПБ, ОТ, АТЗ). */
export function getCategoryIcon(key: JournalCategoryKey): React.ReactNode {
  switch (key) {
    case 'fire':
      return <Flame {...iconProps} />
    case 'labor':
      return <HardHat {...iconProps} />
    case 'antiterror':
      return <Shield {...iconProps} />
    case 'accounting':
      return <ClipboardList {...iconProps} />
    default:
      return <Shield {...iconProps} />
  }
}

/**
 * Идентификатор карточки журнала. По ключу, а не по domain — чтобы в ПБ было несколько журналов.
 * labor — единый журнал ОТ; labor_incidents — журнал НС; fire_instructions, fire_extinguishers — ПБ.
 */
export type JournalIconKey =
  | 'fire_instructions'
  | 'fire_extinguishers'
  | 'labor'
  | 'labor_incidents'
  | 'labor_intro'
  | 'labor_workplace'
  | 'atz_main'
  | 'accounting_video_surveillance'
  | 'accounting_aps'

/** Иконка журнала (уровень 2: внутри категории). */
export function getJournalIconByKey(slotId: string): React.ReactNode {
  switch (slotId as JournalIconKey) {
    case 'fire_instructions':
      return <Flame {...iconProps} />
    case 'fire_extinguishers':
      return <FireExtinguisher {...iconProps} />
    case 'labor':
      return <ClipboardList {...iconProps} />
    case 'labor_incidents':
      return <TriangleAlert {...iconProps} />
    case 'labor_intro':
      return <ClipboardList {...iconProps} />
    case 'labor_workplace':
      return <Factory {...iconProps} />
    case 'atz_main':
      return <ShieldAlert {...iconProps} />
    case 'accounting_video_surveillance':
      return <Camera {...iconProps} />
    case 'accounting_aps':
      return <Bell {...iconProps} />
    default:
      return <ClipboardList {...iconProps} />
  }
}

/** Класс фона бейджа иконки (скруглённый, градиент/полупрозрачный — как в карточках). */
export function getJournalIconBgClassName(slotId: string): string {
  switch (slotId as JournalIconKey) {
    case 'fire_instructions':
    case 'fire_extinguishers':
      return 'bg-orange-100 dark:bg-orange-900/30'
    case 'labor':
    case 'labor_incidents':
    case 'labor_intro':
    case 'labor_workplace':
      return 'bg-primary/10 dark:bg-primary/20'
    case 'atz_main':
      return 'bg-blue-100 dark:bg-blue-900/30'
    case 'accounting_video_surveillance':
      return 'bg-emerald-100 dark:bg-emerald-900/30'
    case 'accounting_aps':
      return 'bg-red-100 dark:bg-red-900/30'
    default:
      return 'bg-gray-100 dark:bg-gray-900/30'
  }
}

/** Класс фона иконки категории. */
export function getCategoryIconBgClassName(key: JournalCategoryKey): string {
  switch (key) {
    case 'fire':
      return 'bg-orange-100 dark:bg-orange-900/30'
    case 'labor':
      return 'bg-primary/10 dark:bg-primary/20'
    case 'antiterror':
      return 'bg-blue-100 dark:bg-blue-900/30'
    case 'accounting':
      return 'bg-emerald-100 dark:bg-emerald-900/30'
    default:
      return 'bg-gray-100 dark:bg-gray-900/30'
  }
}
