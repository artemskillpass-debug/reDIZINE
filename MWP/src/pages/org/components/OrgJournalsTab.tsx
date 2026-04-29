/**
 * Вкладка «Журналы» для org-admin.
 * 2 уровня: категории (ПБ, ОТ, Антитеррор) → по 3 карточки (Вводный, Первичный, Повторный) со ссылками на /org/journals/:domain/:variant.
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { JournalsListItem } from '@/shared/components/JournalsListItem'
import type { JournalMetrics } from '@/shared/components/JournalCardsGrid'
import { useBriefingJournalStats } from '@/hooks/useBriefingJournalStats'
import {
    type JournalCategoryKey,
    JOURNAL_CATEGORIES,
    JOURNALS_BY_CATEGORY,
    getJournalCountByCategory,
} from '@/shared/config/journalCategories'
import {
    getCategoryIconBgClassName,
    getJournalIconByKey,
    getJournalIconBgClassName,
} from '@/shared/config/journalIcons'
import { FIRE_JOURNALS, ACCOUNTING_JOURNALS, type JournalVariantConfig } from '@/shared/config/journalVariants'
import type { JournalRequestPayload } from '@/shared/api/journalRequests'
import { apiClient, normalizeActionResult } from '@/lib/apiClient'
import { notify } from '@/lib/notify'
import { handleApiError } from '@/lib/handleNotImplemented'

export type { JournalCategoryKey }

const JOURNAL_REQUEST_FORM_EMPTY: JournalRequestPayload = {
  journal_title: '',
  journal_type: '',
  legal_basis: '',
}

type Props = {
    organizationId: string | null
}

export function OrgJournalsTab({ organizationId }: Props) {
    const navigate = useNavigate()
    const [selectedCategory, setSelectedCategory] = useState<JournalCategoryKey | null>(null)
    const [journalRequestModalOpen, setJournalRequestModalOpen] = useState(false)
    const [journalRequestForm, setJournalRequestForm] = useState<JournalRequestPayload>(JOURNAL_REQUEST_FORM_EMPTY)
    const [journalRequestErrors, setJournalRequestErrors] = useState<Partial<Record<keyof JournalRequestPayload, string>>>({})
    const [journalRequestSubmitting, setJournalRequestSubmitting] = useState(false)

    const { metrics, loading: statsLoading, reload: reloadStats } = useBriefingJournalStats(organizationId)

    const resetJournalRequestForm = () => {
      setJournalRequestForm(JOURNAL_REQUEST_FORM_EMPTY)
      setJournalRequestErrors({})
    }

    const validateJournalRequest = (): boolean => {
      const err: Partial<Record<keyof JournalRequestPayload, string>> = {}
      if (!journalRequestForm.journal_title?.trim()) err.journal_title = 'Укажите название журнала'
      if (!journalRequestForm.journal_type?.trim()) err.journal_type = 'Укажите тип журнала'
      if (!journalRequestForm.legal_basis?.trim()) err.legal_basis = 'Укажите основание (закон / приказ)'
      setJournalRequestErrors(err)
      return Object.keys(err).length === 0
    }

    const handleSubmitJournalRequest = async () => {
      if (!validateJournalRequest() || !organizationId) return
      setJournalRequestSubmitting(true)
      setJournalRequestErrors({})
      try {
        // POST /functions/v1/journal-requests — backend сам подставит org_id из JWT (caller = org_admin)
        const raw = await apiClient.post<unknown>('/functions/v1/journal-requests', {
          payload: {
            journal_title: journalRequestForm.journal_title.trim(),
            journal_type: journalRequestForm.journal_type.trim(),
            legal_basis: journalRequestForm.legal_basis.trim(),
          },
        })
        const res = normalizeActionResult(raw)
        if (!res.ok) {
          throw new Error(res.error || 'Не удалось отправить заявку')
        }
        notify.success('Заявка на журнал отправлена')
        setJournalRequestModalOpen(false)
        resetJournalRequestForm()
      } catch (e) {
        setJournalRequestErrors({ legal_basis: e instanceof Error ? e.message : 'Не удалось отправить заявку. Попробуйте позже.' })
        handleApiError(e, 'Не удалось отправить заявку на журнал')
      } finally {
        setJournalRequestSubmitting(false)
      }
    }

    const handleBackToCategories = () => {
        setSelectedCategory(null)
        reloadStats()
    }

    const journalsForCategory = selectedCategory ? JOURNALS_BY_CATEGORY[selectedCategory] : []
    const isFireCategory = selectedCategory === 'fire'

    if (!organizationId) {
        return (
            <div className="py-8 text-center text-gray-500 dark:text-gray-400">
                Организация не выбрана
            </div>
        )
    }

    // Уровень 1: экран категорий
    if (selectedCategory === null) {
        return (
            <div className="space-y-6">
                <div className="journals-header">
                    <div className="journals-header-top flex flex-wrap justify-between items-center gap-4">
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Журналы</h1>
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setJournalRequestModalOpen(true)}
                            className="shrink-0 sm:w-auto w-full"
                        >
                            Запросить журнал
                        </Button>
                    </div>
                    <p className="journals-description mt-3 text-gray-600 dark:text-gray-400">
                        Выберите категорию журналов инструктажей
                    </p>
                </div>
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/50 overflow-hidden">
                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                        {JOURNAL_CATEGORIES.map((cat) => {
                            const journalCount = getJournalCountByCategory(cat.key)
                            if (import.meta.env.DEV) {
                                console.log('[OrgJournalsTab]', cat.key, 'journalCount:', journalCount, 'source:', cat.key === 'fire' ? 'FIRE_JOURNALS.length' : 'JOURNALS_BY_CATEGORY.length')
                            }
                            return (
                                <JournalsListItem
                                    key={cat.key}
                                    icon={cat.icon}
                                    iconBgClassName={getCategoryIconBgClassName(cat.key)}
                                    title={cat.title}
                                    description={cat.description}
                                    badges={[{ label: `Журналов: ${journalCount}` }]}
                                    onOpen={() => setSelectedCategory(cat.key)}
                                />
                            )
                        })}
                    </div>
                </div>

                <Modal
                    isOpen={journalRequestModalOpen}
                    onClose={() => !journalRequestSubmitting && (setJournalRequestModalOpen(false), resetJournalRequestForm())}
                    title="Запрос журнала"
                    size="md"
                >
                    <div className="space-y-4 p-2">
                        <Input
                            label="Название журнала"
                            value={journalRequestForm.journal_title}
                            onChange={(e) => setJournalRequestForm((f) => ({ ...f, journal_title: e.target.value }))}
                            error={journalRequestErrors.journal_title}
                            required
                            placeholder="Например: Журнал учёта инструктажей по электробезопасности"
                        />
                        <Input
                            label="Тип журнала"
                            value={journalRequestForm.journal_type}
                            onChange={(e) => setJournalRequestForm((f) => ({ ...f, journal_type: e.target.value }))}
                            error={journalRequestErrors.journal_type}
                            required
                            placeholder="Например: электробезопасность, ГО и ЧС"
                        />
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Основание (закон / приказ) <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                value={journalRequestForm.legal_basis}
                                onChange={(e) => setJournalRequestForm((f) => ({ ...f, legal_basis: e.target.value }))}
                                placeholder="Ссылка на приказ или краткое описание нормативного основания"
                                rows={4}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary"
                            />
                            {journalRequestErrors.legal_basis && (
                                <p className="mt-1 text-sm text-red-600 dark:text-red-400">{journalRequestErrors.legal_basis}</p>
                            )}
                        </div>
                    </div>
                    <ModalFooter>
                        <Button
                            variant="ghost"
                            onClick={() => !journalRequestSubmitting && (setJournalRequestModalOpen(false), resetJournalRequestForm())}
                            disabled={journalRequestSubmitting}
                        >
                            Отмена
                        </Button>
                        <Button
                            variant="primary"
                            onClick={handleSubmitJournalRequest}
                            disabled={journalRequestSubmitting}
                        >
                            {journalRequestSubmitting ? 'Отправка...' : 'Отправить'}
                        </Button>
                    </ModalFooter>
                </Modal>
            </div>
        )
    }

    // Уровень 2: журналы выбранной категории. ПБ — одна карточка (единый журнал), ОТ и АТЗ — по 3.
    const categoryTitle = JOURNAL_CATEGORIES.find((c) => c.key === selectedCategory)?.title ?? selectedCategory

    if (isFireCategory) {
        const fireMetrics = metrics['fire'] as JournalMetrics | undefined
        return (
            <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={handleBackToCategories}>
                        ← Назад
                    </Button>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Журналы → {categoryTitle}
                </h2>
                <p className="text-gray-500 dark:text-gray-300">
                    Журналы инструктажей и учёта по пожарной безопасности
                </p>

                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    Основание:{" "}
                    <a
                        href="https://adilet.zan.kz/rus/docs/V1400009510"
                        target="_blank"
                        rel="noreferrer noopener"
                        className="font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                    >
                        Приказ МВД РК от 16.09.2015 № 777
                    </a>{" "}
                    «Об утверждении Правил обучения работников организаций и населения мерам пожарной безопасности…».
                </p>

                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/50 overflow-hidden">
                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                        {FIRE_JOURNALS.map((journal) => {
                            const isInstructions = journal.key === 'fire_instructions'
                            const badgeLabels: Array<{ label: string }> = isInstructions && fireMetrics
                                ? [
                                    { label: `Записей: ${fireMetrics.totalEntries}` },
                                    { label: `Сотрудников: ${fireMetrics.employeesCount}` },
                                    ...(fireMetrics.fillPercent != null ? [{ label: `Заполнение: ${fireMetrics.fillPercent}%` }] : []),
                                ]
                                : [
                                    { label: 'Записей: 0' },
                                    { label: 'Сотрудников: 0' },
                                    { label: 'Заполнение: 0%' },
                                ]
                            return (
                                <JournalsListItem
                                    key={journal.key}
                                    icon={getJournalIconByKey(journal.key)}
                                    iconBgClassName={getJournalIconBgClassName(journal.key)}
                                    title={journal.title}
                                    description={journal.description}
                                    badges={statsLoading && isInstructions ? [] : badgeLabels}
                                    onOpen={journal.orgPath ? () => navigate(journal.orgPath!) : () => { }}
                                />
                            )
                        })}
                    </div>
                </div>
            </div>
        )
    }

    if (selectedCategory === 'accounting') {
        return (
            <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={handleBackToCategories}>
                        ← Назад
                    </Button>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Журналы учёта регистрации работ
                </h2>
                <p className="text-gray-500 dark:text-gray-300">
                    Журналы учёта и регистрации работ
                </p>
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/50 overflow-hidden">
                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                        {ACCOUNTING_JOURNALS.map((journal) => (
                            <JournalsListItem
                                key={journal.key}
                                icon={getJournalIconByKey(journal.key)}
                                iconBgClassName={getJournalIconBgClassName(journal.key)}
                                title={journal.title}
                                description={journal.description}
                                badges={[]}
                                onOpen={() => navigate(journal.orgPath)}
                            />
                        ))}
                    </div>
                </div>
            </div>
        )
    }

    if (journalsForCategory.length === 0) {
        const isAccountingCategory = selectedCategory === 'accounting'
        return (
            <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={handleBackToCategories}>
                        ← Назад
                    </Button>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    {isAccountingCategory ? 'Журналы учета' : `Журналы → ${categoryTitle}`}
                </h2>
                <Card padding="lg" className="text-center py-12">
                    <p className="text-gray-600 dark:text-gray-400 mb-4">
                        {isAccountingCategory
                            ? 'Журналы появятся здесь'
                            : 'Журналы в этой категории скоро появятся'}
                    </p>
                    <Button variant="outline" onClick={handleBackToCategories}>
                        Назад
                    </Button>
                </Card>
            </div>
        )
    }

    const isLaborCategory = selectedCategory === 'labor'
    const isAtzCategory = selectedCategory === 'antiterror'

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-4">
                <Button variant="ghost" size="sm" onClick={handleBackToCategories}>
                    ← Назад
                </Button>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Журналы → {categoryTitle}
            </h2>
            <p className="text-gray-500 dark:text-gray-300">
                {isLaborCategory && 'Журналы инструктажей и учёта по охране труда'}
                {isAtzCategory && 'Журналы инструктажей и учёта по антитеррористической защищённости'}
            </p>
            {isLaborCategory && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    Основание:{" "}
                    <a
                        href="https://adilet.zan.kz/rus/docs/V1500012665"
                        target="_blank"
                        rel="noreferrer noopener"
                        className="font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                    >
                        Приказ МЗСР РК от 25.12.2015 № 1019
                    </a>{" "}
                    «Об утверждении Правил и сроков проведения обучения, инструктирования и проверок знаний по вопросам безопасности и охраны труда…».
                </p>
            )}
            {isAtzCategory && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    Основание:{" "}
                    <a
                        href="https://adilet.zan.kz/rus/docs/V2200027414"
                        target="_blank"
                        rel="noreferrer noopener"
                        className="font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                    >
                        Приказ Министра образования и науки РК №117 от 30.03.2022
                    </a>{" "}
                    «Об утверждении инструкции по организации антитеррористической защиты объектов образования».
                </p>
            )}
            {statsLoading ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">Загрузка метрик...</div>
            ) : (
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/50 overflow-hidden">
                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                        {journalsForCategory.map((journal: JournalVariantConfig) => {
                            const m = metrics[journal.slotId] as JournalMetrics | undefined
                            const badgeLabels: Array<{ label: string }> = []
                            if (m) {
                                badgeLabels.push({ label: `Записей: ${m.totalEntries}` })
                                badgeLabels.push({ label: `Сотрудников: ${m.employeesCount}` })
                                if (m.fillPercent != null) {
                                    badgeLabels.push({ label: `Заполнение: ${m.fillPercent}%` })
                                }
                            } else if (journal.slotId === 'labor_incidents' && !statsLoading) {
                                badgeLabels.push({ label: 'Записей: 0' }, { label: 'Сотрудников: 0' }, { label: 'Заполнение: 0%' })
                            }
                            return (
                                <JournalsListItem
                                    key={journal.slotId}
                                    icon={getJournalIconByKey(journal.slotId)}
                                    iconBgClassName={getJournalIconBgClassName(journal.slotId)}
                                    title={journal.title}
                                    description={journal.description ?? ''}
                                    badges={badgeLabels}
                                    onOpen={() => navigate(journal.orgPath)}
                                />
                            )
                        })}
                    </div>
                </div>
            )}
        </div>
    )
}
