/**
 * Сетка полей шапки журнала (1–9) в 2 колонки
 */
import type { JournalFormKey } from '@/shared/api/videoSurveillanceJournal'

const FIELDS: Array<{ key: JournalFormKey; label: string }> = [
  { key: 'objectName',          label: '1. Наименование объекта и местонахождение (адрес, телефон)' },
  { key: 'systemsList',         label: '2. Перечень систем' },
  { key: 'contractNumber',      label: '3. Номер договора, дата его заключения' },
  { key: 'annualCost',          label: '4. Годовая стоимость работ' },
  { key: 'customerBankDetails', label: '5. Банковские реквизиты заказчика' },
  { key: 'executorBankDetails', label: '6. Банковские реквизиты исполнителя' },
  { key: 'responsiblePerson',   label: '7. Должность, ФИО ответственного за эксплуатацию систем' },
  { key: 'orderNumber',         label: '8. Номер приказа и дата, ФИО лиц исполнителя, осуществляющих тех. обслуживание' },
  { key: 'executorPersons',     label: '9. Должность, ФИО лиц исполнителя, осуществляющих тех. обслуживание' },
]

type Props = {
  form: Record<JournalFormKey, string>
  onFieldChange: (key: JournalFormKey, value: string) => void
}

function renderField(
  { key, label }: (typeof FIELDS)[0],
  form: Record<JournalFormKey, string>,
  onFieldChange: Props['onFieldChange']
) {
  return (
    <div
      key={key}
      className="flex flex-col gap-0.5 border-b border-gray-400 dark:border-gray-500 pb-1 print:border-gray-800"
    >
      <label className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 print:text-black">
        {label}
      </label>
      <input
        type="text"
        value={form[key] ?? ''}
        onChange={(e) => onFieldChange(key, e.target.value)}
        className="w-full bg-transparent border-0 rounded-none pl-0 py-1 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-0 focus:outline-none print:text-black"
        aria-label={label}
      />
      <div className="h-px bg-gray-400 dark:bg-gray-500 print:bg-gray-800" />
    </div>
  )
}

export default function VideoSurveillanceFieldsGrid({ form, onFieldChange }: Props) {
  const leftCol = FIELDS.slice(0, 5)
  const rightCol = FIELDS.slice(5, 9)

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
      <div className="space-y-4">{leftCol.map((f) => renderField(f, form, onFieldChange))}</div>
      <div className="space-y-4">{rightCol.map((f) => renderField(f, form, onFieldChange))}</div>
    </div>
  )
}
