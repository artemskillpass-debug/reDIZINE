import { Navigate } from 'react-router-dom'
import { useAuthInfo } from '@/hooks/useAuthInfo'

export function ProtectedRouteSuperAdmin({ children }: { children: JSX.Element }) {
  const { loading, role } = useAuthInfo()

  if (loading) return <div>Загрузка…</div>

  if (role !== 'super_admin') return <Navigate to="/" replace />

  return <>{children}</>
}
