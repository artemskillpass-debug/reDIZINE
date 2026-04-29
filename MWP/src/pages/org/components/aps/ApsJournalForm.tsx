/**
 * Форма шапки журнала ТО АПС
 */
import ApsJournalHeader from './ApsJournalHeader'
import ApsFieldsGrid from './ApsFieldsGrid'
import type { ApsJournalFormKey } from '@/shared/api/apsJournal'

type Props = {
  form: Record<ApsJournalFormKey, string>
  onFieldChange: (key: ApsJournalFormKey, value: string) => void
}

export default function ApsJournalForm({ form, onFieldChange }: Props) {
  return (
    <div className="space-y-6 print:space-y-4">
      <ApsJournalHeader />
      <ApsFieldsGrid form={form} onFieldChange={onFieldChange} />
    </div>
  )
}
