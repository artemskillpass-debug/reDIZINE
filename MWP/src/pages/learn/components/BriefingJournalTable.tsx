/**
 * Общая таблица для журналов инструктажей (вводный, первичный, повторный).
 * Колонки задаются через props в зависимости от типа журнала.
 */
import React, { useState } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { JournalTableCellLongText } from '@/shared/components/JournalTableCellLongText'
import type { BriefingJournalEntry, BriefingType, TrainingKind, FireBriefingKind, LaborBriefingKind } from '@/shared/api/briefingJournal'

export type BriefingJournalTableColumn = {
  key: string
  label: string
  /** rowIndex — номер строки на текущей странице (0-based), для колонки № п/п */
  render: (entry: BriefingJournalEntry, rowIndex?: number) => React.ReactNode
  /** Если задано, ячейка показывается через clamp + «Подробнее» (модалка с полным текстом). */
  getLongText?: (entry: BriefingJournalEntry) => string | null | undefined
}

type Props = {
  title: string
  type: BriefingType
  columns: BriefingJournalTableColumn[]
  entries: BriefingJournalEntry[]
  loading: boolean
  error: string | null
  onBack: () => void
  pageSize?: number
  /** Не рендерить заголовок H1 (когда сверху уже есть приказной титульный блок) */
  hideTitle?: boolean
  /** Вариант шапки: simple | labor_ui | labor_order_form | fire_ui | fire_order | antiterror_ui | antiterror_order */
  headerVariant?: 'simple' | 'labor_ui' | 'labor_order_form' | 'fire_ui' | 'fire_order' | 'antiterror_ui' | 'antiterror_order'
}

/** Короткие заголовки для labor UI-режима (без горизонтального скролла) */
export const LABOR_UI_LABELS: Record<string, string> = {
  briefing_date: 'Дата',
  employee_fio: 'Инстр.(ФИО)',
  birth_year: 'Год',
  position: 'Должн.',
  briefing_kind: 'Вид',
  unplanned_reason: 'Причина',
  instructor: 'Инструктор',
  signatures: 'Подписи',
  delete: 'Действия',
}

/** Фиксированные ширины колонок для labor UI (сумма ~980px, без overflow-x на 1366+) */
export const LABOR_UI_COL_WIDTHS: Record<string, string> = {
  briefing_date: '80px',
  employee_fio: '140px',
  birth_year: '55px',
  position: '100px',
  briefing_kind: '75px',
  unplanned_reason: '130px',
  instructor: '130px',
  signatures: '145px',
  delete: '48px',
}

/** Заголовки для fire UI-режима (компактная шапка, как labor) */
export const FIRE_UI_LABELS: Record<string, string> = {
  row_num: '№',
  briefing_date: 'Дата',
  employee_fio: 'Инстр.(ФИО)',
  position: 'Должн.',
  briefing_kind: 'Вид',
  instructor: 'Инструктор',
  signatures: 'Подписи',
  delete: 'Действия',
}

/** Фиксированные ширины для fire UI */
export const FIRE_UI_COL_WIDTHS: Record<string, string> = {
  row_num: '42px',
  briefing_date: '88px',
  employee_fio: '150px',
  position: '110px',
  briefing_kind: '90px',
  instructor: '140px',
  signatures: '150px',
  delete: '48px',
}

/** Заголовки antiterror UI-режима (компактная шапка, как labor/fire) */
export const ANTITERROR_UI_LABELS: Record<string, string> = {
  row_num: '№',
  briefing_date: 'Дата',
  employee_fio_position: 'Инстр.(ФИО)',
  briefing_type_label: 'Вид',
  instructor_fio_position: 'Инструктор',
  signatures: 'Подписи',
  delete: 'Действия',
}

/** Фиксированные ширины для antiterror UI */
export const ANTITERROR_UI_COL_WIDTHS: Record<string, string> = {
  row_num: '42px',
  briefing_date: '88px',
  employee_fio_position: '160px',
  briefing_type_label: '70px',
  instructor_fio_position: '150px',
  signatures: '150px',
  delete: '48px',
}

