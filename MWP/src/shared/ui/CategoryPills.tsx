type CategoryPill = {
  value: string
  label: string
}

type CategoryPillsProps = {
  items: CategoryPill[]
  selectedValue: string
  onSelect: (value: string) => void
}

export function CategoryPills({
  items,
  selectedValue,
  onSelect,
}: CategoryPillsProps) {
  return (
    <div
      className="mt-4 flex flex-nowrap gap-3 overflow-x-auto pb-2 md:flex-wrap md:overflow-visible"
      role="group"
      aria-label="Фильтр по категориям"
    >
      {items.map((cat) => {
        const isActive = selectedValue === cat.value
        return (
          <button
            key={cat.value}
            type="button"
            onClick={() => onSelect(cat.value)}
            className={`
              shrink-0 whitespace-nowrap px-4 py-2 rounded-xl text-sm font-medium transition
              ${isActive
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }
            `}
          >
            {cat.label}
          </button>
        )
      })}
    </div>
  )
}
