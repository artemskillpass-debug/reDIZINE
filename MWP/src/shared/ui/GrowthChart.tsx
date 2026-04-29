import { useMemo } from 'react'
import clsx from 'clsx'

interface GrowthChartData {
  month: string
  value: number
  isHighlighted?: boolean
}

interface GrowthChartProps {
  title: string
  subtitle: string
  data: GrowthChartData[]
  timeframe?: string
  className?: string
}

export default function GrowthChart({
  title,
  subtitle,
  data,
  timeframe = 'Last 30 Days',
  className,
}: GrowthChartProps) {
  const maxValue = useMemo(
    () => Math.max(...data.map((d) => d.value), 1),
    [data]
  )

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
        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
          {timeframe}
        </p>
      </div>

      {/* График со столбцами */}
      <div className="flex items-end justify-between gap-2 h-48">
        {data.map((item, index) => {
          const height = (item.value / maxValue) * 100
          return (
            <div
              key={index}
              className="flex-1 flex flex-col items-center justify-end"
            >
              <div
                className={clsx(
                  'w-full rounded-t-lg transition-all duration-300 hover:opacity-80',
                  'relative group',
                  item.isHighlighted
                    ? 'bg-primary dark:bg-primary'
                    : 'bg-gray-300 dark:bg-gray-600'
                )}
                style={{ height: `${Math.max(height, 5)}%` }}
              >
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 dark:bg-gray-700 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  {item.value}
                </div>
              </div>
              <span className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                {item.month}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
