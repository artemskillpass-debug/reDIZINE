import { useState, useEffect } from 'react'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import Card from '@/shared/ui/Card'
import { authService } from '@/lib/authService'
import { getMyProfile, getOrganizations } from '@/shared/api/backendReads'

type Organization = {
  id: string
  name: string
  email: string | null
  bin: string | null
}

type Profile = {
  full_name: string | null
  organization_id: string | null
}

export default function EmployeeProfile() {
  const { loading, email } = useAuthInfo()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [loadingOrg, setLoadingOrg] = useState(true)

  useEffect(() => {
    if (!loading) {
      loadProfileAndOrganization()
    }
  }, [loading])

  async function loadProfileAndOrganization() {
    setLoadingOrg(true)
    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const profiles = await getMyProfile()
      const profileData = profiles[0] ?? null

      if (!profileData) {
        setLoadingOrg(false)
        return
      }

      setProfile({
        full_name: profileData.full_name,
        organization_id: profileData.organization_id,
      })

      if (!profileData.organization_id) {
        setLoadingOrg(false)
        return
      }

      // Бэкенд не отдаёт `bin` через /organizations, поэтому возьмём что есть.
      const orgs = await getOrganizations()
      const org = orgs.find((o) => o.id === profileData.organization_id)
      if (org) {
        setOrganization({
          id: org.id,
          name: org.name ?? '',
          email: org.email ?? null,
          bin: null,
        })
      }
    } catch (err) {
      console.error('Ошибка загрузки организации:', err)
    } finally {
      setLoadingOrg(false)
    }
  }

  const userName = profile?.full_name || email || 'Сотрудник'

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto">
      <h1 className="h2 mb-8">Профиль</h1>

      <Card padding="lg" className="mb-6">
        <div className="flex flex-col items-center text-center">
          <div className="w-24 h-24 bg-primary rounded-full flex items-center justify-center mb-4">
            <span className="text-4xl font-bold text-white">
              {email ? email.charAt(0).toUpperCase() : 'E'}
            </span>
          </div>
          <h2 className="h3 mb-2 break-words">{userName}</h2>
          <span className="px-3 py-1 bg-primary-light text-primary rounded-full text-sm font-semibold mb-4">
            Сотрудник
          </span>
          <div className="space-y-1 text-gray-600 dark:text-gray-400">
            <p className="break-all">
              <span className="font-medium">Email:</span> {email || 'Не указан'}
            </p>
            <p>
              <span className="font-medium">Роль:</span> Сотрудник
            </p>
          </div>
        </div>
      </Card>

      <Card padding="lg" className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="h4">Информация об организации</h3>
        </div>
        {loadingOrg ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
          </div>
        ) : organization ? (
          <div className="space-y-3">
            <div>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Название:
              </span>
              <p className="text-gray-900 dark:text-white">{organization.name}</p>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Email:
              </span>
              <p className="text-gray-900 dark:text-white">
                {organization.email || 'Не указан'}
              </p>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                ИНН / БИН:
              </span>
              <p className="text-gray-900 dark:text-white">
                {organization.bin || 'Не указан'}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-gray-500">Организация не найдена</p>
        )}
      </Card>
    </div>
  )
}
