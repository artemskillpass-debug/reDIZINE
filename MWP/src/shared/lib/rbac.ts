export type Role = 'super_admin' | 'org_admin' | 'employee' | 'vendor'

/**
 * Маршрут для роли
 */
export const routeForRole = (role: Role | string | null | undefined): string => {
  if (role === 'super_admin') return '/sa/dashboard'
  if (role === 'org_admin') return '/org/profile'
  if (role === 'vendor') return '/vendor/profile'
  return '/Employee/profile'
}

/**
 * Источник истины по super_admin теперь только backend.
 * На фронте email больше не влияет на авторизацию.
 */
export const SUPER_ADMIN_EMAILS = new Set<string>()

export const isSuperAdminEmail = (_email: string | null | undefined): boolean => false

/**
 * Нормализация роли опирается только на роль, которую прислал backend.
 */
export const normalizeRole = (
  _email: string | null | undefined,
  role: string | null | undefined
): Role => {
  if (role === 'super_admin') return 'super_admin'
  if (role === 'org_admin') return 'org_admin'
  if (role === 'vendor') return 'vendor'
  return 'employee'
}
