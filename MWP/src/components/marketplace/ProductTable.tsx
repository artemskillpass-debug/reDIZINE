import { ReactNode } from 'react'
import { Package } from 'lucide-react'
import Card from '@/shared/ui/Card'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ColumnDef = {
  key: string
  header: string
  width?: string
  align?: 'left' | 'right'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render: (row: any) => ReactNode
}

interface ProductTableProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rows: any[]
  columns: ColumnDef[]
  loading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onRowClick?: (row: any) => void
}

export function ProductTable({
  rows,
  columns,
  loading = false,
  emptyTitle = 'Нет данных',
  emptyDescription = 'Попробуйте изменить фильтры или поисковый запрос',
  emptyAction,
  onRowClick,
}: ProductTableProps) {
  if (loading) {
    return (
      <Card padding="none" className="overflow-hidden">
        <div className="py-16 text-center text-gray-500 dark:text-gray-400">
          Загрузка...
        </div>
      </Card>
    )
  }

  if (rows.length === 0) {
    return (
      <Card padding="none" className="overflow-hidden">
        <div className="py-16 px-6 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 mb-4">
            <Package className="w-8 h-8 text-gray-400 dark:text-gray-500" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {emptyTitle}
          </h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm mx-auto">
            {emptyDescription}
          </p>
          {emptyAction}
        </div>
      </Card>
    )
  }

  const dataColumns = columns.filter((c) => c.key !== 'actions')
  const actionsColumn = columns.find((c) => c.key === 'actions')

  return (
    <Card padding="none" className="overflow-hidden min-w-0">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-auto max-h-[calc(100vh-420px)]">
        <table className="w-full table-fixed">
          <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={[
                    col.width ?? '',
                    'px-4 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider',
                    col.align === 'right' ? 'text-right' : 'text-left',
                  ]
                    .join(' ')
                    .trim()}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
            {rows.map((row, i) => (
              <tr
                key={row.id ?? i}
                onClick={() => onRowClick?.(row)}
                className={[
                  'hover:bg-gray-50 dark:hover:bg-gray-800/70 transition-colors',
                  onRowClick ? 'cursor-pointer' : '',
                ].join(' ')}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    onClick={col.key === 'actions' ? (e) => e.stopPropagation() : undefined}
                    className={`px-4 py-4 ${col.align === 'right' ? 'text-right' : ''}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
        {rows.map((row, i) => (
          <div
            key={row.id ?? i}
            onClick={() => onRowClick?.(row)}
            className={[
              'p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors',
              onRowClick ? 'cursor-pointer' : '',
            ].join(' ')}
          >
            <div className="space-y-2 mb-3">
              {dataColumns.map((col) => (
                <div key={col.key} className="flex items-start gap-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400 w-24 shrink-0 pt-0.5">
                    {col.header}
                  </span>
                  <span className="flex-1 min-w-0 text-sm text-gray-900 dark:text-white">
                    {col.render(row)}
                  </span>
                </div>
              ))}
            </div>
            {actionsColumn && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-gray-800"
              >
                {actionsColumn.render(row)}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  )
}
