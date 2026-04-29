/**
 * Модальное окно добавления / редактирования записи ТО видеонаблюдения
 */
import { useEffect, useState } from 'react'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import type { VideoSurveillanceEntry, VideoSurveillanceEntryForm } from '@/shared/api/videoSurveillanceJournal'
import { emptyEntryForm } from '@/shared/api/videoSurveillanceJournal'

type Props = {
  isOpen: boolean
  onClose: () => void
  onSave: (form: VideoSurveillanceEntryForm) => Promise<void>
  entry?: VideoSurveillanceEntry | null
}

const FIELDS: Array<{
  key: keyof VideoSurveillanceEntryForm
  label: string
  type?: 'date' | 'text'
  required?: boolean
  placeholder?: string
}> = [
  {
    key: 'work_date',
    label: 'Дата выполнения работ',
    type: 'date',
    required: true,
  },
  {
    key: 'system_types',
    label: 'Типы систем, тех.средств, узлов, элементов',
    placeholder: 'Напр.: камеры, видеорегистраторы, кабельные линии',
  },
  {
    key: 'work_description',
    label: 'Описание выполненных работ, заключение о техническом состоянии',
    placeholder: 'Перечень работ и вывод о состоянии оборудования',
  },
  {
    key: 'replaced_items',
    label: 'Наименование и количество замененных тех.средств, узлов, элементов',
    placeholder: 'Напр.: камера IP 2 шт., кабель UTP 10 м',
  },
  {
    key: 'executor_signature',
    label: 'Подпись исполнителя',
    placeholder: 'Должность, Фамилия И.О.',
  },
  {
    key: 'customer_signature',
    label: 'Подпись заказчика',
    placeholder: 'Должность, Фамилия И.О.',
  },
]

export default function VideoSurveillanceEntryModal({ isOpen, onClose, onSave, entry }: Props) {
  const [form, setForm] = useState<VideoSurveillanceEntryForm>(emptyEntryForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setError(null)
      if (entry) {
        setForm({
          work_date: entry.work_date ?? '',
          system_types: entry.system_types ?? '',
          work_description: entry.work_description ?? '',
          replaced_items: entry.replaced_items ?? '',
          executor_signature: entry.executor_signature ?? '',
          customer_signature: entry.customer_signature ?? '',
        })
      } else {
        setForm(emptyEntryForm())
      }
    }
  }, [isOpen, entry])

  const set = (key: keyof VideoSurveillanceEntryForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    if (!form.work_date) {
      setError('Заполните дату выполнения работ')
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
      title={entry ? 'Редактировать запись' : 'Добавить запись'}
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
