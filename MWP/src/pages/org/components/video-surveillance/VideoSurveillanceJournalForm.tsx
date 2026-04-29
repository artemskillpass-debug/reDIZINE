/**
 * Форма шапки журнала ТО видеонаблюдения
 */
import VideoSurveillanceJournalHeader from './VideoSurveillanceJournalHeader'
import VideoSurveillanceFieldsGrid from './VideoSurveillanceFieldsGrid'
import type { JournalFormKey } from '@/shared/api/videoSurveillanceJournal'

type Props = {
  form: Record<JournalFormKey, string>
  onFieldChange: (key: JournalFormKey, value: string) => void
}

export default function VideoSurveillanceJournalForm({ form, onFieldChange }: Props) {
  return (
    <div className="space-y-6 print:space-y-4">
      <VideoSurveillanceJournalHeader />
      <VideoSurveillanceFieldsGrid form={form} onFieldChange={onFieldChange} />
    </div>
  )
}
