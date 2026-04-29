/**
 * Страница выбора категории журналов (employee).
 * Уровень 1: список категорий — такой же UI как в org-admin вкладке «Журналы».
 */
import { useNavigate } from 'react-router-dom'
import { JournalsListItem } from '@/shared/components/JournalsListItem'
import {
  JOURNAL_CATEGORIES,
  JOURNALS_BY_CATEGORY,
  isJournalCategoryKey,
} from '@/shared/config/journalCategories'

export default function JournalSelection() {
  const navigate = useNavigate()

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto space-y-6">
      <h1 className="h2 mb-2">Журналы</h1>
      <p className="text-gray-600 dark:text-gray-400 mb-6">
        Выберите категорию журналов инструктажей
      </p>
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/50 overflow-hidden">
        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {JOURNAL_CATEGORIES.map((cat) => {
            const journalCount = cat.key === 'fire' ? 1 : JOURNALS_BY_CATEGORY[cat.key].length
            return (
              <JournalsListItem
                key={cat.key}
                icon={cat.icon}
                iconBgClassName={
                  cat.key === 'fire'
                    ? 'bg-orange-100 dark:bg-orange-900/30'
                    : cat.key === 'labor'
                      ? 'bg-primary/10 dark:bg-primary/20'
                      : 'bg-blue-100 dark:bg-blue-900/30'
                }
                title={cat.title}
                description={cat.description}
                badges={[{ label: `Журналов: ${journalCount}` }]}
                onOpen={() => {
                  if (isJournalCategoryKey(cat.key)) {
                    navigate(`/Employee/journal/${cat.key}`)
                  }
                }}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
