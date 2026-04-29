import { NavigateFunction } from 'react-router-dom'
import { Role, routeForRole, normalizeRole } from './rbac'

/**
 * Переход на dashboard по роли
 */
export const goToDashboard = (navigate: NavigateFunction, role: Role | string | null | undefined) => {
  const to = routeForRole(role)
  if (import.meta.env.DEV) {
    console.info('[NAV] goToDashboard', role, '→', to)
  }
  navigate(to, { replace: true })
}

// Re-export normalizeRole for convenience
export { normalizeRole }

