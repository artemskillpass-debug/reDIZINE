import { useEffect, Children, isValidElement } from 'react'
import { HTMLAttributes } from 'react'
import clsx from 'clsx'

interface ModalProps extends HTMLAttributes<HTMLDivElement> {
  isOpen: boolean
  onClose: () => void
  title?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  showCloseButton?: boolean
}

export default function Modal({
  isOpen,
  onClose,
  title,
  size = 'md',
  showCloseButton = true,
  children,
  className,
  ...props
}: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }

    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  // Закрытие по Esc
  useEffect(() => {
    if (!isOpen) return

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('keydown', handleEsc)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className={clsx(
          'relative bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full my-auto flex flex-col',
          {
            'max-w-md': size === 'sm',
            'max-w-lg': size === 'md',
            'max-w-2xl': size === 'lg',
            'max-w-4xl': size === 'xl',
            'max-h-[90vh]': true,
          },
          className
        )}
        {...props}
      >
        {/* Header */}
        {title && (
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              {title}
            </h2>
            {showCloseButton && (
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        )}

        {/* Content - скроллируемая область */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {(() => {
            // Разделяем children на контент и footer
            const childrenArray = Children.toArray(children)
            let content: React.ReactNode[] = []
            let footer: React.ReactNode | null = null

            childrenArray.forEach((child) => {
              if (isValidElement(child)) {
                // Проверяем, является ли это ModalFooter
                if (
                  typeof child.type === 'function' &&
                  (child.type as any).displayName === 'ModalFooter'
                ) {
                  footer = child
                } else {
                  content.push(child)
                }
              } else {
                content.push(child)
              }
            })

            return (
              <>
                <div className="p-6 pb-4">{content}</div>
                {footer && <div className="px-6 pb-6 flex-shrink-0">{footer}</div>}
              </>
            )
          })()}
        </div>
      </div>
    </div>
  )
}

// Modal Footer component for convenience
export function ModalFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-end space-x-3 pt-4 mt-6 border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
      {children}
    </div>
  )
}

// Добавляем displayName для идентификации компонента
ModalFooter.displayName = 'ModalFooter'


