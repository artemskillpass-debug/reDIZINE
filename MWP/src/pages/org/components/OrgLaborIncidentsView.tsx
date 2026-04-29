/**
 * Журнал учёта несчастных случаев (ОТ). Одна таблица на 12 колонок (sl1+sl2).
 * Стиль как у labor/fire. Горизонтальный скролл разрешён.
 */
import React, { useMemo, useRef } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { JournalTitleBlock, getJournalTitlePrintHTML } from '@/shared/components/JournalTitleBlock'
import { JournalHelpVideoCard } from '@/pages/org/components/JournalHelpVideoCard'
import { JournalTableCellLongText } from '@/shared/components/JournalTableCellLongText'
import { useLaborIncidentJournalEntries } from '@/hooks/useLaborIncidentJournalEntries'
import type { LaborIncidentJournalEntry, LaborIncidentJournalInsert } from '@/shared/api/laborIncidentJournal'

/** Заголовки по приказу (sl1.xls + sl2.xls) — точные формулировки из Excel */
const ORDER_HEADERS = [
  { key: 'row_num', title: '№ п/п', num: '1' },
  { key: 'incident_date', title: 'Дата несчастного случая', num: '2' },
  { key: 'victim_full_name', title: 'Фамилия, имя, отчество (при его наличии) пострадавшего', num: '3' },
  { key: 'birth_year', title: 'Год рождения', num: '4' },
  { key: 'work_experience', title: 'Стаж работы', num: '5' },
  { key: 'profession_position', title: 'Профессия, должность', num: '6' },
  { key: 'incident_place', title: 'Место происшествия несчастного случая', num: '7' },
  { key: 'circumstances', title: 'Краткое описание обстоятельств несчастного случая', num: '8' },
  { key: 'injury_severity', title: 'Степень тяжести травмы', num: '9' },
  { key: 'act_date_and_number', title: 'Дата составления и порядковый номер акта о несчастном случае на производстве', num: '10' },
  { key: 'guilt_degree', title: 'Степень вины', num: '11' },
  { key: 'official_signature', title: 'Подпись должностного лица', num: '12' },
] as const

/** Короткие заголовки для UI-режима */
const UI_LABELS = [
  '№',
  'Дата',
  'ФИО пострадавшего',
  'Год рожд.',
  'Стаж',
  'Проф., должн.',
  'Место происш.',
  'Описание обстоятельств',
  'Степень травмы',
  'Дата и № акта',
  'Степень вины',
  'Подпись',
] as const

/** min-width колонок (px), сумма ~1620 + 80 actions = 1700 */
const COL_MIN_WIDTHS = [42, 88, 130, 55, 75, 120, 140, 200, 100, 160, 90, 100] as const
const ACTIONS_WIDTH = 80
const TABLE_MIN_WIDTH = COL_MIN_WIDTHS.reduce((a, b) => a + b, 0) + ACTIONS_WIDTH

function formatDate(s: string | null): string {
  if (!s) return '—'
  return new Date(s).toLocaleDateString('ru-RU')
}

/** Текущая дата в формате YYYY-MM-DD для input type="date" */
function getTodayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const EMPTY_ENTRY: Omit<LaborIncidentJournalInsert, 'org_id'> = {
  incident_date: null,
  victim_full_name: null,
  birth_year: null,
  work_experience: null,
  profession_position: null,
  incident_place: null,
  circumstances: null,
  injury_severity: null,
  act_date_and_number: null,
  guilt_degree: null,
  official_signature: null,
  row_no: null,
  status: 'draft',
}

type Props = {
  organizationId: string | null
  organizationName: string | null
  onBack: () => void
}

