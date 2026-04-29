import { Outlet, Navigate, useLocation } from 'react-router-dom'
import { LandingNavigation } from '@/components/landing/LandingNavigation'
import { LandingFooter } from '@/components/landing/LandingFooter'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { normalizeRole, routeForRole } from '@/shared/lib/rbac'
import type { Role } from '@/shared/lib/rbac'

export default function PublicLayout() {
  const { loading, email, role } = useAuthInfo()
  const location = useLocation()
  const isHomePage = location.pathname === '/'
  const isPitchPage = location.pathname === '/pitch'

  // Если пользователь авторизован - редиректим сразу, не показывая Header и вкладки
  if (!loading && email && role) {
    const normalizedRole = normalizeRole(email, role) as Role
    const dashboardRoute = routeForRole(normalizedRole)
    
    if (import.meta.env.DEV) {
      console.info('[PUBLIC_LAYOUT] User is authenticated, redirecting to:', dashboardRoute)
    }
    
    return <Navigate to={dashboardRoute} replace />
  }

  // Пока идет проверка аутентификации - показываем только загрузку
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="text-gray-600 dark:text-gray-400">Загрузка...</div>
      </div>
    )
  }

  // Главная и питч — без общего Navigation/Footer (у них свой layout)
  if (isHomePage || isPitchPage) {
    return <Outlet />
  }

  // Неавторизованный пользователь - показываем публичную страницу с новым Navigation и Footer
  return (
    <div className="min-h-screen flex flex-col">
      <LandingNavigation />
      <main className="flex-1">
        <Outlet />
      </main>
      <LandingFooter />
    </div>
  )
}

