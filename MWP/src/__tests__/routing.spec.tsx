import { describe, it, expect } from 'vitest'
import { routeForRole, normalizeRole, isSuperAdminEmail, SUPER_ADMIN_EMAILS } from '@/shared/lib/rbac'

describe('RBAC routing', () => {
  it('routeForRole возвращает правильный путь для super_admin', () => {
    expect(routeForRole('super_admin')).toBe('/sa/dashboard')
  })

  it('routeForRole возвращает правильный путь для org_admin', () => {
    expect(routeForRole('org_admin')).toBe('/org/profile')
  })

  it('routeForRole возвращает правильный путь для employee', () => {
    expect(routeForRole('employee')).toBe('/Employee/profile')
  })

  it('routeForRole возвращает путь employee по умолчанию', () => {
    expect(routeForRole(null)).toBe('/Employee/profile')
    expect(routeForRole(undefined)).toBe('/Employee/profile')
  })
})

describe('Super Admin Email Detection', () => {
  it('email-based escalation is disabled on frontend', () => {
    expect(SUPER_ADMIN_EMAILS.size).toBe(0)
    expect(isSuperAdminEmail('admin@gmail.com')).toBe(false)
    expect(isSuperAdminEmail(null)).toBe(false)
    expect(isSuperAdminEmail(undefined)).toBe(false)
  })
})

describe('Role Normalization', () => {
  it('normalizeRole respects backend super_admin role', () => {
    expect(normalizeRole('admin@gmail.com', 'super_admin')).toBe('super_admin')
  })

  it('normalizeRole respects backend org_admin role', () => {
    expect(normalizeRole('user@example.com', 'org_admin')).toBe('org_admin')
  })

  it('normalizeRole respects backend vendor role', () => {
    expect(normalizeRole('vendor@example.com', 'vendor')).toBe('vendor')
  })

  it('normalizeRole returns employee by default', () => {
    expect(normalizeRole('admin@gmail.com', null)).toBe('employee')
    expect(normalizeRole('user@example.com', 'employee')).toBe('employee')
  })
})