export function OrgLaborIncidentsView({ organizationId, organizationName, onBack }: Props) {
  const printRef = useRef<HTMLDivElement>(null)

  const [dateFrom, setDateFrom] = React.useState('')
  const [dateTo, setDateTo] = React.useState('')
  const [searchFio, setSearchFio] = React.useState('')
  const [orgName, setOrgName] = React.useState(organizationName?.trim() ?? '')
  const [modalMode, setModalMode] = React.useState<null | 'add' | LaborIncidentJournalEntry>(null)
  const [form, setForm] = React.useState<Omit<LaborIncidentJournalInsert, 'org_id'>>(EMPTY_ENTRY)
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState<string | null>(null)
  const [deleteEntry, setDeleteEntry] = React.useState<LaborIncidentJournalEntry | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (organizationName?.trim() && !orgName) setOrgName(organizationName.trim())
  }, [organizationName])

  const filters = useMemo(
    () => ({
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      searchFio: searchFio || undefined,
    }),
    [dateFrom, dateTo, searchFio]
  )

  const { entries, loading, error, reload, create, update, remove } = useLaborIncidentJournalEntries(
    organizationId,
    filters
  )

  const openAdd = () => {
    setModalMode('add')
    setForm({ ...EMPTY_ENTRY, incident_date: getTodayISO() })
    setSaveError(null)
  }

  const openEdit = (entry: LaborIncidentJournalEntry) => {
    setModalMode(entry)
    setForm({
      incident_date: entry.incident_date ?? null,
      victim_full_name: entry.victim_full_name ?? null,
      birth_year: entry.birth_year ?? null,
      work_experience: entry.work_experience ?? null,
      profession_position: entry.profession_position ?? null,
      incident_place: entry.incident_place ?? null,
      circumstances: entry.circumstances ?? null,
      injury_severity: entry.injury_severity ?? null,
      act_date_and_number: entry.act_date_and_number ?? null,
      guilt_degree: entry.guilt_degree ?? null,
      official_signature: entry.official_signature ?? null,
      row_no: entry.row_no ?? null,
      status: entry.status ?? 'draft',
    })
    setSaveError(null)
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      if (modalMode && modalMode !== 'add') {
        const { error: err } = await update(modalMode.id, form)
        if (err) throw new Error(err)
      } else {
        const payload = { ...form }
        if (!payload.incident_date?.trim()) payload.incident_date = getTodayISO()
        const { data, error: err } = await create(payload)
        if (err) throw new Error(err)
        if (!data) throw new Error('Не удалось создать запись')
      }
      setModalMode(null)
      setForm(EMPTY_ENTRY)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteEntry) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const { error: err } = await remove(deleteEntry.id)
      if (err) throw new Error(err)
      setDeleteEntry(null)
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Ошибка удаления')
    } finally {
      setDeleting(false)
    }
  }

  const handlePrint = () => {
    const titleHTML = getJournalTitlePrintHTML('labor_incidents', { organizationName: orgName })
    const tableHTML = printRef.current?.innerHTML ?? ''
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Журнал учета несчастных случаев</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 16px; color: #000; background: #fff; font-size: 12px; }
            .journal-title-print { margin-bottom: 16px; }
            .incidents-continuation { text-align: center; margin: 12px 0; font-size: 12px; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 16px; }
            th, td { border: 1px solid #333; padding: 4px 6px; text-align: left; }
            th { background: #f0f0f0; font-weight: bold; }
          </style>
        </head>
        <body>${titleHTML}${tableHTML}</body>
      </html>
    `)
    win.document.close()
    win.focus()
    setTimeout(() => {
      win.print()
      win.close()
    }, 300)
  }

  if (!organizationId) {
    return (
      <div className="py-8 text-center text-gray-500 dark:text-gray-400">
        Организация не выбрана
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div className="flex-1 min-w-0">
          <JournalTitleBlock
            variant="labor_incidents"
            organizationName={orgName}
            onOrganizationNameChange={setOrgName}
          />
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" onClick={handlePrint} disabled={entries.length === 0}>
            Скачать / Печать
          </Button>
          <Button variant="ghost" size="sm" onClick={onBack}>
            ← Назад к списку журналов
          </Button>
        </div>
      </div>

      <JournalHelpVideoCard domain="labor" />

      <Card padding="md" className="print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Input type="date" label="Период с" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <Input type="date" label="Период по" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          <Input type="text" label="Поиск по ФИО пострадавшего" placeholder="ФИО" value={searchFio} onChange={(e) => setSearchFio(e.target.value)} />
          <div className="flex items-end gap-2">
            <Button variant="outline" size="sm" onClick={() => reload()}>
              Обновить
            </Button>
            <Button variant="primary" size="sm" onClick={openAdd}>
              Добавить запись
            </Button>
          </div>
        </div>
      </Card>

      {/* Блок для печати: одна таблица 12 колонок (sl1+sl2 объединены) */}
      <div ref={printRef} className="hidden print:block">
        <table className="journal-table journal-table-order-form w-full border-collapse text-sm">
          <thead>
            <tr>
              {ORDER_HEADERS.map((h) => (
                <th key={h.key} className="border border-gray-800 p-1 text-left align-top journal-table-th journal-table-th-order">
                  {h.title}
                </th>
              ))}
            </tr>
            <tr>
              {ORDER_HEADERS.map((h) => (
                <th key={`${h.key}-num`} className="border border-gray-800 p-1 text-center journal-table-th journal-table-th-order journal-table-th-num">
                  {h.num}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, idx) => (
              <tr key={entry.id}>
                <td className="border border-gray-800 p-1">{idx + 1}</td>
                <td className="border border-gray-800 p-1">{entry.incident_date ? formatDate(entry.incident_date) : '—'}</td>
                <td className="border border-gray-800 p-1">{entry.victim_full_name ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.birth_year ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.work_experience ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.profession_position ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.incident_place ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.circumstances ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.injury_severity ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.act_date_and_number ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.guilt_degree ?? '—'}</td>
                <td className="border border-gray-800 p-1">{entry.official_signature ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Card padding="none" className="overflow-hidden print:hidden">
        {error && (
          <div className="px-4 py-2 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}
        {loading ? (
          <div className="py-8 text-center text-gray-500 dark:text-gray-400">Загрузка...</div>
        ) : (
          <div className="journal-table-wrapper journal-table-wrapper-incidents">
            <table
              className="journal-table journal-table-ui w-full border-collapse text-sm"
              style={{ minWidth: TABLE_MIN_WIDTH, tableLayout: 'fixed' }}
            >
              <colgroup>
                {COL_MIN_WIDTHS.map((w, i) => (
                  <col key={i} style={{ minWidth: w, width: w }} />
                ))}
                <col style={{ minWidth: ACTIONS_WIDTH, width: ACTIONS_WIDTH }} />
              </colgroup>
              <thead>
                <tr>
                  {UI_LABELS.map((label, i) => (
                    <th key={i} className="journal-table-th journal-table-th-ui">
                      {label}
                    </th>
                  ))}
                  <th className="journal-table-th journal-table-th-ui journal-table-th-actions">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-4 text-center text-gray-500 dark:text-gray-400">
                      Нет записей. Нажмите «Добавить запись».
                    </td>
                  </tr>
                ) : (
                  entries.map((entry, idx) => (
                    <tr key={entry.id} className="journal-table-tr-ui hover:bg-gray-50/50 dark:hover:bg-white/[0.02]">
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-center text-[14px] text-gray-900 dark:text-white/90">
                        {idx + 1}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.incident_date ? formatDate(entry.incident_date) : '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.victim_full_name ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.birth_year ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.work_experience ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.profession_position ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.incident_place ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        <JournalTableCellLongText
                          text={entry.circumstances}
                          title="Краткое описание обстоятельств несчастного случая"
                          maxLines={2}
                        />
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.injury_severity ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        <JournalTableCellLongText
                          text={entry.act_date_and_number}
                          title="Дата составления и порядковый номер акта"
                          maxLines={2}
                        />
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.guilt_degree ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui border border-gray-200 dark:border-white/10 p-1.5 text-[14px] text-gray-900 dark:text-white/90">
                        {entry.official_signature ?? '—'}
                      </td>
                      <td className="journal-table-td journal-table-td-ui journal-table-td-actions border border-gray-200 dark:border-white/10 p-1.5">
                        <div className="flex items-center justify-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEdit(entry)}
                            title="Изменить"
                            className="p-1.5 rounded-md text-gray-500 hover:text-primary hover:bg-gray-100 dark:text-gray-400 dark:hover:text-primary dark:hover:bg-white/10 transition-colors inline-flex"
                          >
                            <Pencil size={14} strokeWidth={2} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteEntry(entry)}
                            title="Удалить"
                            className="p-1.5 rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 dark:text-gray-400 dark:hover:text-red-400 dark:hover:bg-red-900/20 transition-colors inline-flex"
                          >
                            <Trash2 size={14} strokeWidth={2} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Модалка добавления/редактирования */}
      <Modal
        isOpen={modalMode !== null}
        onClose={() => !saving && (setModalMode(null), setForm(EMPTY_ENTRY), setSaveError(null))}
        title={modalMode === 'add' ? 'Добавить запись' : 'Редактировать запись'}
        size="lg"
      >
        <div className="space-y-3 max-h-[70vh] overflow-y-auto">
          <Input type="date" label="Дата несчастного случая" value={form.incident_date ?? ''} onChange={(e) => setForm((f) => ({ ...f, incident_date: e.target.value || null }))} />
          <Input type="text" label="Фамилия, имя, отчество пострадавшего" value={form.victim_full_name ?? ''} onChange={(e) => setForm((f) => ({ ...f, victim_full_name: e.target.value || null }))} />
          <Input type="number" label="Год рождения" value={form.birth_year ?? ''} onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, birth_year: v === '' ? null : parseInt(v, 10) || null })) }} />
          <Input type="text" label="Стаж работы" value={form.work_experience ?? ''} onChange={(e) => setForm((f) => ({ ...f, work_experience: e.target.value || null }))} />
          <Input type="text" label="Профессия, должность" value={form.profession_position ?? ''} onChange={(e) => setForm((f) => ({ ...f, profession_position: e.target.value || null }))} />
          <Input type="text" label="Место происшествия несчастного случая" value={form.incident_place ?? ''} onChange={(e) => setForm((f) => ({ ...f, incident_place: e.target.value || null }))} />
          <Input type="text" label="Краткое описание обстоятельств" value={form.circumstances ?? ''} onChange={(e) => setForm((f) => ({ ...f, circumstances: e.target.value || null }))} />
          <Input type="text" label="Степень тяжести травмы" value={form.injury_severity ?? ''} onChange={(e) => setForm((f) => ({ ...f, injury_severity: e.target.value || null }))} />
          <Input type="text" label="Дата и номер акта о несчастном случае" value={form.act_date_and_number ?? ''} onChange={(e) => setForm((f) => ({ ...f, act_date_and_number: e.target.value || null }))} />
          <Input type="text" label="Степень вины" value={form.guilt_degree ?? ''} onChange={(e) => setForm((f) => ({ ...f, guilt_degree: e.target.value || null }))} />
          <Input type="text" label="Подпись должностного лица" value={form.official_signature ?? ''} onChange={(e) => setForm((f) => ({ ...f, official_signature: e.target.value || null }))} />
          {saveError && <p className="text-sm text-red-600 dark:text-red-400">{saveError}</p>}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => !saving && (setModalMode(null), setForm(EMPTY_ENTRY))} disabled={saving}>Отмена</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>{saving ? 'Сохранение...' : 'Сохранить'}</Button>
        </ModalFooter>
      </Modal>

      {/* Модалка удаления */}
      <Modal
        isOpen={!!deleteEntry}
        onClose={() => !deleting && (setDeleteEntry(null), setDeleteError(null))}
        title="Удалить запись?"
        size="sm"
      >
        <div className="space-y-3">
          {deleteEntry && (
            <p className="text-sm text-gray-700 dark:text-gray-300">
              Запись: {deleteEntry.victim_full_name || '—'}, {deleteEntry.incident_date ? formatDate(deleteEntry.incident_date) : '—'}. Удалить без возможности восстановления?
            </p>
          )}
          {deleteError && <p className="text-sm text-red-600 dark:text-red-400">{deleteError}</p>}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => !deleting && (setDeleteEntry(null), setDeleteError(null))} disabled={deleting}>Отмена</Button>
          <Button variant="primary" className="bg-red-600 hover:bg-red-700" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Удаление...' : 'Удалить'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
