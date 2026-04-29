/**
 * Уровень 2: журналы внутри выбранной категории (employee).
 * ПБ и ОТ — по 3 карточки (Вводный, Первичный, Повторный) со ссылками на /Employee/journal/:domain/:variant.
 * categoryKeyFromRoute — при переходе по /journal/fire или /journal/labor (явные маршруты).
 */
import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import { JournalsListItem } from '@/shared/components/JournalsListItem'
import {
  JOURNAL_CATEGORIES,
  JOURNALS_BY_CATEGORY,
  isJournalCategoryKey,
} from '@/shared/config/journalCategories'
import type { JournalVariantConfig } from '@/shared/config/journalVariants'
import type { JournalCategoryKey } from '@/shared/config/journalCategories'
import { useEmployeeJournalCounts } from '@/hooks/useEmployeeJournalCounts'

type Props = {
  /** При явном маршруте /journal/fire или /journal/labor */
  categoryKeyFromRoute?: JournalCategoryKey
}

export default function JournalCategoryView({ categoryKeyFromRoute }: Props) {
  const navigate = useNavigate()
  const { category: categoryParam } = useParams<{ category: string }>()
  const { counts } = useEmployeeJournalCounts()

  const category = categoryKeyFromRoute ?? categoryParam ?? null
  const categoryKey = category && isJournalCategoryKey(category) ? category : null
  const categoryMeta = categoryKey ? JOURNAL_CATEGORIES.find((c) => c.key === categoryKey) : null
  const journalsForCategory: JournalVariantConfig[] = categoryKey ? JOURNALS_BY_CATEGORY[categoryKey] : []

  const handleBack = () => navigate('/Employee/journal')

  // Обратная совместимость: /Employee/journal/intro и /Employee/journal/workplace → редирект на labor/:variant
  useEffect(() => {
    if (category === 'intro' || category === 'workplace') {
      navigate(`/Employee/journal/labor/${category}`, { replace: true })
    }
  }, [category, navigate])

  if (category === 'intro' || category === 'workplace') {
    return null
  }

  if (!categoryKey || !categoryMeta) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Button variant="ghost" size="sm" onClick={handleBack}>
          ← Назад
        </Button>
        <p className="mt-4 text-gray-600 dark:text-gray-400">Категория не найдена</p>
      </div>
    )
  }

  const categoryTitle = categoryMeta.title

  if (journalsForCategory.length === 0) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="ghost" size="sm" onClick={handleBack}>
            ← Назад
          </Button>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Журналы → {categoryTitle}
        </h2>
        <Card padding="lg" className="text-center py-12">
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Журналы в этой категории скоро появятся
          </p>
          <Button variant="outline" onClick={handleBack}>
            Назад
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="sm" onClick={handleBack}>
          ← Назад
        </Button>
      </div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
        Журналы → {categoryTitle}
      </h2>
      <p className="text-gray-600 dark:text-gray-400">
        Выберите журнал инструктажей для просмотра записей
      </p>
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/50 overflow-hidden">
        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {journalsForCategory.map((journal) => (
            <JournalsListItem
              key={journal.slotId}
              icon={
                <span className="text-2xl" role="img" aria-hidden>
                  {journal.domain === 'fire' ? '🔥' : journal.domain === 'antiterror' ? '🛡️' : '📋'}
                </span>
              }
              iconBgClassName="bg-primary/10 dark:bg-primary/20"
              title={journal.title}
              description=""
              badges={[{ label: `Записей: ${counts[journal.slotId] ?? 0}` }]}
              onOpen={() => {
                const path = journal.employeePath
                if (import.meta.env.DEV) console.log('[JournalCategoryView] Открыть →', path)
                navigate(path)
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