/** Заголовки antiterror по приказу (antiteror.xls): Row 1 — заголовки, Row 2 — нумерация 1..7. */
export const ANTITERROR_ORDER_FORM_HEADERS = [
  { key: 'row_num', title: '№ п/п', num: '1' },
  { key: 'briefing_date', title: 'Дата проведения инструктажа', num: '2' },
  { key: 'employee_fio_position', title: 'Ф.И.О. (отчество при его наличии) и должность инструктируемого', num: '3' },
  { key: 'briefing_type_label', title: 'Вид инструктажа', num: '4' },
  { key: 'instructor_fio_position', title: 'Ф.И.О. (отчество при его наличии) и должность лица, проводившего инструктаж', num: '5' },
  { key: 'employee_signed', title: 'Подпись инструктируемого', num: '6' },
  { key: 'instructor_signed', title: 'Подпись лица, проводившего инструктаж', num: '7' },
] as const

/** Заголовки fire по приказу (pozharka.xls): Row 1 — заголовки, Row 2 — нумерация 1..9. */
export const FIRE_ORDER_FORM_HEADERS = [
  { key: 'row_num', title: '№ п/п', num: '1' },
  { key: 'briefing_date', title: 'Дата проведения инструктажа', num: '2' },
  { key: 'employee_fio', title: 'Фамилия, имя, отчество (при его наличии) инструктируемого', num: '3' },
  { key: 'position', title: 'Должность (профессия) инструктируемого', num: '4' },
  { key: 'briefing_kind', title: 'Вид инструктажа', num: '5' },
  { key: 'instructor_fio', title: 'Фамилия, имя, отчество (при его наличии) инструктирующего', num: '6' },
  { key: 'instructor_position', title: 'Должность инструктирующего', num: '7' },
  { key: 'employee_signed', title: 'Подпись инструктируемого', num: '8' },
  { key: 'instructor_signed', title: 'Подпись инструктирующего', num: '9' },
] as const

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function SignedStatus({ signedAt }: { signedAt: string | null }) {
  if (signedAt) {
    return (
      <Badge variant="success" size="sm">
        Подписано {formatDateTime(signedAt)}
      </Badge>
    )
  }
  return (
    <Badge variant="neutral" size="sm">
      Нет
    </Badge>
  )
}

/** Read-only отображение подписи инструктора (для employee). */
export function InstructorSignatureReadOnly({ entry }: { entry: BriefingJournalEntry }) {
  if (entry.instructor_signed_at) {
    return (
      <Badge variant="success" size="sm">
        Подписано {formatDateTime(entry.instructor_signed_at)}
      </Badge>
    )
  }
  return (
    <span className="text-sm text-gray-500 dark:text-gray-400">Ожидает подписи</span>
  )
}

export function getIntroColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'briefing_date', label: 'Дата', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'birth_year', label: 'Год рождения', render: (e) => e.birth_year ?? '—' },
    { key: 'position', label: 'Профессия/Должность', render: (e) => e.position ?? '—' },
    { key: 'department', label: 'Место работы/Подразделение', render: (e) => e.department ?? '—' },
    { key: 'employee_signed', label: 'Подпись инструктируемого', render: (e) => <SignedStatus signedAt={e.employee_signed_at} /> },
    {
      key: 'instructor_signed',
      label: 'Инструктаж провел — подпись',
      render: (e) => <InstructorSignatureReadOnly entry={e} />,
    },
    {
      key: 'instructor',
      label: 'Инструктаж провел — ФИО',
      render: (e) => {
        const fio = e.instructor_fio?.trim() || '—'
        const pos = e.instructor_position?.trim()
        return (
          <span className="flex flex-col">
            <span>{fio}</span>
            {pos ? <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{pos}</span> : null}
          </span>
        )
      },
    },
  ]
}

