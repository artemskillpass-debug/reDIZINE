import { Link, useNavigate } from "react-router-dom"
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import Modal from '@/shared/ui/Modal'
import { PUBLIC_OFFER } from '@/shared/legal/publicOffer'
import { PRIVACY_POLICY_TEXT } from '@/shared/legal/privacyPolicy'

// Иконки соцсетей
const InstagramIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
  </svg>
)

const LinkedInIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
)

export function LandingFooter() {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false)
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false)
  const [offerLanguage, setOfferLanguage] = useState<'ru' | 'kz'>(() => {
    // Определяем язык по текущему i18n языку
    return i18n.language.startsWith('kz') ? 'kz' : 'ru'
  })

  // Обновляем язык оферты при изменении языка сайта
  const handleOpenOfferModal = () => {
    const currentLang = i18n.language.startsWith('kz') ? 'kz' : 'ru'
    setOfferLanguage(currentLang)
    setIsOfferModalOpen(true)
  }

  const scrollToSection = (id: string) => {
    // Если мы не на главной странице, переходим на главную с якорем
    if (window.location.pathname !== '/') {
      navigate(`/#${id}`)
      return
    }
    
    // Если на главной странице, скроллим к секции
    const scrollToElement = () => {
      const element = document.getElementById(id)
      if (element) {
        // Добавляем небольшой отступ сверху для лучшей видимости
        const yOffset = -80
        const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset
        window.scrollTo({ top: y, behavior: 'smooth' })
        return true
      }
      return false
    }
    
    // Пробуем сразу
    if (!scrollToElement()) {
      // Если элемент не найден сразу, пробуем несколько раз с задержками
      const attempts = [100, 300, 500, 1000]
      attempts.forEach((delay) => {
        setTimeout(() => {
          scrollToElement()
        }, delay)
      })
    }
  }

  return (
    <footer className="border-t bg-gray-50 dark:bg-gray-800/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        {/* отступ снизу у grid mb*/}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-36">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-8 w-8 rounded-md bg-primary flex items-center justify-center">
                <span className="text-white font-bold text-lg">S</span>
              </div>
              <span className="font-bold text-xl text-neutral dark:text-white">SkillPass</span>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-4">
              {t('landing.footer.description')}
            </p>
            
            {/* Соцсети */}
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('landing.footer.followUs')}</span>
              <a
                // href="https://www.instagram.com/skillpass"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-lg bg-primary/10 dark:bg-primary/20 flex items-center justify-center text-primary hover:bg-primary/20 dark:hover:bg-primary/30 transition-colors"
                aria-label="Instagram"
              >
                <InstagramIcon className="w-5 h-5" />
              </a>
              <a
                // href="https://www.linkedin.com/company/skillpass"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-lg bg-primary/10 dark:bg-primary/20 flex items-center justify-center text-primary hover:bg-primary/20 dark:hover:bg-primary/30 transition-colors"
                aria-label="LinkedIn"
              >
                <LinkedInIcon className="w-5 h-5" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-neutral dark:text-white">{t('landing.footer.navigation')}</h3>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => scrollToSection("how-it-works")}
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-primary transition-colors"
                  data-testid="link-footer-how-it-works"
                >
                  {t('landing.navigation.howItWorks')}
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection("courses")}
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-primary transition-colors"
                  data-testid="link-footer-courses"
                >
                  {t('landing.navigation.courses')}
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection("about")}
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-primary transition-colors"
                  data-testid="link-footer-contact"
                >
                  {t('landing.navigation.about')}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-neutral dark:text-white">{t('landing.footer.support')}</h3>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={handleOpenOfferModal}
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-primary transition-colors cursor-pointer text-left"
                  data-testid="link-footer-public-offer"
                >
                  {t('landing.footer.publicOffer')}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setIsPrivacyModalOpen(true)}
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-primary transition-colors cursor-pointer text-left"
                  data-testid="link-footer-privacy"
                >
                  {t('landing.footer.privacy')}
                </button>
              </li>
              <li>
                <Link to="/access-request">
                  <span className="text-sm text-gray-600 dark:text-gray-400 hover:text-primary transition-colors cursor-pointer" data-testid="link-footer-terms">
                    {t('landing.footer.terms')}
                  </span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* отступ сверху у секции с копирайтом: pt-8 */}
        <div className="pt-8 border-t border-gray-200 dark:border-gray-700">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-gray-600 dark:text-gray-400" data-testid="text-copyright">
              © {new Date().getFullYear()} SkillPass. {t('landing.footer.copyright')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-gray-600 dark:text-gray-400">
              <a 
                href="https://mail.google.com/mail/u/0/?view=cm&fs=1&to=skillpass.aslan@gmail.com&su=Вопрос%20по%20платформе%20SkillPass"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary transition-colors"
                data-testid="text-email"
              >
                skillpass.aslan@gmail.com
              </a>
              <span className="hidden sm:inline">•</span>
              <a 
                href="tel:+77079194219" 
                className="hover:text-primary transition-colors"
                data-testid="text-phone"
              >
                +7 707 919 4219
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Модальное окно договора оферты */}
      <Modal
        isOpen={isOfferModalOpen}
        onClose={() => setIsOfferModalOpen(false)}
        title={t('landing.footer.publicOffer')}
        size="xl"
      >
        <div className="space-y-4">
          {/* Переключатель языков */}
          <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-4">
            <button
              onClick={() => setOfferLanguage('kz')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                offerLanguage === 'kz'
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              Қазақша
            </button>
            <button
              onClick={() => setOfferLanguage('ru')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                offerLanguage === 'ru'
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              Русский
            </button>
          </div>

          {/* Текст оферты */}
          <div className="max-h-[60vh] overflow-y-auto">
            <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {PUBLIC_OFFER[offerLanguage]}
            </pre>
          </div>
        </div>
      </Modal>

      {/* Модальное окно политики конфиденциальности */}
      <Modal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        title={t('landing.footer.privacy')}
        size="xl"
      >
        <div className="max-h-[60vh] overflow-y-auto">
          <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {PRIVACY_POLICY_TEXT}
          </pre>
        </div>
      </Modal>
    </footer>
  )
}

