import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import Button from './Button'

export interface ActivityItem {
  id: string
  title: string
  time: string
  icon: ReactNode
}

interface ActivityBlockProps {
  title: string
  subtitle: string
  activities: ActivityItem[]
  onViewAll?: () => void
  viewAllText?: string
  className?: string
  loading?: boolean
  onDelete?: (activityId: string) => void
}

export default function ActivityBlock({
  title,
  subtitle,
  activities,
  onViewAll,
  viewAllText,
  className,
  loading = false,
  onDelete,
}: ActivityBlockProps) {
  const { t } = useTranslation()
  const defaultViewAllText = viewAllText || t('dashboard.superAdmin.recentActivity.viewAll')
  
  return (
    <div
      className={clsx(
        'bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700',
        'shadow-soft',
        className
      )}
    >
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
          {title}
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">{subtitle}</p>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            {t('common.loading')}
          </div>
        ) : activities.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            {t('dashboard.superAdmin.recentActivity.noActivity')}
          </div>
        ) : (
          activities.map((activity) => (
            <div
              key={activity.id}
              className="flex items-start gap-4 pb-4 border-b border-gray-200 dark:border-gray-700 last:border-0 last:pb-0 group"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 dark:bg-primary/20 flex items-center justify-center text-primary">
                {activity.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {activity.title}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {activity.time}
                </p>
              </div>
              {onDelete && (
                <button
                  onClick={() => onDelete(activity.id)}
                  className="flex-shrink-0 w-8 h-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center justify-center text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                  aria-label="Удалить активность"
                  title="Удалить активность"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {onViewAll && activities.length > 0 && (
        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button
            variant="ghost"
            onClick={onViewAll}
            className="w-full text-primary hover:text-primary-dark"
          >
            {defaultViewAllText}
          </Button>
        </div>
      )}
    </div>
  )
}

