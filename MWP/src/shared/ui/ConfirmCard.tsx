import { ReactNode } from 'react'
import Card from './Card'
import Button from './Button'

interface ConfirmCardProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'warning' | 'info'
  icon?: ReactNode
}

export default function ConfirmCard({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Подтвердить',
  cancelText = 'Отмена',
  variant = 'warning',
  icon,
}: ConfirmCardProps) {
  if (!isOpen) return null

  const variantStyles = {
    danger: {
      border: 'border-red-500 dark:border-red-400',
      iconBg: 'from-red-500 to-red-600',
      confirmButton: 'bg-red-600 hover:bg-red-700 text-white',
    },
    warning: {
      border: 'border-yellow-500 dark:border-yellow-400',
      iconBg: 'from-yellow-400 to-orange-500',
      confirmButton: 'bg-yellow-600 hover:bg-yellow-700 text-white',
    },
    info: {
      border: 'border-blue-500 dark:border-blue-400',
      iconBg: 'from-blue-500 to-blue-600',
      confirmButton: 'bg-blue-600 hover:bg-blue-700 text-white',
    },
  }

  const styles = variantStyles[variant]

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 flex items-center justify-center p-4">
      <Card padding="lg" className={`border-4 ${styles.border} shadow-2xl bg-white dark:bg-gray-900 rounded-xl max-w-md w-full`}>
        <div className="space-y-6">
          {/* Иконка и заголовок */}
          <div className="flex items-center gap-4">
            {icon || (
              <div className={`w-16 h-16 rounded-xl bg-gradient-to-br ${styles.iconBg} flex items-center justify-center shadow-lg flex-shrink-0`}>
                <span className="text-4xl">
                  {variant === 'danger' ? '⚠️' : variant === 'warning' ? '⚠️' : 'ℹ️'}
                </span>
              </div>
            )}
            <div className="flex-1">
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                {title}
              </h3>
              <p className="text-base text-gray-600 dark:text-gray-400 whitespace-pre-line">
                {message}
              </p>
            </div>
          </div>

          {/* Кнопки действий */}
          <div className="flex gap-3">
            <Button
              variant="primary"
              size="lg"
              className={`flex-1 ${styles.confirmButton}`}
              onClick={() => {
                onConfirm()
                onClose()
              }}
            >
              {confirmText}
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
              onClick={onClose}
            >
              {cancelText}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}





























