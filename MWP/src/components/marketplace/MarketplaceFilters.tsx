import Input from '@/shared/ui/Input'
import Card from '@/shared/ui/Card'

export interface StatusOption {
  value: string
  label: string
}

interface MarketplaceFiltersProps {
  searchQuery: string
  onSearchChange: (value: string) => void

  filterType?: 'all' | 'product' | 'service'
  onFilterTypeChange?: (value: 'all' | 'product' | 'service') => void

  filterCategory: string
  onFilterCategoryChange: (value: string) => void

  filterStatus?: string
  onFilterStatusChange?: (value: string) => void
  statusOptions?: StatusOption[]

  categories: string[]

  filterVendor?: string
  onFilterVendorChange?: (value: string) => void
  vendors?: Array<{ id: string; name: string }>
}

const SELECT_CLASS =
  'px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 min-w-0'

export function MarketplaceFilters({
  searchQuery,
  onSearchChange,
  filterType,
  onFilterTypeChange,
  filterCategory,
  onFilterCategoryChange,
  filterStatus,
  onFilterStatusChange,
  statusOptions,
  categories,
  filterVendor,
  onFilterVendorChange,
  vendors,
}: MarketplaceFiltersProps) {
  return (
    <Card className="mb-6 p-4">
      <div className="flex flex-col md:flex-row gap-4 md:items-end flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="Поиск по названию..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-3 md:gap-4 items-end">
          {onFilterTypeChange && (
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                Тип
              </label>
              <select
                value={filterType ?? 'all'}
                onChange={(e) =>
                  onFilterTypeChange(e.target.value as 'all' | 'product' | 'service')
                }
                className={SELECT_CLASS}
              >
                <option value="all">Все</option>
                <option value="product">Товар</option>
                <option value="service">Услуга</option>
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
              Категория
            </label>
            <select
              value={filterCategory}
              onChange={(e) => onFilterCategoryChange(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="all">Все</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          {onFilterStatusChange && statusOptions && statusOptions.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                Статус
              </label>
              <select
                value={filterStatus ?? 'all'}
                onChange={(e) => onFilterStatusChange(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="all">Все</option>
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          {onFilterVendorChange && vendors && vendors.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                Продавец
              </label>
              <select
                value={filterVendor ?? 'all'}
                onChange={(e) => onFilterVendorChange(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="all">Все продавцы</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
