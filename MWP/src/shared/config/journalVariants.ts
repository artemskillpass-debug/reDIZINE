/**
 * Варианты журналов: Вводный, Первичный, Повторный — для ПБ и АТЗ.
 * Для ОТ в org-admin два журнала: вводный и «на рабочем месте» (intro | workplace).
 */
export type JournalVariant = 'intro' | 'primary' | 'repeat'
/** Вариант журнала ОТ для org-admin: вводный или на рабочем месте. */
export type LaborOrgVariant = 'intro' | 'workplace'
/** АТЗ — единый журнал (без вариантов). */
export type AtzOrgVariant = 'main'
export type JournalDomain = 'fire' | 'labor' | 'antiterror'

const VARIANT_LABELS: Record<JournalVariant, string> = {
  intro: 'Вводный',
  primary: 'Первичный',
  repeat: 'Повторный',
}

const DOMAIN_SUFFIX: Record<JournalDomain, string> = {
  fire: 'ПБ',
  labor: 'ОТ',
  antiterror: 'АТЗ',
}

/** Заголовок журнала для UI. Для labor + workplace — «Журнал на рабочем месте (ОТ)». */
export function getJournalVariantTitle(domain: JournalDomain, variant: JournalVariant | LaborOrgVariant): string {
  if (domain === 'labor' && variant === 'workplace') {
    return 'Журнал на рабочем месте (ОТ)'
  }
  const suffix = DOMAIN_SUFFIX[domain] ?? domain
  const label = VARIANT_LABELS[variant as JournalVariant] ?? variant
  return `${label} журнал (${suffix})`
}

/** Идентификатор карточки для метрик и маршрутов: fire_intro, labor_primary, labor_workplace и т.д. */
export function getJournalSlotId(domain: JournalDomain, variant: JournalVariant | LaborOrgVariant): string {
  return `${domain}_${variant}`
}

const BASE_ORG = '/org/journals'
const BASE_EMPLOYEE = '/Employee/journal'

export function getOrgJournalPath(domain: JournalDomain, variant: JournalVariant | LaborOrgVariant): string {
  return `${BASE_ORG}/${domain}/${variant}`
}

export function getEmployeeJournalPath(domain: JournalDomain, variant: JournalVariant): string {
  return `${BASE_EMPLOYEE}/${domain}/${variant}`
}

export const JOURNAL_VARIANTS: JournalVariant[] = ['intro', 'primary', 'repeat']

/** Конфиг одной карточки журнала (для списка в категории). */
export type JournalVariantConfig = {
  domain: JournalDomain
  variant: JournalVariant | LaborOrgVariant | AtzOrgVariant
  title: string
  /** Подзаголовок под названием (например для единого ОТ). */
  description?: string
  orgPath: string
  employeePath: string
  slotId: string
}

function buildVariantConfig(domain: JournalDomain, variant: JournalVariant): JournalVariantConfig {
  return {
    domain,
    variant,
    title: getJournalVariantTitle(domain, variant),
    orgPath: getOrgJournalPath(domain, variant),
    employeePath: getEmployeeJournalPath(domain, variant),
    slotId: getJournalSlotId(domain, variant),
  }
}

/** Единый маршрут журнала ОТ (все виды инструктажей в одном журнале). */
export const ORG_LABOR_JOURNAL_PATH = '/org/journals/labor'
/** Журнал учёта несчастных случаев (ОТ). */
export const ORG_LABOR_INCIDENTS_PATH = '/org/journals/labor/incidents'
/** Единый маршрут журнала АТЗ (без варианта). */
export const ORG_ATZ_JOURNAL_PATH = '/org/journals/antiterror'
export const EMPLOYEE_ATZ_JOURNAL_PATH = '/Employee/journal/antiterror'

/** Ключ журнала в категории ПБ (инструктажи или учёт огнетушителей). */
export type FireJournalKey = 'fire_instructions' | 'fire_extinguishers'

