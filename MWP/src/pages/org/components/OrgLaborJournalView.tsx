/**
 * Журнал ОТ для org-admin: два вида — «Вводный журнал (ОТ)» и «Журнал на рабочем месте (ОТ)».
 * Для АТЗ (journalDomain=antiterror): три варианта intro | primary | repeat.
 */
import React, { useMemo, useEffect, useState } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Badge from '@/shared/ui/Badge'
import {
  BriefingJournalTable,
  getIntroColumns,
  getPrimaryColumns,
  getRepeatColumns,
  getLaborIntroFormColumns,
  getLaborWorkplaceFormColumns,
} from '@/pages/learn/components/BriefingJournalTable'
import { JournalTitleBlock } from '@/shared/components/JournalTitleBlock'
import { JournalHelpVideoCard } from '@/pages/org/components/JournalHelpVideoCard'
import { useBriefingJournalEntriesForOrg } from '@/hooks/useBriefingJournalEntriesForOrg'
import { signBriefingJournalInstructor, deleteBriefingJournalEntry } from '@/shared/api/briefingsApi'
// TODO(backend): получение имени организации. Нужен endpoint:
//   GET /functions/v1/organizations/:id    → { name, ... }
// Или включить имя организации в /functions/v1/auth/me.
import { getOrganizations } from '@/shared/api/backendReads'
import type { BriefingJournalEntry, BriefingType, LaborBriefingKind } from '@/shared/api/briefingJournal'
import type { JournalDomain } from '@/shared/api/briefingJournal'
import type { LaborOrgVariant } from '@/shared/config/journalVariants'
import type { JournalVariant } from '@/shared/config/journalVariants'

const LABOR_BRIEFING_KIND_OPTIONS: Array<{ value: LaborBriefingKind | 'all'; label: string }> = [
  { value: 'all', label: 'Все виды' },
  { value: 'primary', label: 'Первичный на рабочем месте' },
  { value: 'repeat', label: 'Повторный' },
  { value: 'unplanned', label: 'Внеплановый' },
  { value: 'targeted', label: 'Целевой' },
]

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

type Props = {
  organizationId: string | null
  variant: LaborOrgVariant | JournalVariant
  title: string
  onBack: () => void
  /** По умолчанию labor. Для АТЗ передать antiterror. */
  journalDomain?: JournalDomain
}

