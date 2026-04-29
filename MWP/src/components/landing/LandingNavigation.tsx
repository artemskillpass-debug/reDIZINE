import { useState, useEffect } from "react"
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import ThemeSwitcher from '@/shared/components/ThemeSwitcher'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { goToDashboard, normalizeRole } from '@/shared/lib/navigation'
import type { Role } from '@/shared/lib/rbac'

// Иконки как компоненты
const MenuIcon = () => (
  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
  </svg>
)

const XIcon = () => (
  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
)

export function LandingNavigation() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false)
  const { loading, email, role } = useAuthInfo()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()

  const languages = [
    { code: 'ru', label: 'RU', flag: '🇷🇺', name: 'Русский' },
    { code: 'kz', label: 'KZ', flag: '🇰🇿', name: 'Қазақша' },
    { code: 'en', label: 'EN', flag: '🇬🇧', name: 'English' },
  ]

  const handleLanguageChange = (langCode: string) => {
    i18n.changeLanguage(langCode)
    setLanguageMenuOpen(false)
  }

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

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
        setMobileMenuOpen(false)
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

  const handleGoToDashboard = () => {
    if (!email || !role) {
      navigate('/auth/login')
      return
    }
    const normalizedRole = normalizeRole(email, role) as Role
    goToDashboard(navigate, normalizedRole)
    setMobileMenuOpen(false)
  }

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? "bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700"
          : "bg-transparent"
      }`}
      data-testid="header-navigation"
    >
      <div className="container mx-auto px-8 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          <Link to="/" className="flex items-center gap-2" data-testid="link-home">
            <img 
              src="/assets/generated_images/Logo.png" 
              alt="SkillPass" 
              className="h-30 w-14 object-contain"
            />
            <span className="font-bold text-xl text-neutral dark:text-white">SkillPass</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            <button
              onClick={() => scrollToSection("how-it-works")}
              className="text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-primary transition-colors hover-elevate px-3 py-2 rounded-md"
              data-testid="button-nav-how"
            >
              {t('landing.navigation.howItWorks')}
            </button>
            <button
              onClick={() => scrollToSection("courses")}
              className="text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-primary transition-colors hover-elevate px-3 py-2 rounded-md"
              data-testid="button-nav-courses"
            >
              {t('landing.navigation.courses')}
            </button>
            <button
              onClick={() => scrollToSection("about")}
              className="text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-primary transition-colors hover-elevate px-3 py-2 rounded-md"
              data-testid="button-nav-about"
            >
              {t('landing.navigation.about')}
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <ThemeSwitcher />
            
            {/* Переключатель языка */}
            <div className="relative">
              <button
                onClick={() => setLanguageMenuOpen(!languageMenuOpen)}
                className="flex items-center justify-center w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-300"
                title="Выбрать язык"
                data-testid="button-language-switcher"
              >
                <span className="text-xl">🌐</span>
              </button>
              
              {languageMenuOpen && (
                <>
                  {/* Overlay для закрытия меню */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setLanguageMenuOpen(false)}
                  />
                  
                  {/* Выпадающее меню */}
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50 overflow-hidden">
                    {languages.map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => handleLanguageChange(lang.code)}
                        className={`w-full px-4 py-3 text-left flex items-center gap-3 transition-colors ${
                          i18n.language === lang.code
                            ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light'
                            : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                      >
                        <span className="text-xl">{lang.flag}</span>
                        <div className="flex flex-col">
                          <span className="font-medium">{lang.name}</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">{lang.label}</span>
                        </div>
                        {i18n.language === lang.code && (
                          <span className="ml-auto text-primary">✓</span>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            
            {loading ? (
              <div className="w-8 h-8 animate-pulse bg-gray-200 dark:bg-gray-700 rounded-full"></div>
            ) : email ? (
              <Button variant="ghost" onClick={handleGoToDashboard} data-testid="button-dashboard">
                {t('landing.navigation.dashboard')}
              </Button>
            ) : (
              <>
                <Link to="/auth/login">
                  <Button variant="ghost" data-testid="button-login">
                    {t('landing.navigation.login')}
                  </Button>
                </Link>
                <Link to="/access-request">
                  <Button data-testid="button-request-access">
                    {t('landing.navigation.requestAccess')}
                  </Button>
                </Link>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeSwitcher />
            
            {/* Переключатель языка для мобильной версии */}
            <div className="relative">
              <button
                onClick={() => setLanguageMenuOpen(!languageMenuOpen)}
                className="flex items-center justify-center w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-300"
                title="Выбрать язык"
              >
                <span className="text-xl">🌐</span>
              </button>
              
              {languageMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setLanguageMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50 overflow-hidden">
                    {languages.map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => handleLanguageChange(lang.code)}
                        className={`w-full px-4 py-3 text-left flex items-center gap-3 transition-colors ${
                          i18n.language === lang.code
                            ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light'
                            : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                      >
                        <span className="text-xl">{lang.flag}</span>
                        <div className="flex flex-col">
                          <span className="font-medium">{lang.name}</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">{lang.label}</span>
                        </div>
                        {i18n.language === lang.code && (
                          <span className="ml-auto text-primary">✓</span>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              data-testid="button-mobile-menu"
            >
              {mobileMenuOpen ? <XIcon /> : <MenuIcon />}
            </Button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t bg-white/95 dark:bg-gray-900/95 backdrop-blur-lg">
          <nav className="container mx-auto px-4 py-4 flex flex-col gap-2">
            <button
              onClick={() => scrollToSection("how-it-works")}
              className="text-left px-4 py-3 text-sm font-medium hover-elevate rounded-md text-gray-700 dark:text-gray-300"
              data-testid="button-mobile-nav-how"
            >
              {t('landing.navigation.howItWorks')}
            </button>
            <button
              onClick={() => scrollToSection("courses")}
              className="text-left px-4 py-3 text-sm font-medium hover-elevate rounded-md text-gray-700 dark:text-gray-300"
              data-testid="button-mobile-nav-courses"
            >
              {t('landing.navigation.courses')}
            </button>
            <button
              onClick={() => scrollToSection("about")}
              className="text-left px-4 py-3 text-sm font-medium hover-elevate rounded-md text-gray-700 dark:text-gray-300"
              data-testid="button-mobile-nav-about"
            >
              {t('landing.navigation.about')}
            </button>
            <div className="flex flex-col gap-2 pt-2">
              {loading ? (
                <div className="w-full h-10 animate-pulse bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
              ) : email ? (
                <Button variant="ghost" className="w-full" onClick={handleGoToDashboard} data-testid="button-mobile-dashboard">
                  {t('landing.navigation.dashboard')}
                </Button>
              ) : (
                <>
                  <Link to="/auth/login">
                    <Button variant="ghost" className="w-full" data-testid="button-mobile-login">
                      {t('landing.navigation.login')}
                    </Button>
                  </Link>
                  <Link to="/access-request">
                    <Button className="w-full" data-testid="button-mobile-request-access">
                      {t('landing.navigation.requestAccess')}
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