/** Колонки «Журнала регистрации вводного инструктажа» ОТ по приказной форме (порядок как в ТЗ). */
export function getLaborIntroFormColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'briefing_date', label: 'Дата', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'birth_year', label: 'Год рождения', render: (e) => e.birth_year ?? '—' },
    { key: 'position', label: 'Профессия, должность инструктируемого', render: (e) => e.position ?? '—' },
    { key: 'department', label: 'Место работы', render: (e) => e.department ?? '—' },
    { key: 'employee_signed', label: 'Подпись инструктируемого', render: (e) => <SignedStatus signedAt={e.employee_signed_at} /> },
    {
      key: 'instructor_signed',
      label: 'Инструктаж провел — подпись',
      render: (e) => <InstructorSignatureReadOnly entry={e} />,
    },
    {
      key: 'instructor',
      label: 'Инструктаж провел — ФИО',
      render: (e) => (e.instructor_fio?.trim() || '—'),
    },
  ]
}

const LABOR_BRIEFING_KIND_LABELS: Record<LaborBriefingKind, string> = {
  primary: 'Первичный на рабочем месте',
  repeat: 'Повторный',
  unplanned: 'Внеплановый',
  targeted: 'Целевой',
}

export function getLaborBriefingKindLabel(entry: BriefingJournalEntry): string {
  const t = entry.briefing_type
  if (t === 'intro') return 'Вводный'
  if (t === 'unplanned' || t === 'targeted') return LABOR_BRIEFING_KIND_LABELS[t]
  if (t === 'primary') return LABOR_BRIEFING_KIND_LABELS.primary
  if (t === 'repeat') return LABOR_BRIEFING_KIND_LABELS.repeat
  return '—'
}

/** Колонки «Журнал регистрации инструктажа по безопасности и охране труда на рабочем месте» ОТ. */
export function getLaborWorkplaceFormColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'briefing_date', label: 'Дата', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'birth_year', label: 'Год рождения', render: (e) => e.birth_year ?? '—' },
    { key: 'position', label: 'Профессия, должность инструктируемого', render: (e) => e.position ?? '—' },
    { key: 'briefing_kind', label: 'Вид инструктажа', render: (e) => getLaborBriefingKindLabel(e) },
    {
      key: 'unplanned_reason',
      label: 'Причина проведения внепланового инструктажа',
      render: (e) => (e.unplanned_reason?.trim() || '—'),
      getLongText: (e) => e.unplanned_reason?.trim() || null,
    },
    {
      key: 'instructor',
      label: 'Фамилия, инициалы, должность инструктирующего',
      render: (e) => {
        const fio = e.instructor_fio?.trim() || '—'
        const pos = e.instructor_position?.trim()
        return pos ? `${fio}, ${pos}` : fio
      },
      getLongText: (e) => {
        const fio = e.instructor_fio?.trim()
        const pos = e.instructor_position?.trim()
        return fio && pos ? `${fio}, ${pos}` : fio || null
      },
    },
    {
      key: 'instructor_signed',
      label: 'Подпись инструктирующего',
      render: (e) => <InstructorSignatureReadOnly entry={e} />,
    },
    {
      key: 'employee_signed',
      label: 'Подпись инструктируемого',
      render: (e) => <SignedStatus signedAt={e.employee_signed_at} />,
    },
  ]
}

const TRAINING_KIND_LABELS: Record<TrainingKind, string> = {
  primary: 'Первичный на рабочем месте',
  repeat: 'Повторный',
  unscheduled: 'Внеплановый',
}

/** Вид инструктажа по ПБ (приказная форма): вводный, первичный на рабочем месте, повторный, внеплановый, целевой */
export const FIRE_BRIEFING_KIND_LABELS: Record<FireBriefingKind, string> = {
  intro: 'Вводный',
  primary: 'Первичный на рабочем месте',
  repeat: 'Повторный',
  unplanned: 'Внеплановый',
  targeted: 'Целевой',
}

