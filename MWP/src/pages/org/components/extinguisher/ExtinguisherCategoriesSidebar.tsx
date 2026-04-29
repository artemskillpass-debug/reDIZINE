/**
 * Сайдбар "Категории" для журнала огнетушителей
 */
import { useRef, useState } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import type { ExtinguisherCategory } from '@/shared/api/extinguisherJournal'

const PRESET_NAMES = ['Кухня', 'Склад', 'Офис', 'Коридор', 'Цех', 'Серверная']

type Props = {
  categories: ExtinguisherCategory[]
  activeId: string | null
  onSelect: (id: string) => void
  onAdd: (title: string, description?: string) => Promise<void>
  onRename: (id: string, title: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
  loading?: boolean
}

export default function ExtinguisherCategoriesSidebar({
  categories,
  activeId,
  onSelect,
  onAdd,
  onRename,
  onDelete,
  loading,
}: Props) {
  const [search, setSearch] = useState('')
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [addTitle, setAddTitle] = useState('')
  const [addDesc, setAddDesc] = useState('')
  const [adding, setAdding] = useState(false)
  const [activePreset, setActivePreset] = useState<string | null>(null)
  const titleInputRef = useRef<HTMLInputElement>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editing, setEditing] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const filtered = categories.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase())
  )

  const openAddModal = () => {
    setAddTitle('')
    setAddDesc('')
    setActivePreset(null)
    setAddModalOpen(true)
  }

  const handlePresetClick = (name: string) => {
    setActivePreset(name)
    setAddTitle(name)
    setTimeout(() => titleInputRef.current?.focus(), 0)
  }

  const handleAdd = async () => {
    if (!addTitle.trim()) return
    setAdding(true)
    try {
      await onAdd(addTitle.trim(), addDesc.trim() || undefined)
      setAddModalOpen(false)
      setAddTitle('')
      setAddDesc('')
      setActivePreset(null)
    } catch (e) {
      console.error(e)
      alert('Ошибка при создании категории')
    } finally {
      setAdding(false)
    }
  }

  const handleRename = async () => {
    if (!editId || !editTitle.trim()) return
    setEditing(true)
    try {
      await onRename(editId, editTitle.trim())
      setEditId(null)
      setEditTitle('')
    } catch (e) {
      console.error(e)
      alert('Ошибка при переименовании')
    } finally {
      setEditing(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      await onDelete(deleteId)
      setDeleteId(null)
    } catch (e) {
      console.error(e)
      alert('Ошибка при удалении')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Card className="w-full min-w-[260px] max-w-[300px] shrink-0" padding="md">
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-700 dark:text-gray-300">
          Категории
        </h2>
        <Input
          placeholder="Поиск..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-sm"
        />
        <div className="space-y-1 max-h-[320px] overflow-y-auto">
          {loading ? (
            <div className="text-sm text-gray-500 dark:text-gray-400">Загрузка...</div>
          ) : filtered.length === 0 ? (
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {search ? 'Нет совпадений' : 'Нет категорий'}
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.id}
                className={`
                  group flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm
                  ${activeId === c.id ? 'bg-primary/10 text-primary dark:bg-primary/20' : 'hover:bg-gray-100 dark:hover:bg-gray-700/50'}
                `}
              >
                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  className="flex-1 text-left truncate"
                >
                  {c.title}
                </button>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setEditId(c.id)
                      setEditTitle(c.title)
                    }}
                    className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-600"
                    title="Переименовать"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setDeleteId(c.id)
                    }}
                    className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400"
                    title="Удалить"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={openAddModal}
        >
          <Plus className="h-4 w-4 mr-1 inline" />
          Добавить категорию
        </Button>
      </div>

      {/* Modal: добавить категорию */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => !adding && setAddModalOpen(false)}
        title="Добавить категорию"
      >
        <div className="space-y-4">
          {/* Быстрые шаблоны */}
          <div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">
              Популярные варианты
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_NAMES.map((name) => {
                const exists = categories.some(
                  (c) => c.title.toLowerCase() === name.toLowerCase()
                )
                const isActive = activePreset === name
                return (
                  <button
                    key={name}
                    type="button"
                    disabled={exists}
                    onClick={() => handlePresetClick(name)}
                    className={[
                      'rounded-full px-3 py-1 text-sm font-medium border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-primary/50',
                      exists
                        ? 'border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-600 bg-gray-100 dark:bg-gray-800 cursor-not-allowed opacity-60'
                        : isActive
                        ? 'border-primary bg-primary text-white shadow-sm'
                        : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:border-primary hover:text-primary dark:hover:border-primary dark:hover:text-primary cursor-pointer',
                    ].join(' ')}
                    title={exists ? 'Уже добавлено' : undefined}
                  >
                    {name}
                    {exists && (
                      <span className="ml-1 text-[10px] opacity-70">✓</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <Input
            ref={titleInputRef}
            label="Название"
            placeholder="Например: 1 этаж, Склад"
            value={addTitle}
            onChange={(e) => {
              setAddTitle(e.target.value)
              setActivePreset(
                PRESET_NAMES.includes(e.target.value) ? e.target.value : null
              )
            }}
          />
          <Input
            label="Описание (необязательно)"
            placeholder="Краткое описание"
            value={addDesc}
            onChange={(e) => setAddDesc(e.target.value)}
          />
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => setAddModalOpen(false)} disabled={adding}>
            Отмена
          </Button>
          <Button onClick={handleAdd} disabled={adding || !addTitle.trim()}>
            {adding ? 'Создание...' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Modal: переименовать */}
      <Modal
        isOpen={!!editId}
        onClose={() => !editing && setEditId(null)}
        title="Переименовать категорию"
      >
        <Input
          label="Название"
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
        />
        <ModalFooter>
          <Button variant="ghost" onClick={() => setEditId(null)} disabled={editing}>
            Отмена
          </Button>
          <Button onClick={handleRename} disabled={editing || !editTitle.trim()}>
            {editing ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Modal: удалить */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => !deleting && setDeleteId(null)}
        title="Удалить категорию?"
      >
        <p className="text-gray-600 dark:text-gray-400">
          Паспорт и все записи ТО этой категории будут удалены безвозвратно.
        </p>
        <ModalFooter>
          <Button variant="ghost" onClick={() => setDeleteId(null)} disabled={deleting}>
            Отмена
          </Button>
          <Button
            variant="ghost"
            onClick={handleDelete}
            disabled={deleting}
            className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            {deleting ? 'Удаление...' : 'Удалить'}
          </Button>
        </ModalFooter>
      </Modal>
    </Card>
  )
}
