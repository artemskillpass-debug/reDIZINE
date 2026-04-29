import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Card from '@/shared/ui/Card'
import { authService } from '@/lib/authService'
import type { AuthUser } from '@/lib/authService'
import { getRecaptchaToken, isRecaptchaConfigured } from '@/lib/recaptcha'
import { TwoFactorVerify } from '@/features/auth/components/TwoFactorVerify'

function RecaptchaComplianceNotice() {
  if (!isRecaptchaConfigured()) return null
  return (
    <p className="mt-4 text-center text-[11px] leading-snug text-gray-500 dark:text-gray-500">
      <Trans
        i18nKey="auth.login.recaptchaNotice"
        components={{
          privacy: (
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:opacity-90"
            />
          ),
          terms: (
            <a
              href="https://policies.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:opacity-90"
            />
          ),
        }}
      />
    </p>
  )
}

export default function Login() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [show2FA, setShow2FA] = useState(false)
  const [twoFAChallengeId, setTwoFAChallengeId] = useState<string | null>(null)

  const goAfterLogin = async (user: AuthUser) => {
    const { normalizeRole, routeForRole } = await import('@/shared/lib/rbac')
    const normalizedRole = normalizeRole(user.email, user.role)
    const targetRoute = routeForRole(normalizedRole)
    const searchParams = new URLSearchParams(window.location.search)
    const nextPath = searchParams.get('next')
    if (
      nextPath &&
      (
        (normalizedRole === 'super_admin' && nextPath.startsWith('/sa/')) ||
        (normalizedRole === 'org_admin' && nextPath.startsWith('/org/')) ||
        (normalizedRole === 'vendor' && nextPath.startsWith('/vendor/')) ||
        (normalizedRole === 'employee' && (nextPath.startsWith('/Employee') || nextPath.startsWith('/learn')))
      )
    ) {
      navigate(nextPath, { replace: true })
    } else {
      navigate(targetRoute || '/Employee/profile', { replace: true })
    }
  }

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    if (import.meta.env.DEV) console.log('recaptcha:', isRecaptchaConfigured() ? 'on' : 'off')
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      let recaptchaToken = ''
      if (isRecaptchaConfigured()) {
        try {
          recaptchaToken = await getRecaptchaToken('login')
        } catch (reErr) {
          console.error('reCAPTCHA execute:', reErr)
          setError('Не удалось пройти проверку reCAPTCHA. Обновите страницу и попробуйте снова.')
          setIsLoading(false)
          return
        }
      }

      const result = await authService.login(
        formData.email,
        formData.password,
        recaptchaToken,
      )

      if (result.requires_2fa && result.challenge_id) {
        setTwoFAChallengeId(result.challenge_id)
        setShow2FA(true)
        setIsLoading(false)
        return
      }

      if (!result.ok) {
        let errorMessage = result.error || 'Ошибка входа'

        if (result.where?.includes('recaptcha') || /recaptcha/i.test(result.error || '')) {
          errorMessage = 'Проверка безопасности не пройдена. Попробуйте ещё раз или с другой сети.'
        } else if (
          result.error?.toLowerCase().includes('invalid') ||
          result.error?.toLowerCase().includes('credentials') ||
          result.error?.toLowerCase().includes('not found') ||
          result.error?.toLowerCase().includes('password')
        ) {
          errorMessage = 'Неверный email или пароль'
        } else if (result.error?.toLowerCase().includes('too many')) {
          errorMessage = 'Слишком много попыток. Попробуйте позже.'
        }

        setError(errorMessage)
        setIsLoading(false)
        return
      }

      if (!result.user) {
        setError('Не удалось получить данные пользователя')
        setIsLoading(false)
        return
      }

      await goAfterLogin(result.user)
    } catch (err: unknown) {
      let errorMessage = 'Ошибка подключения к серверу'

      if (err instanceof Error) {
        if (
          err.message.includes('Failed to fetch') ||
          err.message.includes('ERR_TIMED_OUT') ||
          err.message.includes('NetworkError')
        ) {
          errorMessage = 'Ошибка сети: не удалось подключиться к серверу. Проверьте интернет-соединение.'
        } else {
          errorMessage = err.message
        }
      }

      console.error('Ошибка входа:', err)
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setFormData(prev => ({
      ...prev,
      [e.target.name]: value,
    }))
  }

  if (show2FA && twoFAChallengeId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center py-20 px-4">
        <TwoFactorVerify
          challengeId={twoFAChallengeId}
          onSuccess={user => {
            void goAfterLogin(user)
          }}
        />
        <RecaptchaComplianceNotice />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-20 px-4">
        <div className="w-full max-w-md">
          <Card padding="lg" className="w-full">
            <div className="text-center mb-8">
              <h1 className="font-bold text-2xl md:text-3xl mb-2 text-neutral dark:text-white">
                {t('auth.login.title')}
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                {t('auth.login.subtitle')}
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label={t('auth.login.email')}
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="your@email.com"
                required
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('auth.login.password')}
                  <span className="text-red-500 ml-1">*</span>
                </label>
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    required
                    className="w-full px-4 py-2 pr-10 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 focus:outline-none transition-colors"
                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  >
                  {showPassword ? (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
                </div>
              </div>

              <Button type="submit" size="lg" isLoading={isLoading} className="w-full">
                {t('auth.login.submit')}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
              {t('auth.login.noAccount')}{' '}
              <Link to="/access-request" className="text-primary hover:underline">
                {t('nav.accessRequest')}
              </Link>
            </div>

            <RecaptchaComplianceNotice />
          </Card>
        </div>
    </div>
  )
}
