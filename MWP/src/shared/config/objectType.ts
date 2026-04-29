/**
 * Типы объектов организации для чек-листа.
 * Влияют на перечень рекомендуемых журналов.
 */

export const OBJECT_TYPE_VALUES = [
  'education',
  'healthcare',
  'mass_people',
  'warehouse_trade',
  'production',
  'office',
] as const

export type ObjectType = (typeof OBJECT_TYPE_VALUES)[number]

export const OBJECT_TYPE_LABELS: Record<ObjectType, string> = {
  education: 'Образовательное учреждение',
  healthcare: 'Здравоохранение',
  mass_people: 'Объект с массовым пребыванием людей',
  warehouse_trade: 'Хранение / торговля',
  production: 'Производственный объект',
  office: 'Офис / прочие',
}

export type RecommendedJournal = {
  key: string
  title: string
}

/** Рекомендуемые журналы по типу объекта. */
export const JOURNALS_BY_OBJECT_TYPE: Record<ObjectType, RecommendedJournal[]> = {
  education: [
    { key: 'fire_safety', title: 'Журнал инструктажей по пожарной безопасности' },
    { key: 'labor_safety', title: 'Журнал инструктажей по охране труда' },
  ],
  healthcare: [
    { key: 'fire_safety', title: 'Журнал инструктажей по пожарной безопасности' },
    { key: 'labor_safety', title: 'Журнал инструктажей по охране труда' },
  ],
  mass_people: [
    { key: 'fire_safety', title: 'Журнал инструктажей по пожарной безопасности' },
    { key: 'labor_safety', title: 'Журнал инструктажей по охране труда' },
  ],
  warehouse_trade: [
    { key: 'fire_safety', title: 'Журнал инструктажей по пожарной безопасности' },
    { key: 'labor_safety', title: 'Журнал инструктажей по охране труда' },
  ],
  production: [
    { key: 'fire_safety', title: 'Журнал инструктажей по пожарной безопасности' },
    { key: 'labor_safety', title: 'Журнал инструктажей по охране труда' },
  ],
  office: [
    { key: 'fire_safety', title: 'Журнал инструктажей по пожарной безопасности' },
    { key: 'labor_safety', title: 'Журнал инструктажей по охране труда' },
  ],
}

export function isObjectType(value: string | null | undefined): value is ObjectType {
  return OBJECT_TYPE_VALUES.includes(value as ObjectType)
}