export function getFireBriefingKindLabel(entry: BriefingJournalEntry): string {
  const kind = (entry.briefing_type === 'unplanned' || entry.briefing_type === 'targeted')
    ? entry.briefing_type
    : (entry.briefing_type === 'intro' ? 'intro' : entry.briefing_type === 'primary' ? 'primary' : 'repeat')
  return FIRE_BRIEFING_KIND_LABELS[kind as FireBriefingKind] ?? entry.briefing_type
}

export function getTrainingKindLabel(entry: BriefingJournalEntry): string {
  if (entry.training_kind) return TRAINING_KIND_LABELS[entry.training_kind]
  if (entry.briefing_type === 'primary') return TRAINING_KIND_LABELS.primary
  if (entry.briefing_type === 'repeat') return TRAINING_KIND_LABELS.repeat
  return '—'
}

export function getPrimaryColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'briefing_date', label: 'Дата', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'birth_year', label: 'Год рождения', render: (e) => e.birth_year ?? '—' },
    { key: 'position', label: 'Профессия/Должность', render: (e) => e.position ?? '—' },
    { key: 'briefing_type_label', label: 'Вид инструктажа', render: () => 'Первичный' },
    {
      key: 'instructor',
      label: 'Инструктирующий',
      render: (e) => {
        const fio = e.instructor_fio?.trim() || '—'
        const pos = e.instructor_position?.trim()
        return (
          <span className="flex flex-col">
            <span>{fio}</span>
            {pos ? <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{pos}</span> : null}
          </span>
        )
      },
    },
    {
      key: 'instructor_signed',
      label: 'Подпись инструктора',
      render: (e) => <InstructorSignatureReadOnly entry={e} />,
    },
    {
      key: 'signatures',
      label: 'Подписи',
      render: (e) => (
        <span className="flex flex-wrap gap-1">
          <SignedStatus signedAt={e.instructor_signed_at} /> / <SignedStatus signedAt={e.employee_signed_at} />
        </span>
      ),
    },
  ]
}

/** Колонки объединённого журнала «на рабочем месте» (первичный, повторный, внеплановый). */
export function getWorkplaceColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'briefing_date', label: 'Дата', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'birth_year', label: 'Год рождения', render: (e) => e.birth_year ?? '—' },
    { key: 'position', label: 'Профессия/Должность', render: (e) => e.position ?? '—' },
    { key: 'training_kind', label: 'Вид инструктажа', render: (e) => getTrainingKindLabel(e) },
    {
      key: 'instructor',
      label: 'Инструктирующий',
      render: (e) => {
        const fio = e.instructor_fio?.trim() || '—'
        const pos = e.instructor_position?.trim()
        return (
          <span className="flex flex-col">
            <span>{fio}</span>
            {pos ? <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{pos}</span> : null}
          </span>
        )
      },
    },
    {
      key: 'instructor_signed',
      label: 'Подпись инструктора',
      render: (e) => <InstructorSignatureReadOnly entry={e} />,
    },
    {
      key: 'signatures',
      label: 'Подписи',
      render: (e) => (
        <span className="flex flex-wrap gap-1">
          <SignedStatus signedAt={e.instructor_signed_at} /> / <SignedStatus signedAt={e.employee_signed_at} />
        </span>
      ),
    },
    {
      key: 'next_due_at',
      label: 'Следующая дата',
      render: (e) => {
        let nextDue = e.next_due_at
        if (!nextDue && e.briefing_date) {
          const d = new Date(e.briefing_date)
          d.setMonth(d.getMonth() + 6)
          nextDue = d.toISOString().slice(0, 10)
        }
        const today = new Date().toISOString().slice(0, 10)
        const isOverdue = nextDue && nextDue < today
        return (
          <span className={isOverdue ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
            {formatDate(nextDue)}
            {isOverdue && ' (Просрочен)'}
          </span>
        )
      },
    },
  ]
}

/**
 * Колонки журнала АТЗ по форме: «Журнал учета учебных мероприятий по антитеррористической подготовке».
 * Раздел 1. Инструктажи. Колонка «Вид инструктажа» — пустая строка (без подстановки "—").
 */
