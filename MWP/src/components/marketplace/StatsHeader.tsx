import { ReactNode } from 'react'

interface Kpis {
  total: number
  pending?: number
  approved?: number
  rejected?: number
  active?: number
  inCart?: number
}

interface StatsHeaderProps {
  title: string
  subtitle?: string
  kpis: Kpis
  actions?: ReactNode
}

export function StatsHeader({ title, subtitle, kpis, actions }: StatsHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6 mb-6">
      <div>
        <h1 className="h2 mb-2">{title}</h1>
        {subtitle && (
          <p className="text-gray-600 dark:text-gray-400 mb-4">{subtitle}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm font-medium text-gray-700 dark:text-gray-300">
            Всего: <span className="tabular-nums">{kpis.total}</span>
          </span>
          {kpis.pending !== undefined && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-sm font-medium">
              На модерации: <span className="tabular-nums">{kpis.pending}</span>
            </span>
          )}
          {kpis.approved !== undefined && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-sm font-medium">
              Одобрено: <span className="tabular-nums">{kpis.approved}</span>
            </span>
          )}
          {kpis.rejected !== undefined && kpis.rejected > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-sm font-medium">
              Отклонено: <span className="tabular-nums">{kpis.rejected}</span>
            </span>
          )}
          {kpis.active !== undefined && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-sm font-medium">
              Активные: <span className="tabular-nums">{kpis.active}</span>
            </span>
          )}
          {kpis.inCart !== undefined && kpis.inCart > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-sm font-medium">
              В корзине: <span className="tabular-nums">{kpis.inCart}</span>
            </span>
          )}
        </div>
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  )
}
