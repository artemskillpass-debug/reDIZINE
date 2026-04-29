import { useState, useEffect, useRef } from 'react'
import { chatProxy } from '@/shared/api/marketplaceApi'
// import { useTranslation } from 'react-i18next' // Временно не используется

interface Message {
  id: string
  text: string
  sender: 'user' | 'assistant'
  timestamp: Date
}

const SESSION_STORAGE_KEY = 'skillpass_chat_session'

/**
 * Вызов chat-proxy на нашем backend для публичного чата.
 *
 * Архитектура "public chat":
 * - Чат работает БЕЗ авторизации пользователя (публичный доступ).
 * - Защита обеспечивается секретом `x-chat-secret` (VITE_CHAT_SECRET).
 * - Секрет проверяется на бэкенде (CHAT_SECRET в .env).
 * - userId всегда null (чат не привязан к пользователю).
 *
 * Transport: POST /functions/v1/chat-proxy через apiClient-совместимый fetch.
 */
const callChatProxy = async (message: string): Promise<{ reply: string; sessionId?: string }> => {
  let sessionId = localStorage.getItem(SESSION_STORAGE_KEY)
  if (!sessionId) {
    sessionId = crypto.randomUUID()
    localStorage.setItem(SESSION_STORAGE_KEY, sessionId)
  }

  const data = await chatProxy({ message, sessionId, userId: null })

  if (data.sessionId) {
    localStorage.setItem(SESSION_STORAGE_KEY, data.sessionId)
  }
  return data
}

