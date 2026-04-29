/**
 * Единая страница журнала для сотрудника: /Employee/journal/:domain/:variant.
 * domain: fire | labor; variant: intro | primary | repeat.
 * ПБ и ОТ — одинаковая логика: BriefingJournalTable + sign_briefing_event.
 */
import { useMemo, useState } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { BriefingJournalTable, getIntroColumns, getPrimaryColumns, getRepeatColumns } from '@/pages/learn/components/BriefingJournalTable'
import { useBriefingEvents } from '@/hooks/useBriefingEvents'
import { useBriefingJournalEntries } from '@/hooks/useBriefingJournalEntries'
import { getJournalVariantTitle, isJournalDomain, isJournalVariant } from '@/shared/config/journalVariants'
import type { BriefingType } from '@/shared/api/briefingJournal'
import { signBriefingEvent } from '@/shared/api/briefingsApi'

const SIGNATURE_TEXTS_OT: Record<'intro' | 'primary' | 'repeat', string> = {
  intro: 'Я подтверждаю, что прошел(ла) вводный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  primary: 'Я подтверждаю, что прошел(ла) первичный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
  repeat: 'Я подтверждаю, что прошел(ла) повторный инструктаж по охране труда на рабочем месте, требования мне разъяснены и понятны, обязуюсь соблюдать правила охраны труда и техники безопасности. Согласен(на) с внесением записи в журнал.',
}

const SIGNATURE_TEXTS_PB: Record<'intro' | 'primary' | 'repeat', string> = {
  intro: 'Я подтверждаю, что прошел(ла) вводный инструктаж по пожарной безопасности, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
  primary: 'Я подтверждаю, что прошел(ла) первичный инструктаж по пожарной безопасности, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
  repeat: 'Я подтверждаю, что прошел(ла) повторный инструктаж по пожарной безопасности, требования мне разъяснены и понятны, обязуюсь соблюдать правила пожарной безопасности. Согласен(на) с внесением записи в журнал.',
}

