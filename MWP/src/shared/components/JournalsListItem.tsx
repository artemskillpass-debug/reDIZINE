/**
 * Элемент списка для категорий и журналов (org-admin Журналы).
 * Строка с иконкой, текстом, метриками-чипами и кнопкой «Открыть» + стрелка.
 */
import React from 'react'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { ChevronRight } from 'lucide-react'

export type JournalsListItemProps = {
  icon: React.ReactNode
  /** Цвет фона иконки (бейдж): например bg-primary/10, bg-orange-100 */
  iconBgClassName?: string
  title: string
  description?: string
  badges?: Array<{ label: string }>
  onOpen: () => void
}

export function JournalsListItem({
  icon,
  iconBgClassName = 'bg-primary/10 dark:bg-primary/20',
  title,
  description,
  badges = [],
  onOpen,
}: JournalsListItemProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen()
        }
      }}
      className="flex flex-wrap items-center gap-4 py-4 px-4 border border-transparent hover:bg-gray-50 hover:dark:bg-gray-800/50 hover:border-gray-100 dark:hover:border-gray-700 transition-colors cursor-pointer group"
    >
      <div
        className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-xl ${iconBgClassName}`}
      >
        {icon}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-semibold text-gray-900 dark:text-white">{title}</p>
        {description && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>
        )}
        {badges.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {badges.map((b, i) => (
              <Badge key={i} variant="neutral" size="sm">
                {b.label}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="shrink-0 text-gray-600 dark:text-gray-400 group-hover:text-primary"
        onClick={(e) => {
          e.stopPropagation()
          onOpen()
        }}
      >
        Открыть
        <ChevronRight className="w-4 h-4 ml-0.5 inline-block" aria-hidden />
      </Button>
    </div>
  )
}
