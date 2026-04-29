import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'

export function ContactPopup() {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [hasAutoOpened, setHasAutoOpened] = useState(false)
  const [hasCart, setHasCart] = useState(false)

  useEffect(() => {
    if (isOpen) {
      // Небольшая задержка для плавной анимации
      setTimeout(() => setIsVisible(true), 10)
    } else {
      setIsVisible(false)
    }
  }, [isOpen])

  // Проверка наличия кнопки корзины в DOM
  useEffect(() => {
    const checkCart = () => {
      // Ищем кнопку корзины по data-атрибуту
      const cartButton = document.querySelector('[data-cart-button="true"]')
      setHasCart(cartButton !== null)
    }

    // Проверяем сразу
    checkCart()

    // Создаем observer для отслеживания изменений в DOM
    const observer = new MutationObserver(() => {
      checkCart()
    })

    // Наблюдаем за изменениями в body
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })

    // Также проверяем периодически (на случай, если observer не сработает)
    const interval = setInterval(checkCart, 500)

    return () => {
      observer.disconnect()
      clearInterval(interval)
    }
  }, [])

  // Автоматическое открытие при достижении секции "Связаться с нами"
  useEffect(() => {
    // Если попап уже открывался автоматически, не открываем снова
    if (hasAutoOpened || isOpen) return

    const contactSection = document.getElementById('request-access')
    if (!contactSection) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          // Если секция видна в viewport и попап еще не открывался автоматически
          if (entry.isIntersecting && !hasAutoOpened && !isOpen) {
            setIsOpen(true)
            setHasAutoOpened(true)
            // Отключаем observer после первого открытия
            observer.disconnect()
          }
        })
      },
      {
        // Открываем, когда секция видна на 30% от высоты viewport
        threshold: 0.3,
        // Срабатывает, когда секция появляется снизу
        rootMargin: '0px 0px -50% 0px',
      }
    )

    observer.observe(contactSection)

    return () => {
      observer.disconnect()
    }
  }, [hasAutoOpened, isOpen])

  // Кнопка контактов всегда внизу, слева от ассистента
  // На мобилке: вертикальный стек, размер 48px, safe-area, gap 12px
  // Позиция: выше кнопки чата на 60px (48px кнопка + 12px gap)
  const buttonPositionClasses = 'fixed bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] right-4 sm:bottom-6 sm:right-24 z-[9997] w-12 h-12 sm:w-14 sm:h-14'
  // Окно контактов выше кнопки контактов на мобилке (76px + 48px + 16px = 140px)
  const popupPositionClasses = 'fixed bottom-[calc(env(safe-area-inset-bottom,0px)+140px)] right-4 sm:bottom-6 sm:right-24 z-[9997]'

  return (
    <div className={buttonPositionClasses}>
      {/* Кнопка открытия */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="rounded-full bg-primary text-white shadow-lg hover:shadow-xl active:scale-[0.96] sm:active:scale-100 transition-all duration-300 hover:scale-110 sm:hover:scale-110 flex items-center justify-center group w-full h-full"
          aria-label={t('landing.footer.contacts')}
        >
          <svg 
            className="w-5 h-5 sm:w-6 sm:h-6" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" 
            />
          </svg>
        </button>
      )}

      {/* Overlay для закрытия по клику на фон */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[9996] bg-black/20"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Всплывающее окно */}
      {isOpen && (
        <div
          className={`${popupPositionClasses} z-[9997] bg-white dark:bg-gray-800 rounded-lg shadow-2xl p-4 sm:p-5 w-[calc(100vw-2rem)] max-w-xs sm:w-80 border border-gray-200 dark:border-gray-700 transform transition-all duration-300 ease-out ${
            isVisible 
              ? 'opacity-100 translate-y-0' 
              : 'opacity-0 translate-y-4'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Заголовок с кнопкой закрытия */}
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
              {t('landing.footer.contacts')}
            </h3>
            <button
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center justify-center transition-colors text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
              aria-label="Закрыть"
            >
              <svg 
                className="w-5 h-5" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M6 18L18 6M6 6l12 12" 
                />
              </svg>
            </button>
          </div>

          {/* Контактная информация */}
          <div className="space-y-4">
            {/* Email - фиолетовый акцент */}
            <a 
              href="https://mail.google.com/mail/u/0/?view=cm&fs=1&to=skillpass.aslan@gmail.com&su=Вопрос%20по%20платформе%20SkillPass"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-3 p-2 -mx-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-lg bg-purple-500/20 dark:bg-purple-500/20 flex items-center justify-center flex-shrink-0 border border-purple-500/30 group-hover:bg-purple-500/30 dark:group-hover:bg-purple-500/30 transition-colors">
                <svg 
                  className="w-5 h-5 text-purple-400 dark:text-purple-400" 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    strokeWidth={2} 
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" 
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Email</p>
                <p className="text-sm text-gray-900 dark:text-white group-hover:text-purple-500 dark:group-hover:text-purple-400 transition-colors break-all">
                  skillpass.aslan@gmail.com
                </p>
              </div>
            </a>

            {/* Телефон - зелёный акцент */}
            <a 
              href="tel:+77079194212" 
              className="flex items-start gap-3 p-2 -mx-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-lg bg-green-500/20 dark:bg-green-500/20 flex items-center justify-center flex-shrink-0 border border-green-500/30 group-hover:bg-green-500/30 dark:group-hover:bg-green-500/30 transition-colors">
                <svg 
                  className="w-5 h-5 text-green-400 dark:text-green-400" 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    strokeWidth={2} 
                    d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" 
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Телефон</p>
                <p className="text-sm text-gray-900 dark:text-white group-hover:text-green-500 dark:group-hover:text-green-400 transition-colors">
                  +7 707 919 4219
                </p>
              </div>
            </a>

            {/* Адрес - синий акцент */}
            
          </div>

          {/* Кнопка WhatsApp */}
          <div className="mt-5 pt-4 border-t border-gray-200 dark:border-gray-700">
            <a
              href={`https://wa.me/77079194219?text=${encodeURIComponent('Здравствуйте! У меня возникли вопросы по платформе SkillPass')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20BA5A] text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 shadow-md hover:shadow-lg"
            >
              <svg 
                className="w-5 h-5" 
                fill="currentColor" 
                viewBox="0 0 24 24"
              >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
              <span>Написать в WhatsApp</span>
            </a>
          </div>
        </div>
      )}
    </div>
  )
}