export function getAtzJournalFormColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'row_num', label: '№ п/п', render: (_e, rowIndex) => (rowIndex != null ? String(rowIndex + 1) : '') },
    { key: 'briefing_date', label: 'Дата проведения инструктажа', render: (e) => formatDate(e.briefing_date) },
    {
      key: 'employee_fio_position',
      label: 'Ф.И.О. и должность инструктируемого',
      render: (e) => {
        const fio = e.employee_fio?.trim() || '—'
        const pos = e.position?.trim()
        return pos ? `${fio}, ${pos}` : fio
      },
      getLongText: (e) => {
        const fio = e.employee_fio?.trim()
        const pos = e.position?.trim()
        return fio && pos ? `${fio}, ${pos}` : fio || null
      },
    },
    { key: 'briefing_type_label', label: 'Вид инструктажа', render: () => '' },
    {
      key: 'instructor_fio_position',
      label: 'Ф.И.О. и должность лица, проводившего инструктаж',
      render: (e) => {
        const fio = e.instructor_fio?.trim() || '—'
        const pos = e.instructor_position?.trim()
        return pos ? `${fio}, ${pos}` : fio
      },
      getLongText: (e) => {
        const fio = e.instructor_fio?.trim()
        const pos = e.instructor_position?.trim()
        return fio && pos ? `${fio}, ${pos}` : fio || null
      },
    },
    { key: 'employee_signed', label: 'Подпись инструктируемого', render: (e) => <SignedStatus signedAt={e.employee_signed_at} /> },
    { key: 'instructor_signed', label: 'Подпись лица, проводившего инструктаж', render: (e) => <InstructorSignatureReadOnly entry={e} /> },
  ]
}

/** Колонки единого журнала ПБ по приказной форме (порядок 1–9). */
export function getFireSafetyFormColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'row_num', label: '№ п/п', render: (_e, rowIndex) => (rowIndex != null ? String(rowIndex + 1) : '—') },
    { key: 'briefing_date', label: 'Дата проведения инструктажа', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'position', label: 'Должность инструктируемого', render: (e) => e.position ?? '—' },
    { key: 'briefing_kind', label: 'Вид инструктажа', render: (e) => getFireBriefingKindLabel(e) },
    { key: 'instructor_fio', label: 'ФИО инструктирующего', render: (e) => e.instructor_fio?.trim() || '—' },
    { key: 'instructor_position', label: 'Должность инструктирующего', render: (e) => (e.instructor_position?.trim() ?? '—') },
    { key: 'employee_signed', label: 'Подпись инструктируемого', render: (e) => <SignedStatus signedAt={e.employee_signed_at} /> },
    { key: 'instructor_signed', label: 'Подпись инструктирующего', render: (e) => <InstructorSignatureReadOnly entry={e} /> },
  ]
}

/**
 * Заголовки для шапки журнала ОТ (1-в-1 как в Excel).
 * Row 1: 7 колонок rowSpan=2, «подпись» colspan=2. Row 2: Инструктирующего | Инструктируемого. Row 3: 1..9.
 */
export const LABOR_ORDER_FORM_HEADERS = [
  { key: 'briefing_date', title: 'Дата', num: '1' },
  { key: 'employee_fio', title: 'Фамилия, имя, отчество (при его наличии) инструктируемого', num: '2' },
  { key: 'birth_year', title: 'Год рождения', num: '3' },
  { key: 'position', title: 'Профессия, должность инструктируемого', num: '4' },
  { key: 'briefing_kind', title: 'Вид инструктажа (первичный на рабочем месте, повторный, внеплановый)', num: '5' },
  { key: 'unplanned_reason', title: 'Причина проведения внепланового инструктажа', num: '6' },
  { key: 'instructor', title: 'Фамилия, инициалы, должность инструктирующего', num: '7' },
  { key: 'instructor_signed', subTitle: 'Инструктирующего', num: '8' },
  { key: 'employee_signed', subTitle: 'Инструктируемого', num: '9' },
] as const

