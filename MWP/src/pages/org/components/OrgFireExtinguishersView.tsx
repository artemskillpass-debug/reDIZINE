/**
 * Страница «Журнал учета огнетушителей» с категориями
 * 2 колонки: сайдбар категорий | паспорт + таблица ТО
 */
import React, { useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import {
  ExtinguisherCategoriesSidebar,
  ExtinguisherPassportForm,
  ExtinguisherServiceTable,
} from './extinguisher'
import {
  fetchExtinguisherCategories,
  createExtinguisherCategory,
  updateExtinguisherCategory,
  deleteExtinguisherCategory,
  fetchExtinguisherPassport,
  upsertExtinguisherPassport,
  toFormFields,
} from '@/shared/api/extinguisherJournal'
import type { ExtinguisherCategory, ExtinguisherPassport } from '@/shared/api/extinguisherJournal'

type Props = {
  organizationId: string | null
  onBack: () => void
}

export function OrgFireExtinguishersView({ organizationId, onBack }: Props) {
  const navigate = useNavigate()
  const { categoryId } = useParams<{ categoryId?: string }>()
  const tableRef = useRef<HTMLDivElement>(null)

  const [categories, setCategories] = useState<ExtinguisherCategory[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [passport, setPassport] = useState<ExtinguisherPassport | null>(null)
  const [passportLoading, setPassportLoading] = useState(false)
  const [form, setForm] = useState<Record<string, string>>(toFormFields(null))
  const [saving, setSaving] = useState(false)

  const loadCategories = useCallback(async () => {
    if (!organizationId) return
    setCategoriesLoading(true)
    try {
      const data = await fetchExtinguisherCategories(organizationId)
      setCategories(data)
      if (data.length > 0 && !categoryId) {
        navigate(`/org/journals/fire/extinguishers/${data[0].id}`, { replace: true })
        return
      }
    } catch (e) {
      console.error(e)
      setCategories([])
    } finally {
      setCategoriesLoading(false)
    }
  }, [organizationId, categoryId, navigate])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  useEffect(() => {
    if (categoryId && categories.length > 0 && !categories.find((c) => c.id === categoryId)) {
      navigate(`/org/journals/fire/extinguishers/${categories[0].id}`, { replace: true })
    }
  }, [categoryId, categories, navigate])

  useEffect(() => {
    if (!categoryId || !organizationId) {
      setPassport(null)
      setForm(toFormFields(null))
      return
    }
    setPassportLoading(true)
    ;(async () => {
      try {
        const p = await fetchExtinguisherPassport(categoryId)
        setPassport(p)
        setForm(toFormFields(p))
      } catch (e) {
        console.error(e)
        setPassport(null)
        setForm(toFormFields(null))
      } finally {
        setPassportLoading(false)
      }
    })()
  }, [categoryId, organizationId])

  const updateField = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSavePassport = async () => {
    if (!categoryId || !organizationId) return
    setSaving(true)
    try {
      const p = await upsertExtinguisherPassport(form, categoryId, organizationId, passport?.id)
      setPassport(p)
    } catch (e) {
      console.error(e)
      alert('Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const handleAddCategory = async (title: string, description?: string) => {
    if (!organizationId) return
    const c = await createExtinguisherCategory(organizationId, title, description)
    setCategories((prev) => [...prev, c])
    navigate(`/org/journals/fire/extinguishers/${c.id}`)
  }

  const handleRenameCategory = async (id: string, title: string) => {
    const c = await updateExtinguisherCategory(id, { title })
    setCategories((prev) => prev.map((x) => (x.id === id ? c : x)))
  }

  const handleDeleteCategory = async (id: string) => {
    await deleteExtinguisherCategory(id)
    setCategories((prev) => prev.filter((c) => c.id !== id))
    if (categoryId === id) {
      const rest = categories.filter((c) => c.id !== id)
      if (rest.length > 0) {
        navigate(`/org/journals/fire/extinguishers/${rest[0].id}`, { replace: true })
      } else {
        navigate('/org/journals/fire/extinguishers', { replace: true })
      }
    }
  }

  return (
    <div className="extinguisher-passport space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <Button variant="ghost" size="sm" onClick={onBack}>
          ← Назад к списку журналов
        </Button>
        <div className="flex gap-2">
          {categoryId && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleSavePassport}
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
          <ExtinguisherCategoriesSidebar
            categories={categories}
            activeId={categoryId ?? null}
            onSelect={(id) => navigate(`/org/journals/fire/extinguishers/${id}`)}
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
              {passportLoading ? (
                <div className="py-12 text-center text-gray-500 dark:text-gray-400">
                  Загрузка паспорта...
                </div>
              ) : (
                <>
                  <ExtinguisherPassportForm form={form} onFieldChange={updateField} />
                  {organizationId && (
                    <ExtinguisherServiceTable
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
