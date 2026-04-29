import { Navigate } from 'react-router-dom'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { isSuperAdminEmail } from '@/shared/lib/rbac'

/**
 * Guard для роутов супер-админа.
 * Проверяет роль из backend JWT через useAuthInfo (GET /functions/v1/auth/me).
 */
export function ProtectedRouteSuperAdmin({ children }: { children: JSX.Element }) {
  const { loading, email, role } = useAuthInfo()

  if (loading) {
    return <div style={{ padding: 24 }}>Проверка прав супер-админа…</div>
  }

  const superEmail = (import.meta.env.VITE_SUPERADMIN_EMAIL as string | undefined)?.toLowerCase()
  const byRole = role === 'super_admin'
  const byEmail = !!email && !!superEmail && email.toLowerCase() === superEmail
  const byEmailList = isSuperAdminEmail(email)

  if (!byRole && !byEmail && !byEmailList) {
    return (
      <div style={{ maxWidth: 720, margin: '48px auto', padding: 24 }}>
        <h1 style={{ marginBottom: 8 }}>Нет доступа к панели супер-админа</h1>
        <ul>
          <li>Ваша роль: <b>{role ?? '—'}</b> (нужна <b>super_admin</b>).</li>
          <li>Ваш email: <b>{email ?? '—'}</b></li>
        </ul>
      </div>
    )
  }

  return children
}
