/**
 * Ячейка таблицы журнала с длинным текстом: ограничение по высоте (line-clamp),
 * кнопка «Подробнее» открывает модалку с полным текстом.
 */
import { useState } from 'react'
import Modal from '@/shared/ui/Modal'
import Button from '@/shared/ui/Button'

const MAX_CHARS_PREVIEW = 80
const MAX_LINES = 3

type Props = {
  text: string | null | undefined
  /** Подпись для модалки */
  title?: string
  maxLines?: number
  className?: string
}

export function JournalTableCellLongText({
  text,
  title = 'Полный текст',
  maxLines = MAX_LINES,
  className = '',
}: Props) {
  const [open, setOpen] = useState(false)
  const value = (text ?? '').trim() || '—'
  const isLong = value !== '—' && value.length > MAX_CHARS_PREVIEW

  if (!isLong) {
    return <span className={className}>{value}</span>
  }

  return (
    <>
      <div className={`journal-table-cell-clamp text-sm ${className}`} style={{ WebkitLineClamp: maxLines }}>
        {value}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="mt-1 text-primary text-xs p-0 h-auto min-h-0 font-normal"
        onClick={() => setOpen(true)}
      >
        Подробнее
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={title} size="md">
        <p className="whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-300">{value}</p>
      </Modal>
    </>
  )
}
