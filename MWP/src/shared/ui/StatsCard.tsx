import { ReactNode } from 'react'
import clsx from 'clsx'

interface StatsCardProps {
  title: string
  value: string | number
  change?: {
    value: string | number
    isPositive: boolean
    period?: string
  }
  icon?: ReactNode
  className?: string
}

export default function StatsCard({
  title,
  value,
  change,
  icon,
  className,
}: StatsCardProps) {
  return (
    <div
      className={clsx(
        'bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700',
        'shadow-soft hover:shadow-medium transition-shadow duration-200',
        className
      )}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
            {title}
          </p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
        </div>
        {icon && (
          <div className="ml-4 p-3 bg-primary/10 dark:bg-primary/20 rounded-lg">
            {icon}
          </div>
        )}
      </div>
      {change && (
        <div className="flex items-center">
          <span
            className={clsx(
              'text-sm font-medium',
              change.isPositive
                ? 'text-green-600 dark:text-green-400'
                : 'text-red-600 dark:text-red-400'
            )}
          >
            {change.isPositive ? '+' : ''}
            {typeof change.value === 'number'
              ? change.value.toLocaleString()
              : change.value}
            {change.period && ` ${change.period}`}
          </span>
        </div>
      )}
    </div>
  )
}












































