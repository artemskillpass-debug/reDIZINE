import { authService } from '@/lib/authService'
import { getProfiles } from './backendReads'
import {
  adminAddUser,
  adminDeleteUser,
  type AdminAddUserResponse,
  type AdminDeleteUserSingleResponse,
} from './usersApi'

export type UserRole = 'employee' | 'org_admin' | 'super_admin'

export interface UserProfile {
  id: string
  full_name: string | null
  email: string | null
  role: UserRole | null
  organization_id: string | null
  created_at: string
  created_by: string | null
}

/**
 * Получить список пользователей, созданных текущим супер-админом + самого себя.
 *
 * Источник: GET /functions/v1/profiles. Бэкенд не принимает фильтр `created_by`,
 * поэтому фильтруем на клиенте.
 */
export async function saFetchMyUsers(): Promise<UserProfile[]> {
  const me = await authService.me()

  if (!me.ok || !me.user?.user_id) {
    console.error('[saFetchMyUsers] auth error:', me.error)
    throw new Error(me.error || 'Not authenticated')
  }

  const currentUserId = me.user.user_id
  const profiles = await getProfiles()

  const filtered = profiles.filter(
    (p) => p.created_by === currentUserId || p.id === currentUserId,
  )

  filtered.sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0
    return tb - ta
  })

  return filtered.map<UserProfile>((p) => ({
    id: p.id,
    full_name: p.full_name,
    email: p.email,
    role: (p.role as UserRole | null) ?? null,
    organization_id: p.organization_id,
    created_at: p.created_at ?? '',
    created_by: p.created_by,
  }))
}

/**
 * Создать нового пользователя через backend API (бывший admin-add-user).
 * Ответ совместим со старым shape: { ok, user_id, userId, ... }.
 */
export async function saCreateUser(payload: {
  email: string
  password: string
  full_name?: string
  fullName?: string
  company_id?: string | null
  org_id?: string | null
  make_org_admin?: boolean
}): Promise<AdminAddUserResponse> {
  const data = await adminAddUser({
    email: payload.email,
    password: payload.password,
    fullName: payload.fullName || payload.full_name || null,
    full_name: payload.full_name || payload.fullName || null,
    company_id: payload.company_id ?? null,
    org_id: payload.org_id ?? payload.company_id ?? null,
    make_org_admin: payload.make_org_admin ?? false,
  })

  if (!data?.ok) {
    throw new Error(data?.error || 'Failed to create user')
  }

  return data
}

/**
 * Удалить пользователя через backend API (бывший admin-delete-user).
 */
export async function saDeleteUser(user_id: string): Promise<AdminDeleteUserSingleResponse> {
  const data = await adminDeleteUser(user_id)
  if (!data?.ok) {
    throw new Error(data?.error || 'Failed to delete user')
  }
  return data
}
