import { Navigate, useLocation } from 'react-router-dom'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { Role, normalizeRole, routeForRole } from '@/shared/lib/rbac'

interface ProtectedRouteProps {
  children: React.ReactNode
  roles?: Role[]
}

/**
 * Защищённый роут с проверкой ролей
 */
export default function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { loading, email, role } = useAuthInfo()
  const location = useLocation()

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Загрузка...</div>
  }

  if (!email || !role) {
    const returnTo = location.pathname + location.search
    if (import.meta.env.DEV) {
      console.info('[PROTECTED] redirect to login, returnTo:', returnTo)
    }
    return <Navigate to={`/auth/login?next=${encodeURIComponent(returnTo)}`} replace />
  }

  // Нормализуем роль с учётом email-листа
  const normalizedRole = normalizeRole(email, role)

  // Если указаны допустимые роли - проверяем
  if (roles && roles.length > 0) {
    if (!roles.includes(normalizedRole)) {
      if (import.meta.env.DEV) {
        console.info('[PROTECTED] unauthorized, role:', normalizedRole, 'allowed:', roles)
      }
      // Редиректим на dashboard пользователя
      return <Navigate to={routeForRole(normalizedRole)} replace />
    }
  }

  return <>{children}</>
}