/** Колонки единого журнала ОТ (порядок 1–9 как в Excel: 8=инструктор, 9=инструктируемый). */
export function getLaborUnifiedFormColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'briefing_date', label: 'Дата', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'birth_year', label: 'Год рождения', render: (e) => (e.birth_year != null ? String(e.birth_year) : '—') },
    { key: 'position', label: 'Профессия, должность', render: (e) => e.position ?? '—' },
    { key: 'briefing_kind', label: 'Вид инструктажа', render: (e) => getLaborBriefingKindLabel(e) },
    {
      key: 'unplanned_reason',
      label: 'Причина внепланового',
      render: (e) => (e.unplanned_reason?.trim() || '—'),
      getLongText: (e) => e.unplanned_reason?.trim() || null,
    },
    {
      key: 'instructor',
      label: 'Инструктирующий',
      render: (e) => {
        const fio = e.instructor_fio?.trim() || '—'
        const pos = e.instructor_position?.trim()
        return pos ? `${fio}, ${pos}` : fio
      },
      getLongText: (e) => {
        const fio = e.instructor_fio?.trim()
        const pos = e.instructor_position?.trim()
        return fio && pos ? `${fio}, ${pos}` : fio || null
      },
    },
    { key: 'instructor_signed', label: 'Подпись инструктирующего', render: (e) => <InstructorSignatureReadOnly entry={e} /> },
    { key: 'employee_signed', label: 'Подпись инструктируемого', render: (e) => <SignedStatus signedAt={e.employee_signed_at} /> },
  ]
}

