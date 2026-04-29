import { Navigate } from 'react-router-dom'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { normalizeRole, routeForRole } from '@/shared/lib/rbac'
import { authService } from '@/lib/authService'
import type { Role } from '@/shared/lib/rbac'

interface PublicRouteGuardProps {
  children: React.ReactNode
}

/**
 * Защита публичных страниц от авторизованных пользователей.
 * Если пользователь авторизован — редиректит на его панель.
 * Если нет — показывает публичную страницу.
 */
export default function PublicRouteGuard({ children }: PublicRouteGuardProps) {
  const { loading, email, role } = useAuthInfo()

  // Нет токена — сразу показываем публичную страницу, без запроса к backend
  if (!authService.isAuthenticated()) {
    return <>{children}</>
  }

  // Есть токен, ждём загрузки данных пользователя
  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Загрузка...</div>
  }

  // Авторизован — редиректим на его дашборд
  if (email && role) {
    const normalizedRole = normalizeRole(email, role) as Role
    const dashboardRoute = routeForRole(normalizedRole)

    if (import.meta.env.DEV) {
      console.info('[PUBLIC_GUARD] User is authenticated, redirecting to:', dashboardRoute)
    }

    return <Navigate to={dashboardRoute} replace />
  }

  // Токен есть, но me() вернул ошибку (невалидный) — показываем страницу
  return <>{children}</>
}
