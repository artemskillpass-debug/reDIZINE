import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import Button from '@/shared/ui/Button'
import ThemeSwitcher from './ThemeSwitcher'
import LanguageSwitcher from './LanguageSwitcher'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { authService } from '@/lib/authService'
import { goToDashboard, normalizeRole } from '@/shared/lib/navigation'
import type { Role } from '@/shared/lib/rbac'

export default function Header() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { loading, email, role } = useAuthInfo()

  const handleLogout = () => {
    authService.logout()
    navigate('/')
  }

  return (
    <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
      <div className="section py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-xl">S</span>
            </div>
            <span className="text-xl font-bold text-neutral dark:text-white">
              {t('common.appName')}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            <Link
              to="/solutions"
              className="text-gray-700 dark:text-gray-300 hover:text-primary transition-colors"
            >
              {t('nav.solutions')}
            </Link>
            <Link
              to="/industries"
              className="text-gray-700 dark:text-gray-300 hover:text-primary transition-colors"
            >
              {t('nav.industries')}
            </Link>
            <Link
              to="/pricing"
              className="text-gray-700 dark:text-gray-300 hover:text-primary transition-colors"
            >
              {t('nav.pricing')}
            </Link>
            <Link
              to="/resources"
              className="text-gray-700 dark:text-gray-300 hover:text-primary transition-colors"
            >
              {t('nav.resources')}
            </Link>
          </nav>

          {/* Actions */}
          <div className="hidden md:flex items-center space-x-4">
            <ThemeSwitcher />
            <LanguageSwitcher />
            {loading ? (
              <div className="w-8 h-8 animate-pulse bg-gray-200 rounded-full"></div>
            ) : email ? (
              <>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => {
                    const normalizedRole = normalizeRole(email, role) as Role
                    goToDashboard(navigate, normalizedRole)
                  }}
                >
                  {t('nav.dashboard')}
                </Button>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  {t('nav.logout')}
                </Button>
              </>
            ) : (
              <>
                <Link to="/auth/login">
                  <Button variant="ghost" size="sm">
                    {t('nav.login')}
                  </Button>
                </Link>
                <Link to="/access-request">
                  <Button size="sm">{t('nav.accessRequest')}</Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              {isMenuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex flex-col space-y-4 pt-4">
              <Link
                to="/solutions"
                className="text-gray-700 dark:text-gray-300"
                onClick={() => setIsMenuOpen(false)}
              >
                {t('nav.solutions')}
              </Link>
              <Link
                to="/industries"
                className="text-gray-700 dark:text-gray-300"
                onClick={() => setIsMenuOpen(false)}
              >
                {t('nav.industries')}
              </Link>
              <Link
                to="/pricing"
                className="text-gray-700 dark:text-gray-300"
                onClick={() => setIsMenuOpen(false)}
              >
                {t('nav.pricing')}
              </Link>
              <Link
                to="/resources"
                className="text-gray-700 dark:text-gray-300"
                onClick={() => setIsMenuOpen(false)}
              >
                {t('nav.resources')}
              </Link>
              <div className="flex items-center space-x-4">
                <ThemeSwitcher />
                <LanguageSwitcher />
              </div>
              {loading ? (
                <div className="w-full h-10 animate-pulse bg-gray-200 rounded-lg"></div>
              ) : email ? (
                <>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="w-full"
                    onClick={() => {
                      const normalizedRole = normalizeRole(email, role) as Role
                      goToDashboard(navigate, normalizedRole)
                    }}
                  >
                    {t('nav.dashboard')}
                  </Button>
                  <Button variant="ghost" size="sm" className="w-full" onClick={handleLogout}>
                    {t('nav.logout')}
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/auth/login">
                    <Button variant="ghost" size="sm" className="w-full">
                      {t('nav.login')}
                    </Button>
                  </Link>
                  <Link to="/access-request">
                    <Button size="sm" className="w-full">
                      {t('nav.accessRequest')}
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

