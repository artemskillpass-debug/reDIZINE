import { useAuthInfo } from '@/hooks/useAuthInfo'
import { TwoFactorSetup } from '@/features/auth/components/TwoFactorSetup'
import Card from '@/shared/ui/Card'
import Loading from '@/shared/ui/Loading'

export default function SuperAdminProfile() {
  const { loading, email, role } = useAuthInfo()

  if (loading) {
    return <Loading fullScreen />
  }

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
          <h2 className="h3 mb-2 break-words">{email || 'Супер-администратор'}</h2>
          <span className="px-3 py-1 bg-primary-light text-primary rounded-full text-sm font-semibold mb-4">
            {role === 'super_admin' ? 'Супер-администратор' : role}
          </span>
          <div className="space-y-1 text-gray-600 dark:text-gray-400">
            <p className="break-all">
              <span className="font-medium">Email:</span> {email || 'Не указан'}
            </p>
            <p>
              <span className="font-medium">Роль:</span>{' '}
              {role === 'super_admin' ? 'Супер-администратор' : role}
            </p>
          </div>
        </div>
      </Card>

      <details className="mb-6 group">
        <summary className="cursor-pointer text-sm font-medium text-gray-600 dark:text-gray-400 list-none flex items-center gap-2">
          <span className="text-lg transition-transform group-open:rotate-90">▶</span>
          Двухфакторная аутентификация (2FA)
        </summary>
        <Card padding="lg" className="mt-4">
          <TwoFactorSetup />
        </Card>
      </details>

      <div className="grid md:grid-cols-2 gap-6">
        <Card padding="lg">
          <h3 className="h4 mb-4">Доступные права</h3>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center">
              <svg className="w-5 h-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Управление организациями
            </li>
            <li className="flex items-center">
              <svg className="w-5 h-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Управление курсами
            </li>
            <li className="flex items-center">
              <svg className="w-5 h-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Управление пользователями
            </li>
            <li className="flex items-center">
              <svg className="w-5 h-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Обработка заявок
            </li>
            <li className="flex items-center">
              <svg className="w-5 h-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Полный доступ к платформе
            </li>
          </ul>
        </Card>

        <Card padding="lg">
          <h3 className="h4 mb-4">Статистика</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-700">
              <span className="text-gray-600 dark:text-gray-400">Организаций</span>
              <span className="font-semibold text-lg">-</span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-700">
              <span className="text-gray-600 dark:text-gray-400">Курсов</span>
              <span className="font-semibold text-lg">-</span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-700">
              <span className="text-gray-600 dark:text-gray-400">Пользователей</span>
              <span className="font-semibold text-lg">-</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600 dark:text-gray-400">Активность</span>
              <span className="font-semibold text-lg text-green-600">Активен</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}


