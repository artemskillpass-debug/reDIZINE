/**
 * Единая страница журнала АТЗ для сотрудника: /Employee/journal/antiterror.
 * Показывает назначенное событие АТЗ (atz_instruction) и кнопку «Отметиться», таблицу записей.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { BriefingJournalTable, getAtzJournalFormColumns } from '@/pages/learn/components/BriefingJournalTable'
import { useBriefingEvents } from '@/hooks/useBriefingEvents'
import { useEmployeeAtzJournalEntries } from '@/hooks/useEmployeeAtzJournalEntries'
import { signBriefingEvent } from '@/shared/api/briefingsApi'

const ATZ_EVENT_TITLE = 'Инструктаж по антитеррористической защищённости'

const SIGNATURE_TEXT_ATZ = 'Я подтверждаю, что прошел(ла) инструктаж по антитеррористической защищённости, требования мне разъяснены и понятны. Согласен(на) с внесением записи в журнал.'

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function EmployeeAtzJournalPage() {
  const navigate = useNavigate()
  const [signModalOpen, setSignModalOpen] = useState(false)
  const [signConsent, setSignConsent] = useState(false)
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string | null>(null)

  const { events, reload: reloadEvents } = useBriefingEvents()
  const { entries, loading, error, reload } = useEmployeeAtzJournalEntries()

  const atzEvents = useMemo(
    () => events.filter((e) => e.briefing_type === 'atz_instruction'),
    [events]
  )

  const signableEvent = useMemo(() => {
    const now = new Date()
    return atzEvents.find((e) => e.status === 'assigned' && new Date(e.scheduled_at) <= now) ?? null
  }, [atzEvents])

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
      const data = await signBriefingEvent(signableEvent.id, SIGNATURE_TEXT_ATZ)
      if (data?.ok === false) throw new Error(data.error || data.where || 'Ошибка подписания')
      setSignModalOpen(false)
      await Promise.all([reload(), reloadEvents()])
    } catch (err: unknown) {
      setSignError(err instanceof Error ? err.message : 'Ошибка подписания')
    } finally {
      setSigning(false)
    }
  }

  const title = 'Журнал учета учебных мероприятий по антитеррористической подготовке'
  const columns = getAtzJournalFormColumns()

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
      <Card padding="md">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenSignModal}
            disabled={!signableEvent || signing}
            title={!signableEvent ? 'Нет назначенного инструктажа по АТЗ или дата ещё не наступила' : undefined}
          >
            {signing ? 'Подписание...' : 'Отметиться'}
          </Button>
          {signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Назначено: {ATZ_EVENT_TITLE} на {formatDate(signableEvent.scheduled_at)}
            </span>
          )}
          {atzEvents.some((e) => e.status === 'assigned') && !signableEvent && (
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
        pageSize={15}
      />

      <Modal
        isOpen={signModalOpen}
        onClose={() => !signing && (setSignModalOpen(false), setSignError(null))}
        title="Подписание инструктажа по АТЗ"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            {SIGNATURE_TEXT_ATZ}
          </p>
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={signConsent} onChange={(e) => setSignConsent(e.target.checked)} className="mt-1 rounded border-gray-300" />
            <span className="text-sm text-gray-700 dark:text-gray-300">Подтверждаю</span>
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