export function ChatAssistant() {
  // const { t } = useTranslation() // Временно не используется
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Здравствуйте! 👋 Я виртуальный ассистент SkillPass. Чем могу помочь?',
      sender: 'assistant',
      timestamp: new Date(),
    },
  ])
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [isSending, setIsSending] = useState(false) // Защита от двойной отправки
  const [hasCart, setHasCart] = useState(false)
  const [configError, setConfigError] = useState<string | null>(null) // Ошибка конфигурации
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Проверяем конфигурацию при монтировании
  useEffect(() => {
    const chatSecret = import.meta.env.VITE_CHAT_SECRET
    if (!chatSecret) {
      const errorMsg = 'VITE_CHAT_SECRET не настроен. Пожалуйста, настройте переменную окружения VITE_CHAT_SECRET в .env.local'
      setConfigError(errorMsg)
      // Используем console.warn вместо console.error, так как это ошибка конфигурации, а не критическая ошибка кода
      console.warn('[ChatAssistant]', errorMsg)
    } else {
      setConfigError(null)
    }
  }, [])

  // Проверка наличия кнопки корзины в DOM
  useEffect(() => {
    const checkCart = () => {
      const cartButton = document.querySelector('[data-cart-button="true"]')
      setHasCart(cartButton !== null)
    }

    checkCart()

    const observer = new MutationObserver(() => {
      checkCart()
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })

    const interval = setInterval(checkCart, 500)

    return () => {
      observer.disconnect()
      clearInterval(interval)
    }
  }, [])

  // Автоскролл к последнему сообщению
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isTyping])

  // Фокус на input при открытии
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => {
        inputRef.current?.focus()
      }, 100)
    }
  }, [isOpen])

  const handleSendMessage = async () => {
    // Защита от пустых сообщений и двойной отправки
    if (!inputValue.trim() || isSending || isTyping) return

    const messageText = inputValue.trim()
    setInputValue('')
    setIsSending(true)

    // Сразу добавляем сообщение пользователя
    const userMessage: Message = {
      id: Date.now().toString(),
      text: messageText,
      sender: 'user',
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setIsTyping(true)

    try {
      // Вызываем chat-proxy
      const response = await callChatProxy(messageText)

      // Добавляем ответ ассистента
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: response.reply,
        sender: 'assistant',
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, assistantMessage])
    } catch (error) {
      // При ошибке добавляем системное сообщение
      const errorText = error instanceof Error ? error.message : 'Ошибка соединения, попробуйте ещё раз.'
      
      // Определяем сообщение для пользователя в зависимости от типа ошибки
      let userMessage: string
      if (errorText.includes('VITE_CHAT_SECRET')) {
        userMessage = 'Ошибка конфигурации чата. Пожалуйста, обратитесь к администратору.'
      } else if (errorText.includes('сервер вернул некорректный ответ') || errorText.includes('произошла ошибка')) {
        // Показываем сообщение об ошибке как есть (уже пользовательское)
        userMessage = errorText
      } else {
        userMessage = 'Ошибка соединения, попробуйте ещё раз.'
      }
      
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: userMessage,
        sender: 'assistant',
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, errorMessage])

      // Логируем ошибку в консоль
      console.error('[ChatAssistant] Ошибка при отправке сообщения:', {
        error,
        message: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setIsTyping(false)
      setIsSending(false)
    }
  }

  // Временно отключена генерация ответов
  // const generateResponse = (userText: string): string => {
  //   const text = userText.toLowerCase()

  //   if (text.includes('привет') || text.includes('здравствуй')) {
  //     return 'Здравствуйте! Рад помочь вам с вопросами о платформе SkillPass.'
  //   }
  //   if (text.includes('цена') || text.includes('стоимость') || text.includes('тариф')) {
  //     return 'Для получения информации о ценах и тарифах, пожалуйста, свяжитесь с нами по email: skillpass.aslan@gmail.com или телефону: +7 777 384 2929'
  //   }
  //   if (text.includes('регистрация') || text.includes('регистр') || text.includes('зарегистр')) {
  //     return 'Для регистрации на платформе SkillPass перейдите в раздел "Запросить доступ" или свяжитесь с нами напрямую.'
  //   }
  //   if (text.includes('курс') || text.includes('обучение')) {
  //     return 'На платформе SkillPass доступны различные курсы по безопасности труда, охране здоровья и другим направлениям. Подробнее вы можете узнать в разделе "Курсы" на главной странице.'
  //   }
  //   if (text.includes('контакт') || text.includes('связаться')) {
  //     return 'С нами можно связаться:\n• Email: skillpass.aslan@gmail.com\n• Телефон: +7 777 384 2929\n• WhatsApp: +7 777 384 2929\n• Адрес: г. Алматы, ул. Абая, 150'
  //   }
  //   if (text.includes('помощь') || text.includes('help')) {
  //     return 'Я могу помочь вам с вопросами о платформе SkillPass, курсах, регистрации и контактах. Задайте свой вопрос, и я постараюсь помочь!'
  //   }

  //   return 'Спасибо за ваш вопрос! Для получения более подробной информации рекомендую связаться с нами напрямую:\n• Email: skillpass.aslan@gmail.com\n• Телефон: +7 777 384 2929\n• Или используйте форму обратной связи на сайте.'
  // }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  // Кнопка ассистента всегда внизу справа
  // На мобилке: вертикальный стек, размер 48px, safe-area
  // Позиция: самая нижняя в стеке
  const buttonPositionClasses = 'fixed bottom-[calc(env(safe-area-inset-bottom,0px)+16px)] right-4 sm:bottom-6 sm:right-6 z-[10001] w-12 h-12 sm:w-14 sm:h-14'

  // Окно чата всегда выше кнопки
  // На мобилке: выше кнопки контактов (76px + 48px + 16px = 140px)
  const windowPositionClasses = 'fixed bottom-[calc(env(safe-area-inset-bottom,0px)+140px)] right-4 sm:bottom-24 sm:right-6 z-[10001]'

  return (
    <>
      {/* Кнопка чата */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`${buttonPositionClasses} rounded-full bg-primary text-white shadow-lg hover:shadow-xl active:scale-[0.96] sm:active:scale-100 transition-all duration-300 hover:scale-110 sm:hover:scale-110 flex items-center justify-center`}
        aria-label={isOpen ? 'Закрыть чат' : 'Открыть чат'}
      >
        {isOpen ? (
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-300"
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
        ) : (
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        )}
      </button>

      {/* Overlay для закрытия по клику на фон */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[10000] bg-black/20"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Окно чата */}
      {isOpen && (
        <div
          className={`${windowPositionClasses} w-[380px] max-w-[calc(100vw-3rem)] h-[520px] max-h-[calc(100vh-8rem)] animate-slide-up`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-white dark:bg-gray-800 rounded-2xl overflow-hidden flex flex-col h-full shadow-2xl border border-gray-200 dark:border-gray-700">
            {/* Заголовок */}
            <div className="bg-gradient-to-r from-primary/20 to-primary/10 dark:from-primary/30 dark:to-primary/20 px-5 py-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 dark:bg-primary/30 flex items-center justify-center">
                    <svg
                      className="w-5 h-5 text-primary"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 dark:text-white">Ассистент</h3>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">Онлайн</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (confirm('Очистить историю чата?')) {
                      setMessages([
                        {
                          id: '1',
                          text: 'Здравствуйте! 👋 Я виртуальный ассистент SkillPass. Чем могу помочь?',
                          sender: 'assistant',
                          timestamp: new Date(),
                        },
                      ])
                    }
                  }}
                  className="w-8 h-8 rounded-lg hover:bg-primary/20 dark:hover:bg-primary/30 flex items-center justify-center transition-colors text-gray-600 dark:text-gray-400 hover:text-primary"
                  aria-label="Очистить чат"
                  title="Очистить чат"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              </div>
            </div>

            {/* Сообщения */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-gray-900">
              {messages.map((message, index) => (
                <div
                  key={message.id}
                  className={`flex items-end gap-2 ${
                    message.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
                  }`}
                  style={{ animation: `fadeIn 0.3s ease-out ${index * 0.1}s both` }}
                >
                  {/* Аватар */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      message.sender === 'user'
                        ? 'bg-primary/30 dark:bg-primary/40'
                        : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  >
                    {message.sender === 'user' ? (
                      <svg
                        className="w-4 h-4 text-primary"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-4 h-4 text-primary"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                        />
                      </svg>
                    )}
                  </div>

                  {/* Сообщение */}
                  <div
                    className={`max-w-[75%] px-4 py-3 rounded-2xl ${
                      message.sender === 'user'
                        ? 'bg-primary text-white rounded-br-md'
                        : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-bl-md'
                    }`}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-line">{message.text}</p>
                    <span
                      className={`text-[10px] mt-1 block ${
                        message.sender === 'user'
                          ? 'text-white/70'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {message.timestamp.toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              ))}

              {/* Индикатор печати */}
              {isTyping && (
                <div className="flex items-end gap-2">
                  <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                    <svg
                      className="w-4 h-4 text-primary"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                  </div>
                  <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-4 py-3 rounded-2xl rounded-bl-md">
                    <div className="flex gap-1">
                      <span
                        className="w-2 h-2 rounded-full bg-gray-400 dark:bg-gray-500 animate-bounce"
                        style={{ animationDelay: '0ms' }}
                      ></span>
                      <span
                        className="w-2 h-2 rounded-full bg-gray-400 dark:bg-gray-500 animate-bounce"
                        style={{ animationDelay: '150ms' }}
                      ></span>
                      <span
                        className="w-2 h-2 rounded-full bg-gray-400 dark:bg-gray-500 animate-bounce"
                        style={{ animationDelay: '300ms' }}
                      ></span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Поле ввода */}
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
              {configError ? (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <p className="text-sm text-red-600 dark:text-red-400">
                    {configError}
                  </p>
                </div>
              ) : (
                <div className="relative">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Напишите сообщение..."
                    className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 rounded-xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={!inputValue.trim() || isTyping || isSending}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-primary text-white flex items-center justify-center transition-all duration-200 hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-105 active:scale-95"
                    aria-label="Отправить сообщение"
                  >
                    <svg
                      className="w-4 h-4 rotate-90"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                      />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
      `}</style>
    </>
  )
}
