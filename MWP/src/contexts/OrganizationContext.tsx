import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { authService } from '@/lib/authService'
import {
  getMyProfile,
  getOrganizations,
  getOrgAdminOrganizations,
  type OrganizationListItem,
} from '@/shared/api/backendReads'
import type { Organization } from '@/shared/types'

const STORAGE_KEY = 'activeOrganizationId'

/**
 * Backend (`OrganizationListItem`) не возвращает `bin`, но в UI он опционален.
 * Маппим из backend-ответа в типы приложения.
 */
function toOrganization(raw: OrganizationListItem | null | undefined): Organization | null {
  if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email ?? null,
    bin: undefined,
    status: raw.status,
    type: raw.type as 'client' | 'vendor' | undefined,
    created_at: raw.created_at ?? '',
  }
}

interface OrganizationContextType {
  organizations: Organization[]
  currentOrganization: Organization | null
  switchOrganization: (id: string) => void
  isLoading: boolean
  reload: () => Promise<void>
}

const OrganizationContext = createContext<OrganizationContextType | null>(null)

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const applyCurrentFromList = useCallback((list: Organization[]) => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && list.some((o) => o.id === saved)) {
      setCurrentOrganization(list.find((o) => o.id === saved) ?? null)
      return
    }
    setCurrentOrganization(list[0] ?? null)
    if (list[0]) {
      localStorage.setItem(STORAGE_KEY, list[0].id)
    }
  }, [])

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const meResult = await authService.me()
      if (!meResult.ok || !meResult.user) {
        setOrganizations([])
        setCurrentOrganization(null)
        return
      }
      const userId = meResult.user.user_id

      // 1) Привязки org-admin'а к нескольким организациям
      // GET /functions/v1/org-admin-organizations?user_id=...
      const junctions = await getOrgAdminOrganizations({ user_id: userId }).catch(
        () => [],
      )
      const junctionOrgIds = Array.from(
        new Set(junctions.map((j) => j.organization_id).filter(Boolean)),
      )

      const fromJunction: Organization[] = []
      if (junctionOrgIds.length > 0) {
        // На бэкенде нет фильтра «id IN (...)», поэтому запрашиваем общий список
        // и фильтруем на клиенте.
        const allOrgs = await getOrganizations().catch(() => [])
        const idsSet = new Set(junctionOrgIds)
        for (const o of allOrgs) {
          if (idsSet.has(o.id)) {
            const norm = toOrganization(o)
            if (norm) fromJunction.push(norm)
          }
        }
      }

      // 2) Основная организация из профиля
      const profileRows = await getMyProfile().catch(() => [])
      const primaryOrgId = profileRows[0]?.organization_id ?? null

      if (primaryOrgId && !fromJunction.some((o) => o.id === primaryOrgId)) {
        // GET /functions/v1/organizations?id=... (по id backend поддерживает)
        const primaryRows = await getOrganizations({}).catch(() => [])
        const primary = primaryRows.find((o) => o.id === primaryOrgId)
        const norm = toOrganization(primary)
        if (norm) fromJunction.push(norm)
      }

      const byId = new Map<string, Organization>()
      for (const o of fromJunction) byId.set(o.id, o)
      const merged = [...byId.values()]

      if (merged.length > 0) {
        setOrganizations(merged)
        applyCurrentFromList(merged)
        return
      }

      if (!primaryOrgId) {
        setOrganizations([])
        setCurrentOrganization(null)
        return
      }

      // Fallback: ничего не нашли — пробуем ещё раз через общий список организаций
      const allOrgs = await getOrganizations().catch(() => [])
      const one = toOrganization(allOrgs.find((o) => o.id === primaryOrgId))
      if (!one) {
        setOrganizations([])
        setCurrentOrganization(null)
        return
      }

      setOrganizations([one])
      applyCurrentFromList([one])
    } catch (e) {
      console.error('[OrganizationContext]', e)
      setOrganizations([])
      setCurrentOrganization(null)
    } finally {
      setIsLoading(false)
    }
  }, [applyCurrentFromList])

  useEffect(() => {
    void load()
  }, [load])

  function switchOrganization(id: string) {
    const org = organizations.find((o) => o.id === id)
    if (org) {
      setCurrentOrganization(org)
      localStorage.setItem(STORAGE_KEY, id)
    }
  }

  return (
    <OrganizationContext.Provider
      value={{
        organizations,
        currentOrganization,
        switchOrganization,
        isLoading,
        reload: load,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  )
}

export function useOrganization(): OrganizationContextType {
  const ctx = useContext(OrganizationContext)
  if (!ctx) {
    return {
      organizations: [],
      currentOrganization: null,
      switchOrganization: () => {},
      isLoading: false,
      reload: async () => {},
    }
  }
  return ctx
}
