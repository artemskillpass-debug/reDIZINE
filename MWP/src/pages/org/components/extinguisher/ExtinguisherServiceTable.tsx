/**
 * Таблица «Результаты технического обслуживания огнетушителя»
 * Полный CRUD: загрузка, добавление, редактирование, удаление записей.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import ServiceEntryModal from './ServiceEntryModal'
import {
  createServiceEntry,
  deleteServiceEntry,
  fetchServiceEntries,
  updateServiceEntry,
} from '@/shared/api/extinguisherJournal'
import type {
  ExtinguisherServiceEntry,
  ServiceEntryForm,
} from '@/shared/api/extinguisherJournal'

const TABLE_HEADERS = [
  'Дата и вид проведенного технического обслуживания',
  'Внешний вид и состояние узлов огнетушителя',
  'Полная масса огнетушителя',
  'Давление (при наличии индикатора давления) или масса газового баллона',
  'Состояние ходовой части передвижения огнетушителя',
  'Принятые меры по устранению отмеченных недостатков',
  'Должность, фамилия, инициалы и подпись ответственного лица',
]

type Props = {
  categoryId: string
  orgId: string
  tableRef?: React.RefObject<HTMLDivElement | null>
}

export default function ExtinguisherServiceTable({ categoryId, orgId, tableRef }: Props) {
  const internalRef = useRef<HTMLDivElement>(null)
  const ref = tableRef ?? internalRef

  const [entries, setEntries] = useState<ExtinguisherServiceEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Модалка добавления/редактирования
  const [modalOpen, setModalOpen] = useState(false)
  const [editEntry, setEditEntry] = useState<ExtinguisherServiceEntry | null>(null)

  // Модалка удаления
  const [deleteTarget, setDeleteTarget] = useState<ExtinguisherServiceEntry | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Дропдаун «...» для строки
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await fetchServiceEntries(categoryId)
      setEntries(data)
    } catch (e: any) {
      setLoadError(e?.message ?? 'Ошибка загрузки')
    } finally {
      setLoading(false)
    }
  }, [categoryId])

  useEffect(() => {
    load()
  }, [load])

  // Закрыть меню при клике вне
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSave = async (form: ServiceEntryForm) => {
    if (editEntry) {
      const updated = await updateServiceEntry(editEntry.id, form)
      setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
    } else {
      const created = await createServiceEntry(orgId, categoryId, form)
      setEntries((prev) => [created, ...prev])
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteServiceEntry(deleteTarget.id)
      setEntries((prev) => prev.filter((e) => e.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch (e: any) {
      alert(e?.message ?? 'Ошибка удаления')
    } finally {
      setDeleting(false)
    }
  }

  const openAdd = () => {
    setEditEntry(null)
    setModalOpen(true)
  }

  const openEdit = (entry: ExtinguisherServiceEntry) => {
    setEditEntry(entry)
    setOpenMenuId(null)
    setModalOpen(true)
  }

  const formatDate = (iso: string) => {
    if (!iso) return ''
    const [y, m, d] = iso.split('-')
    return `${d}.${m}.${y}`
  }

  const cellValue = (entry: ExtinguisherServiceEntry, col: number): string => {
    switch (col) {
      case 0:
        return [formatDate(entry.service_date), entry.service_type].filter(Boolean).join(' — ')
      case 1:
        return entry.appearance ?? ''
      case 2:
        return entry.mass ?? ''
      case 3:
        return entry.pressure_or_gas_mass ?? ''
      case 4:
        return entry.chassis_state ?? ''
      case 5:
        return entry.actions_taken ?? ''
      case 6:
        return entry.responsible ?? ''
      default:
        return ''
    }
  }

  return (
    <div className="mt-6 print:mt-4">
      {/* Заголовок секции + кнопка добавления */}
      <div className="service-table-add-btn flex items-center justify-between mb-2 print:hidden">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Результаты технического обслуживания
        </h3>
        <Button variant="outline" size="sm" onClick={openAdd} disabled={!orgId}>
          <Plus className="h-4 w-4 mr-1 inline" />
          Добавить запись
        </Button>
      </div>

      {/* Состояния загрузки / ошибки */}
      {loading && (
        <div className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
          Загрузка записей ТО...
        </div>
      )}
      {!loading && loadError && (
        <div className="py-6 text-center text-sm text-red-600 dark:text-red-400">
          {loadError}
        </div>
      )}

      {/* Таблица */}
      {!loading && !loadError && (
        <div ref={ref} className="overflow-x-auto -mx-px">
          <table
            className="w-full min-w-[700px] border-collapse text-[11px] sm:text-xs print:text-[10px] print:min-w-0"
            style={{ fontSize: '11px' }}
          >
            <thead className="sticky top-0 z-10">
              <tr>
                <th
                  colSpan={TABLE_HEADERS.length + 1}
                  className="border border-gray-300 dark:border-white/10 bg-white/5 dark:bg-gray-700/50 px-3 py-2 text-center font-semibold text-gray-900 dark:text-white print:bg-gray-100 print:border-gray-700 print:text-black"
                >
                  Результаты технического обслуживания огнетушителя
                </th>
              </tr>
              <tr>
                {TABLE_HEADERS.map((h, i) => (
                  <th
                    key={i}
                    className="border border-gray-300 dark:border-white/10 bg-white/5 dark:bg-gray-700/50 px-2 py-1.5 text-left font-medium text-gray-800 dark:text-gray-200 whitespace-normal break-words min-w-[100px] print:bg-gray-100 print:border-gray-700 print:text-black"
                  >
                    {h}
                  </th>
                ))}
                {/* Колонка действий — скрыта при печати */}
                <th className="service-table-actions-col border border-gray-300 dark:border-white/10 bg-white/5 dark:bg-gray-700/50 px-2 py-1.5 w-10 print:hidden" />
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td
                    colSpan={TABLE_HEADERS.length + 1}
                    className="service-table-empty border border-gray-300 dark:border-white/10 px-4 py-8 text-center text-gray-500 dark:text-gray-400 text-sm print:hidden"
                  >
                    Нет записей ТО. Нажмите «+ Добавить запись» чтобы создать первую.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="h-[40px] sm:h-[44px] print:h-[48px] hover:bg-gray-50 dark:hover:bg-gray-700/20 transition-colors"
                  >
                    {TABLE_HEADERS.map((_, colIndex) => (
                      <td
                        key={colIndex}
                        className="border border-gray-300 dark:border-white/10 px-2 py-1.5 text-gray-900 dark:text-white min-h-[40px] print:border-gray-700 print:text-black"
                      >
                        {cellValue(entry, colIndex) || '\u00A0'}
                      </td>
                    ))}

                    {/* Меню действий — скрыто при печати */}
                    <td className="service-table-actions-col border border-gray-300 dark:border-white/10 px-1 py-1 text-center relative print:hidden">
                      <div className="relative inline-block" ref={openMenuId === entry.id ? menuRef : undefined}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId((prev) => (prev === entry.id ? null : entry.id))
                          }
                          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
                          title="Действия"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {openMenuId === entry.id && (
                          <div className="absolute right-0 top-7 z-50 w-36 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-lg py-1">
                            <button
                              type="button"
                              onClick={() => openEdit(entry)}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Редактировать
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                setDeleteTarget(entry)
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Удалить
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Модалка добавления/редактирования */}
      <ServiceEntryModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        entry={editEntry}
      />

      {/* Модалка подтверждения удаления */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Удалить запись ТО?"
      >
        <p className="text-gray-600 dark:text-gray-400">
          Запись от{' '}
          <strong>{deleteTarget ? formatDate(deleteTarget.service_date) : ''}</strong> будет
          удалена безвозвратно.
        </p>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
          >
            Отмена
          </Button>
          <Button
            variant="ghost"
            onClick={handleDelete}
            isLoading={deleting}
            className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            Удалить
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