export function OrgLaborJournalView({ organizationId, variant, title, onBack, journalDomain = 'labor' }: Props) {
  const [dateFrom, setDateFrom] = React.useState('')
  const [dateTo, setDateTo] = React.useState('')
  const [journalDateStart, setJournalDateStart] = React.useState('')
  const [journalDateEnd, setJournalDateEnd] = React.useState('')
  const [searchFio, setSearchFio] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'draft' | 'pending' | 'approved'>('all')
  const [laborBriefingKindFilter, setLaborBriefingKindFilter] = React.useState<LaborBriefingKind | 'all'>('all')
  const [instructorSignEntry, setInstructorSignEntry] = React.useState<BriefingJournalEntry | null>(null)
  const [instructorSignConsent, setInstructorSignConsent] = React.useState(false)
  const [instructorSigning, setInstructorSigning] = React.useState(false)
  const [instructorSignError, setInstructorSignError] = React.useState<string | null>(null)
  const [deleteEntry, setDeleteEntry] = React.useState<BriefingJournalEntry | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [organizationName, setOrganizationName] = useState<string | null>(null)

  const isLabor = journalDomain === 'labor'
  const isWorkplace = isLabor && variant === 'workplace'
  const isLaborIntro = isLabor && variant === 'intro'

  useEffect(() => {
    if (!organizationId || !isLabor) return
    let mounted = true
    ;(async () => {
      try {
        const orgs = await getOrganizations({})
        const org = (orgs ?? []).find((o: any) => o.id === organizationId) as any
        if (mounted && org?.name) setOrganizationName(org.name)
      } catch (err) {
        console.warn('[OrgLaborJournalView] organization read failed:', err)
      }
    })()
    return () => { mounted = false }
  }, [organizationId, isLabor])
  const journalId: BriefingType = variant as BriefingType
  const filters = useMemo(
    () => ({
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      searchFio: searchFio || undefined,
      status: statusFilter,
      laborBriefingKind: isLabor && variant === 'workplace' ? laborBriefingKindFilter : undefined,
    }),
    [dateFrom, dateTo, searchFio, statusFilter, isLabor, variant, laborBriefingKindFilter]
  )

  const { entries, loading: entriesLoading, error, reload } = useBriefingJournalEntriesForOrg(
    organizationId,
    journalId,
    filters,
    journalDomain
  )

  const columns = React.useMemo(() => {
    let base: ReturnType<typeof getLaborIntroFormColumns>
    if (journalDomain === 'antiterror') {
      base = variant === 'intro' ? getIntroColumns() : variant === 'primary' ? getPrimaryColumns() : getRepeatColumns()
    } else {
      base = variant === 'intro' ? getLaborIntroFormColumns() : getLaborWorkplaceFormColumns()
    }
    const withInstructorSignButton = base.map((col) => {
      if (col.key !== 'instructor_signed') return col
      return {
        ...col,
        label: col.label,
        render: (e: BriefingJournalEntry) => {
          if (e.instructor_signed_at) {
            return (
              <Badge variant="success" size="sm">
                Подписано {formatDateTime(e.instructor_signed_at)}
              </Badge>
            )
          }
          return (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral" size="sm">Не подписано</Badge>
              <Button variant="outline" size="sm" onClick={() => setInstructorSignEntry(e)}>
                Подписать (инструктор)
              </Button>
            </div>
          )
        },
      }
    })
    return [
      ...withInstructorSignButton,
      {
        key: 'delete',
        label: '',
        render: (e: BriefingJournalEntry) => (
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
            onClick={() => setDeleteEntry(e)}
            title="Удалить запись"
          >
            Удалить
          </Button>
        ),
      },
    ]
  }, [variant])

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
          {isLaborIntro ? (
            <JournalTitleBlock
              variant="labor_intro"
              organizationName={organizationName}
              journalDateStart={journalDateStart || undefined}
              journalDateEnd={journalDateEnd || undefined}
              onJournalDateStartChange={setJournalDateStart}
              onJournalDateEndChange={setJournalDateEnd}
            />
          ) : isWorkplace ? (
            <JournalTitleBlock
              variant="labor_workplace"
              organizationName={organizationName}
              journalDateStart={journalDateStart || undefined}
              journalDateEnd={journalDateEnd || undefined}
              onJournalDateStartChange={setJournalDateStart}
              onJournalDateEndChange={setJournalDateEnd}
            />
          ) : (
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{title}</h2>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={onBack} className="flex-shrink-0">
          ← Назад к списку журналов
        </Button>
      </div>

      <JournalHelpVideoCard domain={journalDomain} />

      <Card padding="md" className="print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <Input type="date" label="Период с" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <Input type="date" label="Период по" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          <Input type="text" label="Поиск по ФИО" placeholder="ФИО сотрудника" value={searchFio} onChange={(e) => setSearchFio(e.target.value)} />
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
          {isLabor && variant === 'workplace' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Вид инструктажа</label>
              <select
                value={laborBriefingKindFilter}
                onChange={(e) => setLaborBriefingKindFilter(e.target.value as LaborBriefingKind | 'all')}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                {LABOR_BRIEFING_KIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-end gap-2">
            <Button variant="outline" size="sm" onClick={() => reload()}>
              Обновить
            </Button>
          </div>
        </div>
      </Card>

      <BriefingJournalTable
        title={title}
        type={journalId}
        columns={columns}
        entries={entries}
        loading={entriesLoading}
        error={error}
        onBack={onBack}
        pageSize={15}
        hideTitle={isLabor}
      />

      <Modal
        isOpen={!!instructorSignEntry}
        onClose={() => !instructorSigning && (setInstructorSignEntry(null), setInstructorSignConsent(false), setInstructorSignError(null))}
        title="Подпись инструктора"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            Подтвердите, что инструктаж проведён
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