export function getRepeatColumns(): BriefingJournalTableColumn[] {
  return [
    { key: 'briefing_date', label: 'Дата', render: (e) => formatDate(e.briefing_date) },
    { key: 'employee_fio', label: 'ФИО инструктируемого', render: (e) => e.employee_fio },
    { key: 'birth_year', label: 'Год рождения', render: (e) => e.birth_year ?? '—' },
    { key: 'position', label: 'Профессия/Должность', render: (e) => e.position ?? '—' },
    { key: 'briefing_type_label', label: 'Вид инструктажа', render: () => 'Повторный' },
    {
      key: 'instructor',
      label: 'Инструктирующий',
      render: (e) => {
        const fio = e.instructor_fio?.trim() || '—'
        const pos = e.instructor_position?.trim()
        return (
          <span className="flex flex-col">
            <span>{fio}</span>
            {pos ? <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{pos}</span> : null}
          </span>
        )
      },
    },
    {
      key: 'instructor_signed',
      label: 'Подпись инструктора',
      render: (e) => <InstructorSignatureReadOnly entry={e} />,
    },
    {
      key: 'signatures',
      label: 'Подписи',
      render: (e) => (
        <span className="flex flex-wrap gap-1">
          <SignedStatus signedAt={e.instructor_signed_at} /> / <SignedStatus signedAt={e.employee_signed_at} />
        </span>
      ),
    },
    {
      key: 'next_due_at',
      label: 'Следующая дата',
      render: (e) => {
        let nextDue = e.next_due_at
        if (!nextDue && e.briefing_date) {
          const d = new Date(e.briefing_date)
          d.setMonth(d.getMonth() + 6)
          nextDue = d.toISOString().slice(0, 10)
        }
        const today = new Date().toISOString().slice(0, 10)
        const isOverdue = nextDue && nextDue < today
        return (
          <span className={isOverdue ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
            {formatDate(nextDue)}
            {isOverdue && ' (Просрочен)'}
          </span>
        )
      },
    },
  ]
}

const PAGE_SIZE = 20

export function BriefingJournalTable({
  title,
  type,
  columns,
  entries,
  loading,
  error,
  onBack,
  pageSize = PAGE_SIZE,
  hideTitle = false,
  headerVariant = 'simple',
}: Props) {
  const [page, setPage] = useState(0)
  const totalPages = Math.max(1, Math.ceil(entries.length / pageSize))
  const slice = entries.slice(page * pageSize, page * pageSize + pageSize)

  return (
    <div>
      <div className={`flex flex-col sm:flex-row sm:items-center gap-4 mb-6 ${hideTitle ? 'sm:justify-end' : 'sm:justify-between'}`}>
        {!hideTitle && <h1 className="h2 mb-0">{title}</h1>}
        <Button variant="ghost" size="sm" onClick={onBack}>
          ← Назад к выбору
        </Button>
      </div>

      {error && (
        <Card padding="md" className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </Card>
      )}

      <Card padding="md">
        {loading ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">Загрузка...</div>
        ) : entries.length === 0 ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
            <p>В журнале пока нет записей</p>
            <p className="text-sm mt-2">Записи добавляет ответственный или администратор</p>
          </div>
        ) : (
          <>
            <div className={`journal-table-wrapper ${
              headerVariant === 'labor_ui' || headerVariant === 'fire_ui' || headerVariant === 'antiterror_ui'
                ? 'journal-table-wrapper-ui'
                : 'overflow-x-auto'
            }`}>
              <table
                className={`journal-table w-full border-collapse ${
                  headerVariant === 'labor_order_form' || headerVariant === 'fire_order' || headerVariant === 'antiterror_order'
                    ? 'journal-table-order-form'
                    : ''
                } ${
                  headerVariant === 'labor_ui' || headerVariant === 'fire_ui' || headerVariant === 'antiterror_ui'
                    ? 'journal-table-ui'
                    : ''
                }`}
                style={
                  headerVariant === 'labor_ui' || headerVariant === 'fire_ui' || headerVariant === 'antiterror_ui'
                    ? undefined
                    : { minWidth: `${Math.max(800, columns.length * 100)}px` }
                }
              >
                <colgroup>
                  {columns.map((col) => {
                    const w =
                      headerVariant === 'labor_ui'
                        ? LABOR_UI_COL_WIDTHS[col.key]
                        : headerVariant === 'fire_ui'
                          ? FIRE_UI_COL_WIDTHS[col.key]
                          : headerVariant === 'antiterror_ui'
                            ? ANTITERROR_UI_COL_WIDTHS[col.key]
                            : col.key === 'delete'
                              ? '60px'
                              : undefined
                    return <col key={col.key} style={w ? { width: w } : undefined} />
                  })}
                </colgroup>
                <thead>
                  {headerVariant === 'antiterror_ui' ? (
                    <tr>
                      {columns.map((col) => (
                        <th key={col.key} className="journal-table-th journal-table-th-ui">
                          {ANTITERROR_UI_LABELS[col.key] ?? col.label}
                        </th>
                      ))}
                    </tr>
                  ) : headerVariant === 'antiterror_order' ? (
                    <>
                      <tr>
                        {ANTITERROR_ORDER_FORM_HEADERS.map((h) => (
                          <th key={h.key} className="journal-table-th journal-table-th-order">
                            {h.title}
                          </th>
                        ))}
                      </tr>
                      <tr>
                        {ANTITERROR_ORDER_FORM_HEADERS.map((h) => (
                          <th key={h.key} className="journal-table-th journal-table-th-order journal-table-th-num">
                            {h.num}
                          </th>
                        ))}
                      </tr>
                    </>
                  ) : headerVariant === 'fire_ui' ? (
                    <tr>
                      {columns.map((col) => (
                        <th key={col.key} className="journal-table-th journal-table-th-ui">
                          {FIRE_UI_LABELS[col.key] ?? col.label}
                        </th>
                      ))}
                    </tr>
                  ) : headerVariant === 'fire_order' ? (
                    <>
                      <tr>
                        {FIRE_ORDER_FORM_HEADERS.map((h) => (
                          <th key={h.key} className="journal-table-th journal-table-th-order">
                            {h.title}
                          </th>
                        ))}
                        {columns.some((c) => c.key === 'delete') && (
                          <th rowSpan={2} className="journal-table-th journal-table-th-actions" />
                        )}
                      </tr>
                      <tr>
                        {FIRE_ORDER_FORM_HEADERS.map((h) => (
                          <th key={h.key} className="journal-table-th journal-table-th-order journal-table-th-num">
                            {h.num}
                          </th>
                        ))}
                      </tr>
                    </>
                  ) : headerVariant === 'labor_ui' ? (
                    <tr>
                      {columns.map((col) => (
                        <th key={col.key} className="journal-table-th journal-table-th-ui">
                          {LABOR_UI_LABELS[col.key] ?? col.label}
                        </th>
                      ))}
                    </tr>
                  ) : headerVariant === 'labor_order_form' ? (
                    <>
                      <tr>
                        {LABOR_ORDER_FORM_HEADERS.slice(0, 7).map((h) => (
                          <th key={h.key} rowSpan={2} className="journal-table-th journal-table-th-order">
                            {h.title}
                          </th>
                        ))}
                        <th colSpan={2} className="journal-table-th journal-table-th-order journal-table-th-signature">
                          подпись
                        </th>
                        {columns.some((c) => c.key === 'delete') && (
                          <th rowSpan={3} className="journal-table-th journal-table-th-actions" />
                        )}
                      </tr>
                      <tr>
                        {LABOR_ORDER_FORM_HEADERS.slice(7, 9).map((h) => (
                          <th key={h.key} className="journal-table-th journal-table-th-order">
                            {h.subTitle}
                          </th>
                        ))}
                      </tr>
                      <tr>
                        {LABOR_ORDER_FORM_HEADERS.map((h) => (
                          <th key={h.key} className="journal-table-th journal-table-th-order journal-table-th-num">
                            {h.num}
                          </th>
                        ))}
                      </tr>
                    </>
                  ) : (
                    <tr>
                      {columns.map((col) => (
                        <th key={col.key} className="journal-table-th">
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  )}
                </thead>
                <tbody>
                  {slice.map((entry, rowIndex) => (
                    <tr
                      key={entry.id}
                      className={`hover:bg-gray-50/50 dark:hover:bg-white/[0.02] ${
                        headerVariant === 'labor_ui' || headerVariant === 'fire_ui' || headerVariant === 'antiterror_ui'
                          ? 'journal-table-tr-ui'
                          : ''
                      }`}
                    >
                      {columns.map((col) => {
                        const isCompactText =
                          (headerVariant === 'labor_ui' && ['employee_fio', 'unplanned_reason', 'instructor'].includes(col.key)) ||
                          (headerVariant === 'fire_ui' && ['employee_fio', 'instructor'].includes(col.key)) ||
                          (headerVariant === 'antiterror_ui' && ['employee_fio_position', 'instructor_fio_position'].includes(col.key))
                        let cellContent: React.ReactNode
                        if (isCompactText && col.getLongText) {
                          const txt = col.getLongText(entry) ?? ''
                          cellContent = (
                            <div className="journal-table-cell-clamp-2" title={txt || undefined}>
                              {txt || '—'}
                            </div>
                          )
                        } else if (isCompactText && col.key === 'employee_fio') {
                          const txt = entry.employee_fio
                          cellContent = (
                            <div className="journal-table-cell-clamp-2" title={txt || undefined}>
                              {txt || '—'}
                            </div>
                          )
                        } else if (col.getLongText) {
                          cellContent = <JournalTableCellLongText text={col.getLongText(entry)} title={col.label} />
                        } else {
                          cellContent = col.render(entry, rowIndex)
                        }
                        return (
                          <td
                            key={col.key}
                            className={`journal-table-td border border-gray-200 dark:border-white/10 text-[14px] text-gray-900 dark:text-white/90 ${
                              headerVariant === 'labor_ui' || headerVariant === 'fire_ui' || headerVariant === 'antiterror_ui'
                                ? 'journal-table-td-ui'
                                : 'py-2 px-2.5'
                            } ${col.key === 'delete' ? 'journal-table-td-actions' : ''}`}
                          >
                            {cellContent}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  Записи {page * pageSize + 1}–{Math.min((page + 1) * pageSize, entries.length)} из {entries.length}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0}
                  >
                    Назад
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                  >
                    Вперёд
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>


    </div>
  )
}
