/**
 * Модальное окно добавления / редактирования записи ТО огнетушителя
 */
import { useEffect, useState } from 'react'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import type {
  ExtinguisherServiceEntry,
  ServiceEntryForm,
} from '@/shared/api/extinguisherJournal'
import { emptyServiceEntryForm } from '@/shared/api/extinguisherJournal'

type Props = {
  isOpen: boolean
  onClose: () => void
  onSave: (form: ServiceEntryForm) => Promise<void>
  entry?: ExtinguisherServiceEntry | null
}

const FIELDS: Array<{
  key: keyof ServiceEntryForm
  label: string
  type?: 'date' | 'text'
  required?: boolean
  placeholder?: string
}> = [
  {
    key: 'service_date',
    label: 'Дата',
    type: 'date',
    required: true,
  },
  {
    key: 'service_type',
    label: 'Вид ТО (необязательно)',
    placeholder: 'Напр.: первичная проверка, перезарядка...',
  },
  {
    key: 'appearance',
    label: 'Внешний вид и состояние узлов огнетушителя',
    placeholder: 'Удовлетворительное / описание',
  },
  {
    key: 'mass',
    label: 'Полная масса огнетушителя',
    placeholder: 'кг',
  },
  {
    key: 'pressure_or_gas_mass',
    label: 'Давление / масса газового баллона',
    placeholder: 'МПа или кг',
  },
  {
    key: 'chassis_state',
    label: 'Состояние ходовой части / передвижения',
    placeholder: 'Удовлетворительное / н/п',
  },
  {
    key: 'actions_taken',
    label: 'Принятые меры по устранению недостатков',
    placeholder: 'Нет / описание',
  },
  {
    key: 'responsible',
    label: 'Должность, ФИО, инициалы и подпись ответственного',
    placeholder: 'Должность Фамилия И.О.',
  },
]

export default function ServiceEntryModal({ isOpen, onClose, onSave, entry }: Props) {
  const [form, setForm] = useState<ServiceEntryForm>(emptyServiceEntryForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setError(null)
      if (entry) {
        setForm({
          service_date: entry.service_date ?? '',
          service_type: entry.service_type ?? '',
          appearance: entry.appearance ?? '',
          mass: entry.mass ?? '',
          pressure_or_gas_mass: entry.pressure_or_gas_mass ?? '',
          chassis_state: entry.chassis_state ?? '',
          actions_taken: entry.actions_taken ?? '',
          responsible: entry.responsible ?? '',
        })
      } else {
        setForm(emptyServiceEntryForm())
      }
    }
  }, [isOpen, entry])

  const set = (key: keyof ServiceEntryForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    if (!form.service_date) {
      setError('Заполните дату ТО')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave(form)
      onClose()
    } catch (e: any) {
      setError(e?.message ?? 'Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const handleClose = () => {
    if (!saving) onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={entry ? 'Редактировать запись ТО' : 'Добавить запись ТО'}
      size="lg"
    >
      <div className="space-y-4">
        {FIELDS.map(({ key, label, type, required, placeholder }) => (
          <Input
            key={key}
            label={label}
            type={type ?? 'text'}
            value={form[key]}
            onChange={(e) => set(key, e.target.value)}
            placeholder={placeholder}
            required={required}
          />
        ))}
        {error && (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        )}
      </div>
      <ModalFooter>
        <Button variant="ghost" onClick={handleClose} disabled={saving}>
          Отмена
        </Button>
        <Button onClick={handleSave} isLoading={saving} disabled={saving}>
          {entry ? 'Сохранить' : 'Добавить'}
        </Button>
      </ModalFooter>
    </Modal>
  )
}
