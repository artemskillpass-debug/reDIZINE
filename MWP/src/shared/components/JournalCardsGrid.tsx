/**
 * Общая сетка карточек журналов (employee и org-admin).
 * Использует единый справочник из shared/config/journals.
 */
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import type { JournalConfig } from '@/shared/config/journals'

export type JournalMetrics = {
  totalEntries: number
  employeesCount: number
  fillPercent?: number
}

type Props = {
  journals: JournalConfig[]
  onOpen: (journalId: string) => void
  /** Метрики по журналу (для org-admin): id -> metrics */
  metrics?: Record<string, JournalMetrics>
  openLabel?: string
}

export function JournalCardsGrid({
  journals,
  onOpen,
  metrics = {},
  openLabel = 'Открыть',
}: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {journals.map((journal) => {
        const m = metrics[journal.id]
        return (
          <Card
            key={journal.id}
            padding="md"
            hover
            className="flex flex-col"
          >
            <h2 className="text-lg font-semibold mb-2 text-gray-900 dark:text-white">
              {journal.title}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 flex-1">
              {journal.description}
            </p>
            {journal.periodicity && (
              <p className="text-xs text-gray-500 dark:text-gray-500 mb-2">
                {journal.periodicity}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {m && (
                <div className="flex flex-wrap gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <span>Записей: {m.totalEntries}</span>
                  <span>Сотрудников: {m.employeesCount}</span>
                  {m.fillPercent != null && (
                    <span>Заполнение: {m.fillPercent}%</span>
                  )}
                </div>
              )}
              <Button
                variant="primary"
                size="sm"
                className="shrink-0"
                onClick={() => onOpen(journal.id)}
              >
                {openLabel}
              </Button>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
