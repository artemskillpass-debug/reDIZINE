/**
 * Журнал ТО систем видеонаблюдения
 * 2 колонки: сайдбар категорий | шапка журнала + таблица ТО
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import {
  VideoSurveillanceCategoriesSidebar,
  VideoSurveillanceJournalForm,
  VideoSurveillanceServiceTable,
} from './video-surveillance'
import {
  fetchVsCategories,
  createVsCategory,
  updateVsCategory,
  deleteVsCategory,
  fetchVsJournal,
  upsertVsJournal,
  toJournalFormFields,
} from '@/shared/api/videoSurveillanceJournal'
import type {
  VideoSurveillanceCategory,
  VideoSurveillanceJournal,
  JournalFormKey,
} from '@/shared/api/videoSurveillanceJournal'

const BASE_PATH = '/org/journals/accounting/video-surveillance'

type Props = {
  organizationId: string | null
  onBack: () => void
}

export function OrgVideoSurveillanceView({ organizationId, onBack }: Props) {
  const navigate = useNavigate()
  const { categoryId } = useParams<{ categoryId?: string }>()
  const tableRef = useRef<HTMLDivElement>(null)

  const [categories, setCategories] = useState<VideoSurveillanceCategory[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [journal, setJournal] = useState<VideoSurveillanceJournal | null>(null)
  const [journalLoading, setJournalLoading] = useState(false)
  const [form, setForm] = useState<Record<JournalFormKey, string>>(toJournalFormFields(null))
  const [saving, setSaving] = useState(false)

  const loadCategories = useCallback(async () => {
    if (!organizationId) return
    setCategoriesLoading(true)
    try {
      const data = await fetchVsCategories(organizationId)
      setCategories(data)
      if (data.length > 0 && !categoryId) {
        navigate(`${BASE_PATH}/${data[0].id}`, { replace: true })
        return
      }
    } catch (e) {
      console.error(e)
      setCategories([])
    } finally {
      setCategoriesLoading(false)
    }
  }, [organizationId, categoryId, navigate])

  useEffect(() => { loadCategories() }, [loadCategories])

  useEffect(() => {
    if (categoryId && categories.length > 0 && !categories.find((c) => c.id === categoryId)) {
      navigate(`${BASE_PATH}/${categories[0].id}`, { replace: true })
    }
  }, [categoryId, categories, navigate])

  useEffect(() => {
    if (!categoryId || !organizationId) {
      setJournal(null)
      setForm(toJournalFormFields(null))
      return
    }
    setJournalLoading(true)
    ;(async () => {
      try {
        const j = await fetchVsJournal(categoryId)
        setJournal(j)
        setForm(toJournalFormFields(j))
      } catch (e) {
        console.error(e)
        setJournal(null)
        setForm(toJournalFormFields(null))
      } finally {
        setJournalLoading(false)
      }
    })()
  }, [categoryId, organizationId])

  const updateField = (key: JournalFormKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!categoryId || !organizationId) return
    setSaving(true)
    try {
      const j = await upsertVsJournal(form, categoryId, organizationId, journal?.id)
      setJournal(j)
    } catch (e) {
      console.error(e)
      alert('Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const handleAddCategory = async (title: string, description?: string) => {
    if (!organizationId) return
    const c = await createVsCategory(organizationId, title, description)
    setCategories((prev) => [...prev, c])
    navigate(`${BASE_PATH}/${c.id}`)
  }

  const handleRenameCategory = async (id: string, title: string) => {
    const c = await updateVsCategory(id, { title })
    setCategories((prev) => prev.map((x) => (x.id === id ? c : x)))
  }

  const handleDeleteCategory = async (id: string) => {
    await deleteVsCategory(id)
    setCategories((prev) => prev.filter((c) => c.id !== id))
    if (categoryId === id) {
      const rest = categories.filter((c) => c.id !== id)
      if (rest.length > 0) {
        navigate(`${BASE_PATH}/${rest[0].id}`, { replace: true })
      } else {
        navigate(BASE_PATH, { replace: true })
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <Button variant="ghost" size="sm" onClick={onBack}>
          ← Назад к списку журналов
        </Button>
        <div className="flex gap-2">
          {categoryId && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleSave}
              disabled={saving || !organizationId}
            >
              {saving ? 'Сохранение...' : 'Сохранить'}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            Скачать / Печать
          </Button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 min-w-0">
        {/* Сайдбар */}
        <aside className="print:hidden">
          <VideoSurveillanceCategoriesSidebar
            categories={categories}
            activeId={categoryId ?? null}
            onSelect={(id) => navigate(`${BASE_PATH}/${id}`)}
            onAdd={handleAddCategory}
            onRename={handleRenameCategory}
            onDelete={handleDeleteCategory}
            loading={categoriesLoading}
          />
        </aside>

        {/* Контент */}
        <div className="flex-1 min-w-0">
          {!categoryId ? (
            <Card className="p-8 text-center text-gray-500 dark:text-gray-400" padding="lg">
              {categoriesLoading ? (
                'Загрузка...'
              ) : categories.length === 0 ? (
                'Создайте первую категорию, нажав «Добавить категорию» слева'
              ) : (
                'Выберите категорию слева'
              )}
            </Card>
          ) : (
            <Card
              className="w-full max-w-[1050px] print:max-w-none print:shadow-none print:border-gray-300"
              padding="lg"
            >
              {journalLoading ? (
                <div className="py-12 text-center text-gray-500 dark:text-gray-400">
                  Загрузка журнала...
                </div>
              ) : (
                <>
                  <VideoSurveillanceJournalForm form={form} onFieldChange={updateField} />
                  {organizationId && (
                    <VideoSurveillanceServiceTable
                      categoryId={categoryId}
                      orgId={organizationId}
                      tableRef={tableRef}
                    />
                  )}
                </>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