const SIGNATURE_TEXTS_ATZ: Record<'intro' | 'primary' | 'repeat', string> = {
  intro: 'Я подтверждаю, что прошел(ла) вводный инструктаж по антитеррористической защищённости, требования мне разъяснены и понятны, обязуюсь соблюдать правила антитеррористической защищённости. Согласен(на) с внесением записи в журнал.',
  primary: 'Я подтверждаю, что прошел(ла) первичный инструктаж по антитеррористической защищённости, требования мне разъяснены и понятны, обязуюсь соблюдать правила антитеррористической защищённости. Согласен(на) с внесением записи в журнал.',
  repeat: 'Я подтверждаю, что прошел(ла) повторный инструктаж по антитеррористической защищённости, требования мне разъяснены и понятны, обязуюсь соблюдать правила антитеррористической защищённости. Согласен(на) с внесением записи в журнал.',
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Из pathname /Employee/journal/fire/intro или /employee/journal/labor/primary извлекаем domain. */
function getDomainFromPathname(pathname: string): 'fire' | 'labor' | 'antiterror' | null {
  const segments = pathname.split('/').filter(Boolean)
  const journalIdx = segments.findIndex((s) => s.toLowerCase() === 'journal')
  if (journalIdx < 0 || journalIdx + 1 >= segments.length) return null
  const segment = segments[journalIdx + 1]?.toLowerCase()
  return segment === 'fire' || segment === 'labor' || segment === 'antiterror' ? segment : null
}

export default function EmployeeJournalPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { variant } = useParams<{ variant: string }>()
  const domainFromPath = getDomainFromPathname(location.pathname)
  const domain = domainFromPath ?? undefined
  const [signModalOpen, setSignModalOpen] = useState(false)
  const [signConsent, setSignConsent] = useState(false)
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string | null>(null)

  const isValid = isJournalDomain(domain ?? '') && isJournalVariant(variant ?? '')
  const isFire = domain === 'fire'
  const isAtz = domain === 'antiterror'
  const journalDomain = isFire ? 'fire' : isAtz ? 'antiterror' : 'labor'
  const effectiveVariant = (variant ?? 'intro') as 'intro' | 'primary' | 'repeat'

  const { events, reload: reloadEvents } = useBriefingEvents()
  const { entries, loading, error, reload } = useBriefingJournalEntries(
    effectiveVariant,
    {},
    journalDomain
  )

  const eventType = isFire ? `fire_${effectiveVariant}` as const : isAtz ? `atz_${effectiveVariant}` as const : effectiveVariant

  const introCompleted = useMemo(
    () =>
      events.some((e) => e.briefing_type === (isFire ? 'fire_intro' : isAtz ? 'atz_intro' : 'intro') && (e.status === 'closed' || e.status === 'signed')) ||
      entries.some((j) => j.briefing_type === 'intro'),
    [events, entries, isFire, isAtz]
  )
  const primaryCompleted = useMemo(
    () =>
      events.some((e) => e.briefing_type === (isFire ? 'fire_primary' : isAtz ? 'atz_primary' : 'primary') && (e.status === 'closed' || e.status === 'signed')) ||
      entries.some((j) => j.briefing_type === 'primary'),
    [events, entries, isFire, isAtz]
  )

  const gatedEvents = useMemo(() => {
    if (!isFire && !isAtz) return events
    return events.filter((e) => {
      if (e.briefing_type === 'fire_intro' || e.briefing_type === 'atz_intro') return true
      if (e.briefing_type === 'fire_primary' || e.briefing_type === 'atz_primary') return introCompleted
      if (e.briefing_type === 'fire_repeat' || e.briefing_type === 'atz_repeat') return primaryCompleted
      return true
    })
  }, [events, isFire, isAtz, introCompleted, primaryCompleted])

  const signableEvent = useMemo(() => {
    if (!isValid) return null
    const now = new Date()
    return gatedEvents.find(
      (e) => e.briefing_type === eventType && e.status === 'assigned' && new Date(e.scheduled_at) <= now
    ) ?? null
  }, [isValid, gatedEvents, eventType])

  const columns = useMemo(() =>
    effectiveVariant === 'intro'
      ? getIntroColumns()
      : effectiveVariant === 'primary'
        ? getPrimaryColumns()
        : getRepeatColumns(),
  [effectiveVariant])

  const signatureText = SIGNATURE_TEXTS_OT[effectiveVariant]
  const signatureTextPb = SIGNATURE_TEXTS_PB[effectiveVariant]
  const signatureTextAtz = SIGNATURE_TEXTS_ATZ[effectiveVariant]
  const displaySignatureText = isFire ? signatureTextPb : isAtz ? signatureTextAtz : signatureText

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
      const data = await signBriefingEvent(signableEvent.id, displaySignatureText)
      if (data?.ok === false) throw new Error(data.error || data.where || 'Ошибка подписания')
      setSignModalOpen(false)
      await Promise.all([reload(), reloadEvents()])
    } catch (err: unknown) {
      setSignError(err instanceof Error ? err.message : 'Ошибка подписания')
    } finally {
      setSigning(false)
    }
  }

  if (!isValid) {
    navigate('/Employee/journal', { replace: true })
    return null
  }

  const title = getJournalVariantTitle(domain as 'fire' | 'labor' | 'antiterror', effectiveVariant)

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
      <Card padding="md">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenSignModal}
            disabled={!signableEvent || signing}
            title={!signableEvent ? 'Нет назначенного инструктажа этого типа или дата ещё не наступила' : undefined}
          >
            {signing ? 'Подписание...' : 'Отметиться в журнале'}
          </Button>
          {signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Назначено на {formatDate(signableEvent.scheduled_at)}
            </span>
          )}
          {gatedEvents.some((e) => e.briefing_type === eventType) && !signableEvent && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Инструктаж уже подписан или дата проведения ещё не наступила
            </span>
          )}
        </div>
      </Card>

      <BriefingJournalTable
        title={title}
        type={effectiveVariant as BriefingType}
        columns={columns}
        entries={entries}
        loading={loading}
        error={error}
        onBack={handleBack}
      />

      <Modal
        isOpen={signModalOpen}
        onClose={() => !signing && setSignModalOpen(false)}
        title={`Подписание ${effectiveVariant === 'intro' ? 'вводного' : effectiveVariant === 'primary' ? 'первичного' : 'повторного'} инструктажа`}
        size="md"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 p-4">
            <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
              {displaySignatureText}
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
