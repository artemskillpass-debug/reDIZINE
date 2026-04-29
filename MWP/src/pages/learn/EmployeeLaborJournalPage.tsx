/**
 * Единая страница журналов ОТ для сотрудника: /Employee/journal/labor.
 * Показывает назначенное событие по ОТ (любого типа) и кнопку «Отметиться», таблицу записей.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { BriefingJournalTable, getLaborWorkplaceFormColumns } from '@/pages/learn/components/BriefingJournalTable'
import { useBriefingEvents } from '@/hooks/useBriefingEvents'
import { useEmployeeLaborJournalEntries } from '@/hooks/useEmployeeLaborJournalEntries'
import { signBriefingEvent } from '@/shared/api/briefingsApi'

const LABOR_EVENT_TITLES: Record<string, string> = {
  intro: 'Вводный инструктаж по охране труда',
  primary: 'Первичный инструктаж по охране труда на рабочем месте',
  repeat: 'Повторный инструктаж по охране труда',
  labor_unplanned: 'ОТ: Внеплановый инструктаж',
  labor_targeted: 'ОТ: Целевой инструктаж',
}

const SIGNATURE_TEXTS_OT: Record<string, string> = {
  intro: 'Я подтверждаю, что прошел(ла) вводный инструктаж по охране труда, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  primary: 'Я подтверждаю, что прошел(ла) первичный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  repeat: 'Я подтверждаю, что прошел(ла) повторный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  labor_unplanned: 'Я подтверждаю, что прошел(ла) внеплановый инструктаж по охране труда, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  labor_targeted: 'Я подтверждаю, что прошел(ла) целевой инструктаж по охране труда, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function EmployeeLaborJournalPage() {
  const navigate = useNavigate()
  const [signModalOpen, setSignModalOpen] = useState(false)
  const [signConsent, setSignConsent] = useState(false)
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string | null>(null)

  const { events, reload: reloadEvents } = useBriefingEvents()
  const { entries, loading, error, reload } = useEmployeeLaborJournalEntries()

  const laborEvents = useMemo(
    () => events.filter((e) => ['intro', 'primary', 'repeat', 'labor_unplanned', 'labor_targeted'].includes(e.briefing_type)),
    [events]
  )

  const signableEvent = useMemo(() => {
    const now = new Date()
    return laborEvents.find((e) => e.status === 'assigned' && new Date(e.scheduled_at) <= now) ?? null
  }, [laborEvents])

  const signableEventTitle = signableEvent ? (LABOR_EVENT_TITLES[signableEvent.briefing_type] ?? 'Инструктаж по ОТ') : ''
  const signatureText = signableEvent ? (SIGNATURE_TEXTS_OT[signableEvent.briefing_type] ?? SIGNATURE_TEXTS_OT.intro) : ''

  const handleBack = () => navigate('/Employee/journal')

  const handleOpenSignModal = () => {
    setSignError(null)
    setSignConsent(false)
    setSignModalOpen(true)
  }

  const handleSign = async () => {
    if (!signableEvent || !signConsent) return
    setSigning(true)
    setSignError(null)
    try {
      const data = await signBriefingEvent(signableEvent.id, signatureText)
      if (data?.ok === false) throw new Error(data.error || data.where || 'Ошибка подписания')
      setSignModalOpen(false)
      await Promise.all([reload(), reloadEvents()])
    } catch (err: unknown) {
      setSignError(err instanceof Error ? err.message : 'Ошибка подписания')
    } finally {
      setSigning(false)
    }
  }

  const title = 'Журналы по охране труда'
  const columns = getLaborWorkplaceFormColumns()

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
      <Card padding="md">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenSignModal}
            disabled={!signableEvent || signing}
            title={!signableEvent ? 'Нет назначенного инструктажа по ОТ или дата ещё не наступила' : undefined}
          >
            {signing ? 'Подписание...' : 'Отметиться в журнале'}
          </Button>
          {signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Назначено: {signableEventTitle} на {formatDate(signableEvent.scheduled_at)}
            </span>
          )}
          {laborEvents.some((e) => e.status === 'assigned') && !signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Инструктаж уже подписан или дата проведения ещё не наступила
            </span>
          )}
        </div>
      </Card>

      <BriefingJournalTable
        title={title}
        type="intro"
        columns={columns}
        entries={entries}
        loading={loading}
        error={error}
        onBack={handleBack}
      />

      <Modal
        isOpen={signModalOpen}
        onClose={() => !signing && setSignModalOpen(false)}
        title={signableEventTitle || 'Подписание инструктажа по ОТ'}
        size="md"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 p-4">
            <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
              {signatureText}
            </p>
          </div>
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={signConsent} onChange={(e) => setSignConsent(e.target.checked)} className="mt-1 rounded border-gray-300" />
            <span className="text-sm text-gray-700 dark:text-gray-300">Согласен(на) с текстом подтверждения и внесением записи в журнал</span>
          </label>
          {signError && <p className="text-sm text-red-600 dark:text-red-400">{signError}</p>}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => setSignModalOpen(false)} disabled={signing}>Отмена</Button>
          <Button variant="primary" onClick={handleSign} disabled={!signConsent || signing}>
            {signing ? 'Подписание...' : 'Подписать'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
