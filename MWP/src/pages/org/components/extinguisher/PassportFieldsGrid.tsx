/**
 * Сетка полей 1–8 в 2 колонки (как в бумажном бланке)
 */
import { Calendar } from 'lucide-react'

const PASSPORT_FIELDS: Array<{ key: string; label: string; type: 'text' | 'date' }> = [
  { key: 'number', label: '1. Номер, присвоенный огнетушителю', type: 'text' },
  { key: 'dateCommissioning', label: '2. Дата введения огнетушителя в эксплуатацию', type: 'date' },
  { key: 'location', label: '3. Место установки огнетушителя', type: 'text' },
  { key: 'typeBrand', label: '4. Тип, марка огнетушителя', type: 'text' },
  { key: 'manufacturer', label: '5. Завод-изготовитель огнетушителя', type: 'text' },
  { key: 'factoryNumber', label: '6. Заводской номер', type: 'text' },
  { key: 'dateManufacture', label: '7. Дата изготовления огнетушителя', type: 'date' },
  { key: 'otvBrand', label: '8. Марка (концентрация) заряженного ОТВ', type: 'text' },
]

type Props = {
  form: Record<string, string>
  onFieldChange: (key: string, value: string) => void
}

export default function PassportFieldsGrid({ form, onFieldChange }: Props) {
  const leftCol = PASSPORT_FIELDS.slice(0, 4)
  const rightCol = PASSPORT_FIELDS.slice(4, 8)

  const renderField = ({ key, label, type }: (typeof PASSPORT_FIELDS)[0]) => {
    const isDate = type === 'date'
    return (
      <div
        key={key}
        className="flex flex-col gap-0.5 border-b border-gray-400 dark:border-gray-500 pb-1 print:border-gray-800"
      >
        <label className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 print:text-black">
          {label}
        </label>
        <div className="relative flex items-center">
          <input
            type={isDate ? 'date' : 'text'}
            value={form[key] ?? ''}
            onChange={(e) => onFieldChange(key, e.target.value)}
            placeholder={isDate ? 'дд.мм.гггг' : ''}
            className="w-full bg-transparent border-0 border-b-0 rounded-none pl-0 pr-7 py-1 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-0 focus:outline-none print:text-black"
            aria-label={label}
          />
          {isDate && (
            <Calendar
              className="absolute right-0 h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500 pointer-events-none print:text-gray-700"
              aria-hidden
            />
          )}
        </div>
        <div className="h-px bg-gray-400 dark:bg-gray-500 print:bg-gray-800" />
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
      <div className="space-y-4">{leftCol.map(renderField)}</div>
      <div className="space-y-4">{rightCol.map(renderField)}</div>
    </div>
  )
}
