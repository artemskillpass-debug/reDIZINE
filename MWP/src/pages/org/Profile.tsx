import { useState, useEffect } from 'react'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import Card from '@/shared/ui/Card'
import { authService } from '@/lib/authService'
import { useOrganization } from '@/contexts/OrganizationContext'
import { getProfiles } from '@/shared/api/backendReads'

type Profile = {
  full_name: string | null
  organization_id: string | null
  position: string | null
}

export default function OrgAdminProfile() {
  const { loading, email } = useAuthInfo()
  const [profile, setProfile] = useState<Profile | null>(null)
  const {
    organizations,
    currentOrganization,
    switchOrganization,
    isLoading: orgLoading,
  } = useOrganization()

  useEffect(() => {
    if (!loading) {
      loadProfile()
    }
  }, [loading])

  async function loadProfile() {
    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const profiles = await getProfiles({ id: user.id })
      const profileData = profiles[0] as Profile | undefined

      if (profileData) setProfile(profileData)
    } catch (err) {
      console.error('Ошибка загрузки профиля:', err)
    }
  }

  const userName = profile?.full_name || email || 'Администратор организации'

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto">
      <h1 className="h2 mb-8">Профиль</h1>

      <Card padding="lg" className="mb-6">
        <div className="flex flex-col items-center text-center">
          <div className="w-24 h-24 bg-primary rounded-full flex items-center justify-center mb-4">
            <span className="text-4xl font-bold text-white">
              {email ? email.charAt(0).toUpperCase() : 'A'}
            </span>
          </div>
          <h2 className="h3 mb-2 break-words">{userName}</h2>
          <span className="px-3 py-1 bg-primary-light text-primary rounded-full text-sm font-semibold mb-4">
            Администратор организации
          </span>
          <div className="space-y-1 text-gray-600 dark:text-gray-400">
            <p className="break-all">
              <span className="font-medium">Email:</span> {email || 'Не указан'}
            </p>
            {profile?.position && (
              <p>
                <span className="font-medium">Должность:</span> {profile.position}
              </p>
            )}
            <p>
              <span className="font-medium">Роль:</span> Администратор организации
            </p>
          </div>
        </div>
      </Card>

      <Card padding="lg" className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="h4">Организации</h3>
          {!orgLoading && organizations.length > 0 && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {organizations.length}{' '}
              {organizations.length === 1
                ? 'организация'
                : organizations.length < 5
                  ? 'организации'
                  : 'организаций'}
            </span>
          )}
        </div>
        {orgLoading ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg w-full" />
            <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg w-3/4" />
          </div>
        ) : organizations.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Нет доступных организаций. Обратитесь к администратору SkillPass.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {organizations.map((org) => {
              const isActive = currentOrganization?.id === org.id
              return (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => switchOrganization(org.id)}
                  className={[
                    'w-full text-left p-4 rounded-xl border-2 transition-all duration-150',
                    isActive
                      ? 'border-primary bg-primary-light dark:bg-primary/10'
                      : 'border-gray-200 dark:border-gray-700 hover:border-primary/50 dark:hover:border-primary/40 bg-white dark:bg-gray-800',
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={[
                          'font-semibold truncate',
                          isActive ? 'text-primary' : 'text-gray-900 dark:text-white',
                        ].join(' ')}
                      >
                        {org.name}
                      </p>
                    </div>
                    {isActive && (
                      <span className="shrink-0 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </Card>

      <Card padding="lg" className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="h4">Информация об организации</h3>
        </div>
        {orgLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
          </div>
        ) : currentOrganization ? (
          <div className="space-y-3">
            <div>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Название:
              </span>
              <p className="text-gray-900 dark:text-white">{currentOrganization.name}</p>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Email:
              </span>
              <p className="text-gray-900 dark:text-white">
                {currentOrganization.email || 'Не указан'}
              </p>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                ИНН / БИН:
              </span>
              <p className="text-gray-900 dark:text-white">
                {currentOrganization.bin || 'Не указан'}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-gray-500">Выберите организацию выше</p>
        )}
      </Card>
    </div>
  )
}
