/**
 * Единый журнал АТЗ для org-admin: «Журнал учета учебных мероприятий по антитеррористической подготовке».
 * Раздел 1. Инструктажи. Колонка «Вид инструктажа» — пустая (без "—").
 */
import React, { useMemo, useRef, useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Badge from '@/shared/ui/Badge'
import { BriefingJournalTable, getAtzJournalFormColumns } from '@/pages/learn/components/BriefingJournalTable'
import { JournalTitleBlock, getJournalTitlePrintHTML } from '@/shared/components/JournalTitleBlock'
import { JournalHelpVideoCard } from '@/pages/org/components/JournalHelpVideoCard'
import { useBriefingJournalEntriesForOrg } from '@/hooks/useBriefingJournalEntriesForOrg'
import { signBriefingJournalInstructor, deleteBriefingJournalEntry } from '@/shared/api/briefingsApi'
// TODO(backend): получение имени организации. Нужен endpoint:
//   GET /functions/v1/organizations/:id    → { name, ... }
// Или включить имя организации в /functions/v1/auth/me.
import { getOrganizations } from '@/shared/api/backendReads'
import type { BriefingJournalEntry, TrainingKind } from '@/shared/api/briefingJournal'

const ATZ_TRAINING_KIND_OPTIONS: Array<{ value: TrainingKind | 'all'; label: string }> = [
  { value: 'all', label: 'Все виды' },
  { value: 'primary', label: 'Первичный на рабочем месте' },
  { value: 'repeat', label: 'Повторный' },
  { value: 'unscheduled', label: 'Внеплановый' },
]

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

type Props = {
  organizationId: string | null
  onBack: () => void
}

const ATZ_TABLE_TITLE = 'Журнал учета учебных мероприятий по антитеррористической подготовке'
const ATZ_SECTION = 'Раздел 1. Инструктажи'

export function OrgAtzJournalView({ organizationId, onBack }: Props) {
  const [dateFrom, setDateFrom] = React.useState('')
  const [dateTo, setDateTo] = React.useState('')
  const [searchFio, setSearchFio] = React.useState('')
  const [trainingKindFilter, setTrainingKindFilter] = React.useState<TrainingKind | 'all'>('all')
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'draft' | 'pending' | 'approved'>('all')
  const [journalDateStart, setJournalDateStart] = React.useState('')
  const [journalDateEnd, setJournalDateEnd] = React.useState('')
  const [organizationName, setOrganizationName] = useState<string | null>(null)
  const [instructorSignEntry, setInstructorSignEntry] = React.useState<BriefingJournalEntry | null>(null)
  const [instructorSignConsent, setInstructorSignConsent] = React.useState(false)
  const [instructorSigning, setInstructorSigning] = React.useState(false)
  const [instructorSignError, setInstructorSignError] = React.useState<string | null>(null)
  const [deleteEntry, setDeleteEntry] = React.useState<BriefingJournalEntry | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const printRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!organizationId) return
    let mounted = true
    ;(async () => {
      try {
        const orgs = await getOrganizations({})
        const org = (orgs ?? []).find((o: any) => o.id === organizationId) as any
        if (mounted && org?.name) setOrganizationName(org.name)
      } catch (err) {
        console.warn('[OrgAtzJournalView] organization read failed:', err)
      }
    })()
    return () => { mounted = false }
  }, [organizationId])

  const filters = useMemo(
    () => ({
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      searchFio: searchFio || undefined,
      status: statusFilter,
      atzTrainingKind: trainingKindFilter,
    }),
    [dateFrom, dateTo, searchFio, statusFilter, trainingKindFilter]
  )

  const { entries, loading: entriesLoading, error, reload } = useBriefingJournalEntriesForOrg(
    organizationId,
    null,
    filters,
    'antiterror'
  )

  const columns = React.useMemo(() => {
    const base = getAtzJournalFormColumns()
    const dataCols = base.filter((c) => c.key !== 'employee_signed' && c.key !== 'instructor_signed')
    const renderEmployeeSign = (e: BriefingJournalEntry) => {
      if (e.employee_signed_at) {
        return (
          <span className="flex items-center gap-1 flex-wrap">
            <Badge variant="success" size="sm" className="text-[10px] px-1 py-0">✓</Badge>
            <span className="text-[10px] text-gray-500 dark:text-gray-400">{formatDateTime(e.employee_signed_at)}</span>
          </span>
        )
      }
      return <span className="text-[11px] text-gray-400">—</span>
    }
    const renderInstructorSign = (e: BriefingJournalEntry) => {
      if (e.instructor_signed_at) {
        return (
          <span className="flex items-center gap-1 flex-wrap">
            <Badge variant="success" size="sm" className="text-[10px] px-1 py-0">✓</Badge>
            <span className="text-[10px] text-gray-500 dark:text-gray-400">{formatDateTime(e.instructor_signed_at)}</span>
          </span>
        )
      }
      return (
        <Button
          variant="outline"
          size="sm"
          className="h-5 px-1.5 text-[10px]"
          onClick={() => setInstructorSignEntry(e)}
          title="Подписать как инструктор"
        >
          Подписать
        </Button>
      )
    }
    const signaturesCol = {
      key: 'signatures',
      label: 'Подписи',
      render: (e: BriefingJournalEntry) => (
        <div className="flex flex-col gap-1 text-[11px]">
          <div className="flex items-center gap-1">
            <span className="text-gray-500 dark:text-gray-400 shrink-0">Сотр:</span>
            {renderEmployeeSign(e)}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-gray-500 dark:text-gray-400 shrink-0">Инстр:</span>
            {renderInstructorSign(e)}
          </div>
        </div>
      ),
    }
    return [
      ...dataCols,
      signaturesCol,
      {
        key: 'delete',
        label: '',
        render: (e: BriefingJournalEntry) => (
          <button
            type="button"
            onClick={() => setDeleteEntry(e)}
            title="Удалить запись"
            className="p-1.5 rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 dark:text-gray-400 dark:hover:text-red-400 dark:hover:bg-red-900/20 transition-colors inline-flex"
          >
            <Trash2 size={16} strokeWidth={2} />
          </button>
        ),
      },
    ]
  }, [])

  const handleInstructorSign = async () => {
    if (!instructorSignEntry || !instructorSignConsent) return
    setInstructorSigning(true)
    setInstructorSignError(null)
    try {
      const data = await signBriefingJournalInstructor(instructorSignEntry.id)
      if (data?.ok === false) throw new Error(data.error || data.where || 'Ошибка подписания')
      setInstructorSignEntry(null)
      setInstructorSignConsent(false)
      reload()
    } catch (err: unknown) {
      setInstructorSignError(err instanceof Error ? err.message : 'Ошибка подписания')
    } finally {
      setInstructorSigning(false)
    }
  }

  const handleDeleteEntry = async () => {
    if (!deleteEntry) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const data = await deleteBriefingJournalEntry(deleteEntry.id)
      if (data?.ok === false) throw new Error(data.error || 'Ошибка удаления')
      setDeleteEntry(null)
      reload()
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Ошибка удаления')
    } finally {
      setDeleting(false)
    }
  }

  const handlePrint = () => {
    if (!printRef.current) return
    const tableHTML = printRef.current.querySelector('table')?.outerHTML ?? printRef.current.innerHTML
    const titleHTML = getJournalTitlePrintHTML('atz', {
      journalDateStart: journalDateStart || undefined,
      journalDateEnd: journalDateEnd || undefined,
      organizationName: organizationName ?? undefined,
    })
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>${ATZ_TABLE_TITLE}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 16px; }
            .journal-title-print { }
            .section { font-size: 14px; margin: 8px 0 16px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; }
            th, td { border: 1px solid #333; padding: 4px 6px; text-align: left; }
            th { background: #f0f0f0; font-weight: bold; }
          </style>
        </head>
        <body>
          ${titleHTML}
          <div class="section">${ATZ_SECTION}</div>
          ${tableHTML}
        </body>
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
            variant="atz"
            journalDateStart={journalDateStart || undefined}
            journalDateEnd={journalDateEnd || undefined}
            onJournalDateStartChange={setJournalDateStart}
            onJournalDateEndChange={setJournalDateEnd}
            organizationName={organizationName}
          />
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">{ATZ_SECTION}</p>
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

      <JournalHelpVideoCard domain="antiterror" />

      <Card padding="md" className="print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <Input type="date" label="Период с" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <Input type="date" label="Период по" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          <Input type="text" label="Поиск по ФИО" placeholder="ФИО сотрудника" value={searchFio} onChange={(e) => setSearchFio(e.target.value)} />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Вид инструктажа</label>
            <select
              value={trainingKindFilter}
              onChange={(e) => setTrainingKindFilter(e.target.value as TrainingKind | 'all')}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              {ATZ_TRAINING_KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Статус</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="all">Все</option>
              <option value="draft">Черновик</option>
              <option value="pending">На проверке</option>
              <option value="approved">Утверждено</option>
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Button variant="outline" size="sm" onClick={() => reload()}>
              Обновить
            </Button>
          </div>
        </div>
      </Card>

      <div ref={printRef} className="hidden print:block">
        <JournalTitleBlock
          variant="atz"
          journalDateStart={journalDateStart || undefined}
          journalDateEnd={journalDateEnd || undefined}
          organizationName={organizationName}
          forPrint
        />
        <div className="font-semibold text-sm mt-2 mb-2">{ATZ_SECTION}</div>
        <table className="journal-table journal-table-order-form w-full border-collapse mt-4">
          <thead>
            <tr>
              <th className="border border-gray-800 p-1 text-left align-top">№ п/п</th>
              <th className="border border-gray-800 p-1 text-left align-top">Дата проведения инструктажа</th>
              <th className="border border-gray-800 p-1 text-left align-top">Ф.И.О. (отчество при его наличии) и должность инструктируемого</th>
              <th className="border border-gray-800 p-1 text-left align-top">Вид инструктажа</th>
              <th className="border border-gray-800 p-1 text-left align-top">Ф.И.О. (отчество при его наличии) и должность лица, проводившего инструктаж</th>
              <th className="border border-gray-800 p-1 text-left align-top">Подпись инструктируемого</th>
              <th className="border border-gray-800 p-1 text-left align-top">Подпись лица, проводившего инструктаж</th>
            </tr>
            <tr>
              <th className="border border-gray-800 p-1 text-center">1</th>
              <th className="border border-gray-800 p-1 text-center">2</th>
              <th className="border border-gray-800 p-1 text-center">3</th>
              <th className="border border-gray-800 p-1 text-center">4</th>
              <th className="border border-gray-800 p-1 text-center">5</th>
              <th className="border border-gray-800 p-1 text-center">6</th>
              <th className="border border-gray-800 p-1 text-center">7</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, idx) => (
              <tr key={entry.id}>
                <td className="border border-gray-800 p-1">{idx + 1}</td>
                <td className="border border-gray-800 p-1">{new Date(entry.briefing_date).toLocaleDateString('ru-RU')}</td>
                <td className="border border-gray-800 p-1">
                  {[entry.employee_fio?.trim(), entry.position?.trim()].filter(Boolean).join(', ') || '—'}
                </td>
                <td className="border border-gray-800 p-1"></td>
                <td className="border border-gray-800 p-1">
                  {[entry.instructor_fio?.trim(), entry.instructor_position?.trim()].filter(Boolean).join(', ') || '—'}
                </td>
                <td className="border border-gray-800 p-1">{entry.employee_signed_at ? 'Подписано' : '—'}</td>
                <td className="border border-gray-800 p-1">{entry.instructor_signed_at ? 'Подписано' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <BriefingJournalTable
        title={ATZ_TABLE_TITLE}
        type="intro"
        columns={columns}
        entries={entries}
        loading={entriesLoading}
        error={error}
        onBack={onBack}
        pageSize={15}
        hideTitle
        headerVariant="antiterror_ui"
      />

      <Modal
        isOpen={!!instructorSignEntry}
        onClose={() => !instructorSigning && (setInstructorSignEntry(null), setInstructorSignConsent(false), setInstructorSignError(null))}
        title="Подпись инструктора"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            Подтвердите, что инструктаж по антитеррористической защищённости проведён
          </p>
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={instructorSignConsent} onChange={(e) => setInstructorSignConsent(e.target.checked)} className="mt-1 rounded border-gray-300" />
            <span className="text-sm text-gray-700 dark:text-gray-300">Подтверждаю проведение инструктажа</span>
          </label>
          {instructorSignError && <p className="text-sm text-red-600 dark:text-red-400">{instructorSignError}</p>}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => setInstructorSignEntry(null)} disabled={instructorSigning}>Отмена</Button>
          <Button variant="primary" onClick={handleInstructorSign} disabled={!instructorSignConsent || instructorSigning}>
            {instructorSigning ? 'Подписание...' : 'Подписать'}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={!!deleteEntry}
        onClose={() => !deleting && (setDeleteEntry(null), setDeleteError(null))}
        title="Удалить запись?"
        size="sm"
      >
        <div className="space-y-3">
          {deleteEntry && (
            <p className="text-sm text-gray-700 dark:text-gray-300">
              Запись: {deleteEntry.employee_fio}, {new Date(deleteEntry.briefing_date).toLocaleDateString('ru-RU')}. Удалить без возможности восстановления?
            </p>
          )}
          {deleteError && <p className="text-sm text-red-600 dark:text-red-400">{deleteError}</p>}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => !deleting && (setDeleteEntry(null), setDeleteError(null))} disabled={deleting}>Отмена</Button>
          <Button variant="primary" className="bg-red-600 hover:bg-red-700" onClick={handleDeleteEntry} disabled={deleting}>
            {deleting ? 'Удаление...' : 'Удалить'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
