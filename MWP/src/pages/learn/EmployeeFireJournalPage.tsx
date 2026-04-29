/**
 * Единая страница журнала ПБ для сотрудника: /Employee/journal/fire.
 * Показывает назначенное событие по ПБ (любого типа) и кнопку «Отметиться», таблицу записей.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { BriefingJournalTable, getFireSafetyFormColumns } from '@/pages/learn/components/BriefingJournalTable'
import { useBriefingEvents } from '@/hooks/useBriefingEvents'
import { useEmployeeFireJournalEntries } from '@/hooks/useEmployeeFireJournalEntries'
import { signBriefingEvent } from '@/shared/api/briefingsApi'

const FIRE_EVENT_TITLES: Record<string, string> = {
  fire_intro: 'Вводный инструктаж по пожарной безопасности',
  fire_primary: 'Первичный инструктаж по пожарной безопасности',
  fire_repeat: 'Повторный инструктаж по пожарной безопасности',
  fire_unplanned: 'Внеплановый инструктаж по пожарной безопасности',
  fire_targeted: 'Целевой инструктаж по пожарной безопасности',
}

const SIGNATURE_TEXTS_PB: Record<string, string> = {
  fire_intro: 'Я подтверждаю, что прошел(ла) вводный инструктаж по пожарной безопасности, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
  fire_primary: 'Я подтверждаю, что прошел(ла) первичный инструктаж по пожарной безопасности на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
  fire_repeat: 'Я подтверждаю, что прошел(ла) повторный инструктаж по пожарной безопасности, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
  fire_unplanned: 'Я подтверждаю, что прошел(ла) внеплановый инструктаж по пожарной безопасности, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
  fire_targeted: 'Я подтверждаю, что прошел(ла) целевой инструктаж по пожарной безопасности, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function EmployeeFireJournalPage() {
  const navigate = useNavigate()
  const [signModalOpen, setSignModalOpen] = useState(false)
  const [signConsent, setSignConsent] = useState(false)
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string | null>(null)

  const { events, reload: reloadEvents } = useBriefingEvents()
  const { entries, loading, error, reload } = useEmployeeFireJournalEntries()

  const fireEvents = useMemo(
    () => events.filter((e) => ['fire_intro', 'fire_primary', 'fire_repeat', 'fire_unplanned', 'fire_targeted'].includes(e.briefing_type)),
    [events]
  )

  const signableEvent = useMemo(() => {
    const now = new Date()
    return fireEvents.find((e) => e.status === 'assigned' && new Date(e.scheduled_at) <= now) ?? null
  }, [fireEvents])

  const signableEventTitle = signableEvent ? (FIRE_EVENT_TITLES[signableEvent.briefing_type] ?? 'Инструктаж по ПБ') : ''
  const signatureText = signableEvent ? (SIGNATURE_TEXTS_PB[signableEvent.briefing_type] ?? SIGNATURE_TEXTS_PB.fire_intro) : ''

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

  const title = ''
  const columns = getFireSafetyFormColumns()

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
      <Card padding="md">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenSignModal}
            disabled={!signableEvent || signing}
            title={!signableEvent ? 'Нет назначенного инструктажа по ПБ или дата ещё не наступила' : undefined}
          >
            {signing ? 'Подписание...' : 'Отметиться в журнале'}
          </Button>
          {signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Назначено: {signableEventTitle} на {formatDate(signableEvent.scheduled_at)}
            </span>
          )}
          {fireEvents.some((e) => e.status === 'assigned') && !signableEvent && (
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
        title={signableEventTitle || 'Подписание инструктажа по ПБ'}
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