/** Список журналов в категории «Пожарная безопасность» (UI, без привязки к БД). */
export const FIRE_JOURNALS: Array<{
  key: FireJournalKey
  title: string
  description: string
  /** Маршрут при «Открыть»; null — заглушка (кнопка не ведёт никуда). */
  orgPath: string | null
}> = [
  {
    key: 'fire_instructions',
    title: 'Журнал учета проведения инструктажей по пожарной безопасности',
    description: 'Вводный, первичный, повторный, внеплановый, целевой',
    orgPath: '/org/journals/fire',
  },
  {
    key: 'fire_extinguishers',
    title: 'Журнал учета огнетушителей',
    description: 'Учет наличия, состояния и проверки огнетушителей',
    orgPath: '/org/journals/fire/extinguishers',
  },
]

/** Все варианты для домена. ПБ — FIRE_JOURNALS, ОТ — один единый журнал, АТЗ — один журнал. */
export function getJournalVariantConfigs(domain: JournalDomain): JournalVariantConfig[] {
  if (domain === 'fire') return [] // ПБ показывается отдельно в OrgJournalsTab (FIRE_JOURNALS)
  if (domain === 'labor') {
    return [
      {
        domain: 'labor',
        variant: 'main',
        title: 'Журнал учета проведения инструктажей по охране труда',
        description: 'Вводный, первичный, повторный, внеплановый, целевой',
        orgPath: ORG_LABOR_JOURNAL_PATH,
        employeePath: getEmployeeJournalPath('labor', 'intro'),
        slotId: 'labor',
      },
      {
        domain: 'labor',
        variant: 'main',
        title: 'Журнал учета несчастных случаев',
        description: 'Заполняется вручную. Учет несчастных случаев на производстве',
        orgPath: ORG_LABOR_INCIDENTS_PATH,
        employeePath: getEmployeeJournalPath('labor', 'intro'),
        slotId: 'labor_incidents',
      },
    ] as JournalVariantConfig[]
  }
  if (domain === 'antiterror') {
    return [{
      domain: 'antiterror',
      variant: 'main',
      title: 'Журнал учета проведения учебных мероприятий по антитеррористической подготовке',
      orgPath: ORG_ATZ_JOURNAL_PATH,
      employeePath: EMPLOYEE_ATZ_JOURNAL_PATH,
      slotId: 'atz_main',
    }]
  }
  return JOURNAL_VARIANTS.map((v) => buildVariantConfig(domain, v))
}

export function isJournalVariant(v: string): v is JournalVariant {
  return v === 'intro' || v === 'primary' || v === 'repeat'
}

/** Для org-admin ОТ допустимы маршруты intro и workplace. */
export function isLaborOrgVariant(v: string): v is LaborOrgVariant {
  return v === 'intro' || v === 'workplace'
}

export function isJournalDomain(d: string): d is JournalDomain {
  return d === 'fire' || d === 'labor' || d === 'antiterror'
}

// ——— Журналы учёта (категория accounting) ———

export type AccountingJournalKey = 'accounting_video_surveillance' | 'accounting_aps'

/** Список журналов в категории «Журналы учёта» (UI). */
export const ACCOUNTING_JOURNALS: Array<{
  key: AccountingJournalKey
  title: string
  description: string
  orgPath: string
}> = [
  {
    key: 'accounting_video_surveillance',
    title: 'Журнал регистрации работ по техническому обслуживанию систем видеонаблюдения',
    description: 'Учёт ТО систем видеонаблюдения объекта',
    orgPath: '/org/journals/accounting/video-surveillance',
  },
  {
    key: 'accounting_aps',
    title: 'Журнал регистрации работ по техническому обслуживанию по АПС',
    description: 'Учёт ТО систем автоматической пожарной сигнализации',
    orgPath: '/org/journals/accounting/aps',
  },
]
