import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { authService } from '@/lib/authService'
import { notify } from '@/lib/notify'
import {
  getMyProfile,
  getPendingNotifications,
} from '@/shared/api/backendReads'
import { normalizeRole } from '@/shared/lib/rbac'
import { goToDashboard } from '@/shared/lib/navigation'
import type { Role } from '@/shared/lib/rbac'
import LanguageSwitcher from '@/shared/components/LanguageSwitcher'
import ThemeSwitcher from '@/shared/components/ThemeSwitcher'
import { SidebarTourContext, type SidebarTourContextValue } from '@/layouts/SidebarTourContext'
import { EmployeeTour } from '@/shared/ui/EmployeeTour'

interface DashboardLayoutProps {
  role: 'sa' | 'org' | 'employee' | 'vendor'
}

interface MenuSubItem {
  path: string
  label: string
}

interface MenuItem {
  path: string
  label: string
  submenu?: MenuSubItem[]
}

export default function DashboardLayout({ role: layoutRole }: DashboardLayoutProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  /** Desktop: открыта ли flyout-панель при наведении на rail */
  const [isFlyoutOpen, setIsFlyoutOpen] = useState(false)
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isMarketplaceSubmenuOpen, setIsMarketplaceSubmenuOpen] = useState(false)
  const [wasMarketplaceSubmenuManuallyClosed, setWasMarketplaceSubmenuManuallyClosed] = useState(false)
  const [isOrgMarketplaceSubmenuOpen, setIsOrgMarketplaceSubmenuOpen] = useState(false)
  const [wasOrgMarketplaceSubmenuManuallyClosed, setWasOrgMarketplaceSubmenuManuallyClosed] = useState(false)
  const [isCompaniesSubmenuOpen, setIsCompaniesSubmenuOpen] = useState(false)
  const [wasCompaniesSubmenuManuallyClosed, setWasCompaniesSubmenuManuallyClosed] = useState(false)
  const [pendingRequests, setPendingRequests] = useState<any[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(new Set())
  /** Для employee: привязан ли к организации (null = ещё не загружено). Журнал показываем только при true. */
  const [employeeHasOrganization, setEmployeeHasOrganization] = useState<boolean | null>(null)
  const { loading, email, role, userId } = useAuthInfo()
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const notificationsRef = useRef<HTMLDivElement>(null)
  /** Задержка открытия/закрытия flyout, чтобы не мигало при случайном задевании rail */
  const flyoutOpenTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flyoutCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const FLYOUT_HOVER_DELAY_MS = 100
  /** Длительность анимации sidebar (duration-300) — ждём перед запуском Joyride */
  const SIDEBAR_TRANSITION_MS = 350

  /** Открывает sidebar перед туром: mobile — drawer, desktop — flyout. Ждёт окончания анимации. */
  const openSidebarForTour = useCallback(() => {
    const isMobile = window.matchMedia('(max-width: 767px)').matches
    if (isMobile) {
      setIsSidebarOpen(true)
    } else {
      setIsFlyoutOpen(true)
      if (flyoutOpenTimeoutRef.current) {
        clearTimeout(flyoutOpenTimeoutRef.current)
        flyoutOpenTimeoutRef.current = null
      }
      if (flyoutCloseTimeoutRef.current) {
        clearTimeout(flyoutCloseTimeoutRef.current)
        flyoutCloseTimeoutRef.current = null
      }
    }
    return new Promise<void>((resolve) => setTimeout(resolve, SIDEBAR_TRANSITION_MS))
  }, [])

  // Проверка роли и редирект, если не та роль
  useEffect(() => {
    if (loading || !email || !role) return

    const normalizedRole = normalizeRole(email, role) as Role
    const expectedRole: Role = 
      layoutRole === 'sa' ? 'super_admin' :
      layoutRole === 'org' ? 'org_admin' :
      layoutRole === 'vendor' ? 'vendor' : 'employee'

    if (normalizedRole !== expectedRole) {
      if (import.meta.env.DEV) {
        console.info('[LAYOUT] role mismatch, expected:', expectedRole, 'got:', normalizedRole, 'redirecting...')
      }
      goToDashboard(navigate, normalizedRole)
      return
    }

    // Дополнительная проверка для employee: редирект со старых маршрутов /learn на /Employee
    if (normalizedRole === 'employee' && location.pathname.startsWith('/learn')) {
      const newPath = location.pathname.replace('/learn', '/Employee')
      navigate(newPath, { replace: true })
    }
  }, [loading, email, role, layoutRole, navigate, location])

  const handleLogout = () => {
    authService.logout()
    navigate('/auth/login')
  }

  // Загрузка прочитанных уведомлений из localStorage
  useEffect(() => {
    if (layoutRole === 'sa') {
      try {
        const saved = localStorage.getItem('readNotifications')
        if (saved) {
          const ids = JSON.parse(saved) as string[]
          setReadNotificationIds(new Set(ids))
        }
      } catch (err) {
        console.error('Error loading read notifications:', err)
      }
    }
  }, [layoutRole])

  // Загрузка заявок для уведомлений (только для Super Admin)
  useEffect(() => {
    if (layoutRole === 'sa') {
      loadPendingRequests()
      // Обновляем каждые 30 секунд
      const interval = setInterval(loadPendingRequests, 30000)
      return () => clearInterval(interval)
    }
  }, [layoutRole, readNotificationIds])

  // Функция очистки всех уведомлений
  function handleClearAllNotifications() {
    if (pendingRequests.length === 0) return

    // Добавляем все текущие уведомления в список прочитанных
    const newReadIds = new Set(readNotificationIds)
    pendingRequests.forEach(req => {
      newReadIds.add(req.id)
    })

    // Сохраняем в localStorage
    try {
      localStorage.setItem('readNotifications', JSON.stringify(Array.from(newReadIds)))
      setReadNotificationIds(newReadIds)
      
      // Очищаем локальное состояние
      setPendingRequests([])
      setPendingCount(0)
      setIsNotificationsOpen(false)
    } catch (err) {
      console.error('Error saving read notifications:', err)
      notify.error('Ошибка при очистке уведомлений')
    }
  }

  async function loadPendingRequests() {
    try {
      const response = await getPendingNotifications({
        status: 'pending',
        limit: 10,
      })

      if (!response.ok) {
        console.warn('[DashboardLayout] pending-notifications load failed:', response.where, response.error)
        setPendingRequests([])
        setPendingCount(0)
        return
      }

      const unreadRequests = response.items.filter(req => !readNotificationIds.has(req.id))
      setPendingRequests(unreadRequests.slice(0, 10))
      setPendingCount(unreadRequests.length)
    } catch (error) {
      console.error('Error loading pending requests:', error)
    }
  }


  // Автоматически открываем подменю маркетплейса, если мы на одной из его страниц
  // Но только если пользователь не закрыл его вручную
  useEffect(() => {
    if (layoutRole === 'sa') {
      const marketplacePaths = ['/sa/marketplace', '/sa/marketplace-requests', '/sa/marketplace/published', '/sa/marketplace/categories', '/sa/marketplace/validation']
      const isOnMarketplacePage = marketplacePaths.some(path => location.pathname === path || location.pathname.startsWith(path + '/'))
      
      if (isOnMarketplacePage && !wasMarketplaceSubmenuManuallyClosed) {
        setIsMarketplaceSubmenuOpen(true)
      } else if (!isOnMarketplacePage) {
        // Сбрасываем флаг ручного закрытия, когда уходим со страниц маркетплейса
        setWasMarketplaceSubmenuManuallyClosed(false)
      }
    } else if (layoutRole === 'org') {
      const marketplacePaths = ['/org/marketplace', '/org/my-marketplace-items']
      const isOnMarketplacePage = marketplacePaths.some(path => location.pathname === path || location.pathname.startsWith(path + '/'))
      
      if (isOnMarketplacePage && !wasOrgMarketplaceSubmenuManuallyClosed) {
        setIsOrgMarketplaceSubmenuOpen(true)
      } else if (!isOnMarketplacePage) {
        setWasOrgMarketplaceSubmenuManuallyClosed(false)
      }
    }
    
    // Автоматически открываем подменю компаний для super admin
    if (layoutRole === 'sa') {
      const companiesPaths = ['/sa/companies', '/sa/companies/clients', '/sa/companies/vendors', '/sa/companies/users']
      const isOnCompaniesPage = companiesPaths.some(path => location.pathname === path || location.pathname.startsWith(path + '/'))
      
      if (isOnCompaniesPage && !wasCompaniesSubmenuManuallyClosed) {
        setIsCompaniesSubmenuOpen(true)
      } else if (!isOnCompaniesPage) {
        setWasCompaniesSubmenuManuallyClosed(false)
      }
    }
  }, [location.pathname, layoutRole, wasMarketplaceSubmenuManuallyClosed, wasOrgMarketplaceSubmenuManuallyClosed, wasCompaniesSubmenuManuallyClosed])

  // Для employee: загружаем, привязан ли пользователь к организации (вкладка «Журнал» только при привязке)
  useEffect(() => {
    if (layoutRole !== 'employee' || loading || !userId) {
      if (layoutRole !== 'employee') setEmployeeHasOrganization(null)
      return
    }
    let mounted = true
    ;(async () => {
      try {
        // GET /functions/v1/profile — backend сам отфильтрует по caller'у (CurrentOnly)
        const rows = await getMyProfile()
        const me = rows[0] ?? null
        if (mounted) setEmployeeHasOrganization(!!me?.organization_id)
      } catch (err) {
        if (import.meta.env.DEV) console.error('[DashboardLayout] employee org check:', err)
        if (mounted) setEmployeeHasOrganization(false)
      }
    })()
    return () => { mounted = false }
  }, [layoutRole, loading, userId])

  // Очистка таймеров flyout при размонтировании
  useEffect(() => {
    return () => {
      if (flyoutOpenTimeoutRef.current) clearTimeout(flyoutOpenTimeoutRef.current)
      if (flyoutCloseTimeoutRef.current) clearTimeout(flyoutCloseTimeoutRef.current)
    }
  }, [])

  // Close profile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setIsProfileMenuOpen(false)
      }
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(event.target as Node)
      ) {
        setIsNotificationsOpen(false)
      }
    }

    if (isProfileMenuOpen || isNotificationsOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isProfileMenuOpen, isNotificationsOpen])

  const menuItems: { [key: string]: MenuItem[] } = {
    sa: [
      { path: '/sa/dashboard', label: t('nav.dashboard') },
      { 
        path: '/sa/marketplace', 
        label: t('dashboardLayout.menu.sa.marketplace'),
        submenu: [
          { path: '/sa/marketplace', label: 'Все товары' },
          { path: '/sa/marketplace/published', label: 'Опубликованные' },
          { path: '/sa/marketplace/categories', label: 'Категории' },
          { path: '/sa/marketplace-requests', label: 'Заявки' },
          { path: '/sa/marketplace/validation', label: 'Валидация' },
        ]
      },
      { 
        path: '/sa/companies', 
        label: t('dashboardLayout.menu.sa.companies'),
        submenu: [
          // { path: '/sa/companies', label: 'Все компании' },
          { path: '/sa/companies/clients', label: 'Компании' },
          { path: '/sa/companies/vendors', label: 'Продавцы' },
          { path: '/sa/companies/users', label: 'Пользователи' },
        ]
      },
      { path: '/sa/courses', label: t('dashboardLayout.menu.sa.courses') },
      { path: '/sa/course-pricing', label: 'Управление курсами' },
      { path: '/sa/access-requests', label: t('dashboardLayout.menu.sa.accessRequests') },
    ],
    org: [
      { path: '/org/profile', label: 'Профиль' },
      { path: '/org/company', label: 'О компании' },
      { path: '/org/dashboard', label: 'Панель управления' },
      { path: '/org/journals', label: 'Журналы' },
      { 
        path: '/org/marketplace', 
        label: 'Маркетплейс',
        submenu: [
          { path: '/org/marketplace', label: 'Товары' },
          // { path: '/org/marketplace/services', label: 'Услуги' },
          { path: '/org/my-marketplace-items', label: 'Мои товары' },
        ]
      },
      { path: '/org/storage', label: 'Документы' },
    ],
    employee: [
      { path: '/Employee/profile', label: 'Профиль' },
      { path: '/Employee/calendar', label: 'Календарь' },
      { path: '/Employee/courses', label: 'Курсы' },
      ...(employeeHasOrganization === true ? [{ path: '/Employee/journal', label: 'Журнал' }] : []),
    ],
    vendor: [
      { path: '/vendor/profile', label: 'Профиль' },
      { path: '/vendor/company', label: 'О компании' },
      { path: '/vendor/dashboard', label: 'Дашборд' },
      { path: '/vendor/products', label: 'Товары' },
      { path: '/vendor/orders', label: 'Заказы' },
    ],
  }

  const currentItems = menuItems[layoutRole] as MenuItem[]
  
  // Map UserRole to display labels
  const getRoleLabel = () => {
    if (!role) return ''
    if (role === 'super_admin') return t('dashboardLayout.superAdmin')
    if (role === 'org_admin') return t('dashboardLayout.orgAdmin')
    if (role === 'vendor') return 'Продавец'
    return t('dashboardLayout.employee')
  }

  // Иконки для меню
  const getMenuIcon = (path: string) => {
    if (path.includes('dashboard')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      )
    }
    if (path.includes('organizations') || path.includes('companies')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      )
    }
    if (path.includes('users')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      )
    }
    if (path.includes('course-pricing')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    }
    if (path.includes('courses')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      )
    }
    if (path.includes('access-requests') || path.includes('applications')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    }
    if (path.includes('marketplace')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      )
    }
    if (path.includes('schedule') || path.includes('calendar')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      )
    }
    if (path.includes('employees')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      )
    }
    if (path.includes('assignments')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      )
    }
    if (path.includes('checkup') || path.includes('check')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      )
    }
    if (path.includes('results')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    }
    if (path.includes('statistics')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    }
    if (path.includes('reports')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    }
    if (path.includes('journals') || path.includes('journal')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      )
    }
    if (path.includes('company')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      )
    }
    if (path.includes('storage')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      )
    }
    if (path.includes('certificates')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
        </svg>
      )
    }
    if (path.includes('products')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      )
    }
    if (path.includes('orders')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      )
    }
    if (path.includes('profile')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      )
    }
    return null
  }

  const sidebarTourValue = useMemo<SidebarTourContextValue>(
    () => ({ openSidebarForTour }),
    [openSidebarForTour]
  )

  return (
    <SidebarTourContext.Provider value={sidebarTourValue}>
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-900">
      {/* Desktop sidebar - единый контейнер с условным рендерингом */}
      <div
        data-tour-scope="sidebar-desktop"
        className="hidden md:block fixed left-0 top-0 h-dvh z-40"
        onMouseEnter={() => {
          if (flyoutCloseTimeoutRef.current) {
            clearTimeout(flyoutCloseTimeoutRef.current)
            flyoutCloseTimeoutRef.current = null
          }
          flyoutOpenTimeoutRef.current = setTimeout(() => setIsFlyoutOpen(true), FLYOUT_HOVER_DELAY_MS)
        }}
        onMouseLeave={() => {
          if (flyoutOpenTimeoutRef.current) {
            clearTimeout(flyoutOpenTimeoutRef.current)
            flyoutOpenTimeoutRef.current = null
          }
          flyoutCloseTimeoutRef.current = setTimeout(() => setIsFlyoutOpen(false), FLYOUT_HOVER_DELAY_MS)
        }}
      >
        <div className={`h-full flex flex-col bg-gray-800 dark:bg-gray-900 border-r border-gray-700 dark:border-gray-600 shadow-lg transition-all duration-200 ${
          isFlyoutOpen ? 'w-80' : 'w-16'
        }`}>
          {/* Header */}
          <div className="p-3 flex items-center shrink-0">
            <div className="w-11 h-11 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-lg">S</span>
            </div>
            {isFlyoutOpen && (
              <span className="ml-3 text-xl font-bold text-white whitespace-nowrap">SkillPass</span>
            )}
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto pt-2">
            <div className={isFlyoutOpen ? 'px-4 space-y-1' : 'flex flex-col items-center gap-1'}>
              {currentItems.map((item) => {
                const hasSubmenu = item.submenu && item.submenu.length > 0
                const isActive = location.pathname === item.path ||
                  (hasSubmenu && item.submenu?.some((sub: MenuSubItem) => 
                    location.pathname === sub.path || location.pathname.startsWith(sub.path + '/')
                  ))
                const icon = getMenuIcon(item.path)
                
                // Rail mode (collapsed)
                if (!isFlyoutOpen) {
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      title={item.label}
                      className={`h-11 w-11 grid place-items-center rounded-xl transition-all duration-200 hover:bg-white/10 ${
                        isActive ? 'bg-primary text-white shadow-soft' : 'text-gray-300 dark:text-gray-400'
                      }`}
                    >
                      {icon}
                    </Link>
                  )
                }

                // Flyout mode (expanded)
                const isMarketplaceItem = item.path.includes('marketplace')
                const isCompaniesItem = item.path.includes('companies')
                let currentSubmenuOpen = false
                if (isMarketplaceItem) {
                  currentSubmenuOpen = layoutRole === 'sa' ? isMarketplaceSubmenuOpen : isOrgMarketplaceSubmenuOpen
                } else if (isCompaniesItem && layoutRole === 'sa') {
                  currentSubmenuOpen = isCompaniesSubmenuOpen
                }
                const isSubmenuOpen = hasSubmenu && currentSubmenuOpen

                return (
                  <div key={item.path}>
                    {hasSubmenu ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (layoutRole === 'sa') {
                              if (isMarketplaceItem) {
                                const newState = !isMarketplaceSubmenuOpen
                                setIsMarketplaceSubmenuOpen(newState)
                                setWasMarketplaceSubmenuManuallyClosed(!newState)
                              } else if (isCompaniesItem) {
                                const newState = !isCompaniesSubmenuOpen
                                setIsCompaniesSubmenuOpen(newState)
                                setWasCompaniesSubmenuManuallyClosed(!newState)
                              }
                            } else if (layoutRole === 'org' && isMarketplaceItem) {
                              const newState = !isOrgMarketplaceSubmenuOpen
                              setIsOrgMarketplaceSubmenuOpen(newState)
                              setWasOrgMarketplaceSubmenuManuallyClosed(!newState)
                            }
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                            isActive ? 'bg-primary text-white font-medium shadow-soft' : 'text-gray-300 hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {icon && <span className="flex-shrink-0">{icon}</span>}
                            <span className="whitespace-nowrap">{item.label}</span>
                          </div>
                          <svg className={`w-4 h-4 flex-shrink-0 transition-transform ${isSubmenuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                        
                        <div className={`overflow-hidden transition-all duration-200 ${isSubmenuOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                          <div className="ml-4 mt-1 space-y-1 pb-1">
                            {item.submenu?.map((subItem: MenuSubItem) => {
                              const isSubActive = location.pathname === subItem.path || location.pathname.startsWith(subItem.path + '/')
                              return (
                                <Link
                                  key={subItem.path}
                                  to={subItem.path}
                                  className={`flex items-center gap-3 px-4 py-2 rounded-lg transition-all duration-200 text-sm ${
                                    isSubActive ? 'bg-primary/20 text-primary font-medium' : 'text-gray-400 hover:bg-white/10'
                                  }`}
                                >
                                  {subItem.label}
                                </Link>
                              )
                            })}
                          </div>
                        </div>
                      </>
                    ) : (
                      <Link
                        to={item.path}
                        {...(layoutRole === 'employee' && item.path === '/Employee/courses' ? { 'data-tour': 'employee-nav-courses' } : {})}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                          isActive ? 'bg-primary text-white font-medium shadow-soft' : 'text-gray-300 hover:bg-white/10'
                        }`}
                      >
                        {icon && <span className="flex-shrink-0">{icon}</span>}
                        <span className="whitespace-nowrap">{item.label}</span>
                      </Link>
                    )}
                  </div>
                )
              })}
            </div>
          </nav>
        </div>
      </div>

      {/* Mobile drawer — всегда в DOM, анимация через translate (не unmount) */}
      <aside
        data-tour-scope="sidebar-mobile"
        className={`md:hidden flex flex-col h-full fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 shadow-medium overflow-hidden transition-transform duration-300 ease-in-out ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-xl">S</span>
          </div>
          <span className="text-xl font-bold text-gray-900 dark:text-white">SkillPass</span>
          <button onClick={() => setIsSidebarOpen(false)} className="ml-auto" aria-label={t('common.close')}>
            <svg className="w-6 h-6 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <nav className="flex-1 px-4 space-y-1 mt-4">
          {currentItems.map((item) => {
            const hasSubmenu = item.submenu && item.submenu.length > 0
            const isActive = location.pathname === item.path ||
              (hasSubmenu && item.submenu?.some((sub: MenuSubItem) => location.pathname === sub.path || location.pathname.startsWith(sub.path + '/')))
            const isMarketplaceItem = item.path.includes('marketplace')
            const isCompaniesItem = item.path.includes('companies')
            let currentSubmenuOpen = false
            if (isMarketplaceItem) currentSubmenuOpen = layoutRole === 'sa' ? isMarketplaceSubmenuOpen : isOrgMarketplaceSubmenuOpen
            else if (isCompaniesItem && layoutRole === 'sa') currentSubmenuOpen = isCompaniesSubmenuOpen
            const isSubmenuOpen = hasSubmenu && currentSubmenuOpen
            const icon = getMenuIcon(item.path)
            return (
              <div key={item.path}>
                {hasSubmenu ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (layoutRole === 'sa') {
                          if (isMarketplaceItem) {
                            const newState = !isMarketplaceSubmenuOpen
                            setIsMarketplaceSubmenuOpen(newState)
                            if (!newState) setWasMarketplaceSubmenuManuallyClosed(true)
                            else setWasMarketplaceSubmenuManuallyClosed(false)
                          } else if (isCompaniesItem) {
                            const newState = !isCompaniesSubmenuOpen
                            setIsCompaniesSubmenuOpen(newState)
                            if (!newState) setWasCompaniesSubmenuManuallyClosed(true)
                            else setWasCompaniesSubmenuManuallyClosed(false)
                          }
                        } else if (layoutRole === 'org' && isMarketplaceItem) {
                          const newState = !isOrgMarketplaceSubmenuOpen
                          setIsOrgMarketplaceSubmenuOpen(newState)
                          if (!newState) setWasOrgMarketplaceSubmenuManuallyClosed(true)
                          else setWasOrgMarketplaceSubmenuManuallyClosed(false)
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                        isActive ? 'bg-primary text-white font-medium shadow-soft' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {icon && <span className={`flex-shrink-0 ${isActive ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`}>{icon}</span>}
                        <span className="whitespace-nowrap">{item.label}</span>
                      </div>
                      <svg className={`w-4 h-4 transition-transform ${isSubmenuOpen ? 'rotate-180' : ''} ${isActive ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {isSubmenuOpen && (
                      <div className="ml-4 mt-1 space-y-1">
                        {item.submenu?.map((subItem: MenuSubItem) => {
                          const isSubActive = location.pathname === subItem.path || location.pathname.startsWith(subItem.path + '/')
                          return (
                            <Link key={subItem.path} to={subItem.path} onClick={() => setIsSidebarOpen(false)} className={`flex items-center gap-3 px-4 py-2 rounded-lg transition-all duration-200 ${isSubActive ? 'bg-primary/20 text-primary font-medium' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                              <span className="text-sm">{subItem.label}</span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    to={item.path}
                    onClick={() => setIsSidebarOpen(false)}
                    {...(layoutRole === 'employee' && item.path === '/Employee/courses' ? { 'data-tour': 'employee-nav-courses' } : {})}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                      isActive ? 'bg-primary text-white font-medium shadow-soft' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  >
                    {icon && <span className={`flex-shrink-0 ${isActive ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`}>{icon}</span>}
                    <span className="whitespace-nowrap">{item.label}</span>
                  </Link>
                )}
              </div>
            )
          })}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 dark:bg-gray-900 min-w-0 md:ml-16">
        <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex items-center justify-between shadow-soft">
          <div className="flex items-center flex-1 gap-4">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden text-gray-600 dark:text-gray-400"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            {/* Logo for mobile */}
            <div className="md:hidden flex items-center gap-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">S</span>
              </div>
              <span className="text-lg font-bold text-gray-900 dark:text-white">SkillPass</span>
            </div>
          </div>

          {/* Right side actions */}
          <div className="flex items-center gap-3">
            {/* Notifications Bell - только для Super Admin */}
            {layoutRole === 'sa' && (
              <div className="relative" ref={notificationsRef}>
                <button
                  onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                  className="relative p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  {/* Notification badge */}
                  {pendingCount > 0 && (
                    <span className="absolute top-1 right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-semibold">
                      {pendingCount > 9 ? '9+' : pendingCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {isNotificationsOpen && (
                  <div className="absolute right-0 mt-2 w-[500px] bg-white dark:bg-gray-800 rounded-lg shadow-medium border border-gray-200 dark:border-gray-700 z-50 max-h-[600px] overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                          {t('dashboardLayout.notifications.title')}
                        </h3>
                        {pendingRequests.length > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleClearAllNotifications}
                            className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                          >
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            Очистить все
                          </Button>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {pendingCount > 0
                          ? t('dashboardLayout.notifications.pendingCount', { count: pendingCount })
                          : t('dashboardLayout.notifications.noPending')}
                      </p>
                    </div>
                    <div className="overflow-y-auto flex-1">
                      {pendingRequests.length === 0 ? (
                        <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                          <svg className="w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                          </svg>
                          <p>{t('dashboardLayout.notifications.empty')}</p>
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-200 dark:divide-gray-700">
                          {pendingRequests.map((request) => {
                            const isMarketplaceRequest = request.type === 'marketplace_request'
                            const isCoursePurchaseRequest = request.type === 'course_purchase'
                            return (
                              <div
                                key={request.id}
                                className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                                onClick={() => {
                                  setIsNotificationsOpen(false)
                                  if (isMarketplaceRequest) {
                                    navigate('/sa/marketplace-requests')
                                  } else if (isCoursePurchaseRequest) {
                                    navigate('/sa/access-requests')
                                  } else {
                                    navigate('/sa/access-requests')
                                  }
                                }}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                                    isMarketplaceRequest 
                                      ? 'bg-green-100 dark:bg-green-900/30' 
                                      : isCoursePurchaseRequest
                                      ? 'bg-purple-100 dark:bg-purple-900/30'
                                      : 'bg-blue-100 dark:bg-blue-900/30'
                                  }`}>
                                    {isMarketplaceRequest ? (
                                      <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                                      </svg>
                                    ) : isCoursePurchaseRequest ? (
                                      <svg className="w-5 h-5 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                      </svg>
                                    ) : (
                                      <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                                      {isMarketplaceRequest 
                                        ? (request.title || t('dashboardLayout.notifications.marketplaceRequest'))
                                        : isCoursePurchaseRequest
                                        ? (request.title || 'Заявка на покупку курса')
                                        : (request.company_name || request.email)
                                      }
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                      {isCoursePurchaseRequest 
                                        ? `${request.company_name} • ${request.contact_person || request.email}`
                                        : request.email || (isMarketplaceRequest ? request.company_name : '')
                                      }
                                    </p>
                                    {request.message && (
                                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-2 line-clamp-2">
                                        {request.message}
                                      </p>
                                    )}
                                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                                      {new Date(request.created_at).toLocaleDateString('ru-RU', {
                                        day: 'numeric',
                                        month: 'short',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </p>
                                  </div>
                                  <Badge variant="warning" size="sm">
                                    {t('dashboardLayout.notifications.pending')}
                                  </Badge>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                    {pendingRequests.length > 0 && (
                      <div className="p-3 border-t border-gray-200 dark:border-gray-700 space-y-2">
                        {pendingRequests.some(r => r.type === 'access_request') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onClick={() => {
                              setIsNotificationsOpen(false)
                              navigate('/sa/access-requests')
                            }}
                          >
                            Все заявки на доступ
                          </Button>
                        )}
                        {pendingRequests.some(r => r.type === 'marketplace_request') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onClick={() => {
                              setIsNotificationsOpen(false)
                              navigate('/sa/marketplace-requests')
                            }}
                          >
                            Все заявки на товары
                          </Button>
                        )}
                        {pendingRequests.some(r => r.type === 'course_purchase') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onClick={() => {
                              setIsNotificationsOpen(false)
                              navigate('/sa/access-requests')
                            }}
                          >
                            Все заявки на покупку курсов
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Language and Theme Switchers */}
            <div className="flex items-center space-x-2">
              <ThemeSwitcher />
              <LanguageSwitcher />
            </div>

            {/* Profile Button */}
            <div className="relative" ref={profileMenuRef}>
            {loading || !email ? (
              <div className="flex items-center space-x-3 px-4 py-2">
                <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse"></div>
                <div className="hidden md:block">
                  <div className="h-4 w-32 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mb-2"></div>
                  <div className="h-3 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                className="flex items-center space-x-3 px-4 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold">
                    {email.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {email}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {getRoleLabel()}
                  </p>
                </div>
                <svg
                  className={`w-5 h-5 text-gray-600 dark:text-gray-400 transition-transform ${
                    isProfileMenuOpen ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
            )}

            {/* Profile Dropdown Menu */}
            {isProfileMenuOpen && !loading && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-lg shadow-medium border border-gray-200 dark:border-gray-700 py-2 z-50">
                <button
                  onClick={() => {
                    setIsProfileMenuOpen(false)
                    handleLogout()
                  }}
                  className="flex items-center w-full px-4 py-2 text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  <svg className="w-5 h-5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                    />
                  </svg>
                  {t('nav.logout')}
                </button>
              </div>
            )}
          </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      {layoutRole === 'employee' && <EmployeeTour />}
    </div>
    </SidebarTourContext.Provider>
  )
}