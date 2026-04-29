/**
 * Страница одного журнала инструктажей (employee).
 * Маршрут: /Employee/journal/:journalId. Для intro/primary/repeat — кнопка «Отметиться в журнале» и подпись через sign_briefing_event.
 */
import { useNavigate, useParams } from 'react-router-dom'
import { useState, useMemo, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import {
  BriefingJournalTable,
  getIntroColumns,
  getWorkplaceColumns,
} from '@/pages/learn/components/BriefingJournalTable'
import { useBriefingJournalEntries } from '@/hooks/useBriefingJournalEntries'
import { useBriefingEvents } from '@/hooks/useBriefingEvents'
import { getJournalById, isJournalId } from '@/shared/config/journals'
import { signBriefingEvent } from '@/shared/api/briefingsApi'
import type { BriefingType } from '@/shared/api/briefingJournal'

/** Фиксированные тексты подтверждения при подписании (сохраняются в БД как employee_signature_text). */
const SIGNATURE_TEXTS: Record<'intro' | 'primary' | 'repeat', string> = {
  intro:
    'Я подтверждаю, что прошел(ла) вводный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  primary:
    'Я подтверждаю, что прошел(ла) первичный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  repeat:
    'Я подтверждаю, что прошел(ла) повторный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
}
const SIGN_MODAL_TITLES: Record<'intro' | 'primary' | 'repeat', string> = {
  intro: 'Подписание вводного инструктажа',
  primary: 'Подписание первичного инструктажа',
  repeat: 'Подписание повторного инструктажа',
}

type SignableType = 'intro' | 'primary' | 'repeat'
const isSignableType = (t: string | null | undefined): t is SignableType =>
  t === 'intro' || t === 'primary' || t === 'repeat'

export default function BriefingJournalPage() {
  const navigate = useNavigate()
  const { journalId, journalKey } = useParams<{ journalId?: string; journalKey?: string }>()
  const effectiveId = journalKey ?? journalId
  const journal = effectiveId ? getJournalById(effectiveId) : undefined
  const type: BriefingType | null = effectiveId && isJournalId(effectiveId) ? effectiveId : null

  const [signModalOpen, setSignModalOpen] = useState(false)
  const [signConsent, setSignConsent] = useState(false)
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string | null>(null)

  const { events: briefingEvents, reload: reloadEvents } = useBriefingEvents()

  useEffect(() => {
    if (effectiveId && !type) {
      navigate('/Employee/journal', { replace: true })
    }
  }, [effectiveId, type, navigate])

  // Для сотрудника фильтры по периоду/ФИО не показываем — только свои записи
  const { entries, loading, error, reload } = useBriefingJournalEntries(type ?? 'intro', {})

  // Событие, по которому можно подписаться. Для workplace — первое доступное primary или repeat.
  const signableEvent = useMemo(() => {
    if (!type) return null
    const now = new Date()
    if (type === 'workplace') {
      return briefingEvents.find(
        (e) =>
          (e.briefing_type === 'primary' || e.briefing_type === 'repeat') &&
          e.status === 'assigned' &&
          new Date(e.scheduled_at) <= now
      ) ?? null
    }
    return briefingEvents.find(
      (e) => e.briefing_type === type && e.status === 'assigned' && new Date(e.scheduled_at) <= now
    ) ?? null
  }, [type, briefingEvents])

  const columns =
    type === 'intro'
      ? getIntroColumns()
      : type === 'workplace'
        ? getWorkplaceColumns()
        : getIntroColumns()

  const handleBack = () =>
    navigate(journalKey ? '/Employee/journal/labor' : '/Employee/journal')
  const title = journal?.title ?? 'Журнал'

  const handleOpenSignModal = () => {
    setSignError(null)
    setSignConsent(false)
    setSignModalOpen(true)
  }

  const effectiveEventType = type === 'workplace' && signableEvent ? signableEvent.briefing_type : type

  const handleSignBriefing = async () => {
    if (!signableEvent || !type || !signConsent) return
    const signatureText = isSignableType(effectiveEventType) ? SIGNATURE_TEXTS[effectiveEventType] : ''
    setSigning(true)
    setSignError(null)
    try {
      const data = await signBriefingEvent(signableEvent.id, signatureText)
      if (data?.ok === false) throw new Error(data.error || data.where || 'Ошибка подписания')
      setSignModalOpen(false)
      await Promise.all([reload(), reloadEvents()])
    } catch (err: any) {
      setSignError(err?.message ?? 'Ошибка подписания')
    } finally {
      setSigning(false)
    }
  }

  if (!type) return null

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
      {/* Кнопка «Отметиться в журнале» для intro, primary, repeat */}
      <Card padding="md">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenSignModal}
            disabled={!signableEvent}
            title={!signableEvent ? `Нет назначенного инструктажа этого типа или дата ещё не наступила` : undefined}
          >
            Отметиться в журнале
          </Button>
          {signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Назначено на {new Date(signableEvent.scheduled_at).toLocaleDateString('ru-RU')}
            </span>
          )}
          {briefingEvents.some((e) => (type === 'workplace' ? (e.briefing_type === 'primary' || e.briefing_type === 'repeat') : e.briefing_type === type)) && !signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Инструктаж уже подписан или дата проведения ещё не наступила
            </span>
          )}
        </div>
      </Card>

      <div>
        <BriefingJournalTable
          title={title}
          type={type}
          columns={columns}
          entries={entries}
          loading={loading}
          error={error}
          onBack={handleBack}
        />
      </div>

      <Modal
        isOpen={signModalOpen}
        onClose={() => !signing && setSignModalOpen(false)}
        title={isSignableType(effectiveEventType) ? SIGN_MODAL_TITLES[effectiveEventType] : 'Подписание инструктажа'}
        size="md"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 p-4">
            <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
              {isSignableType(effectiveEventType) ? SIGNATURE_TEXTS[effectiveEventType] : ''}
            </p>
          </div>
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={signConsent}
              onChange={(e) => setSignConsent(e.target.checked)}
              className="mt-1 rounded border-gray-300"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Согласен(на) с текстом подтверждения и внесением записи в журнал
            </span>
          </label>
          {signError && (
            <p className="text-sm text-red-600 dark:text-red-400">{signError}</p>
          )}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => setSignModalOpen(false)} disabled={signing}>
            Отмена
          </Button>
          <Button
            variant="primary"
            onClick={handleSignBriefing}
            disabled={!signConsent || signing}
          >
            {signing ? 'Подписание...' : 'Подписать'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
