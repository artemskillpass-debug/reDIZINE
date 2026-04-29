/**
 * Форма паспорта огнетушителя (поля 1–8) с заголовком
 */
import { PassportHeader, PassportFieldsGrid } from './index'

type Props = {
  form: Record<string, string>
  onFieldChange: (key: string, value: string) => void
}

export default function ExtinguisherPassportForm({ form, onFieldChange }: Props) {
  return (
    <div className="space-y-6 print:space-y-4">
      <PassportHeader />
      <PassportFieldsGrid form={form} onFieldChange={onFieldChange} />
    </div>
  )
}
