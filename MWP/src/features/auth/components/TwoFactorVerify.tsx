import { useRef, useState, useCallback, useEffect, type KeyboardEvent, type ClipboardEvent } from 'react'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import { authService } from '@/lib/authService'

type TwoFactorVerifyProps = {
  challengeId: string
  onSuccess: (user: {
    user_id: string
    email: string
    role: string
    organization_id: string
  }) => void
}

const CELL_COUNT = 6

export function TwoFactorVerify({ challengeId, onSuccess }: TwoFactorVerifyProps) {
  const [digits, setDigits] = useState<string[]>(() => Array(CELL_COUNT).fill(''))
  const [backupMode, setBackupMode] = useState(false)
  const [backupValue, setBackupValue] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const inputsRef = useRef<(HTMLInputElement | null)[]>([])

  const focusFirst = useCallback(() => {
    inputsRef.current[0]?.focus()
  }, [])

  useEffect(() => {
    if (!backupMode) {
      focusFirst()
    }
  }, [backupMode, focusFirst])

  const clearOtp = () => {
    setDigits(Array(CELL_COUNT).fill(''))
    focusFirst()
  }

  const submit = async (code: string) => {
    if (!code.trim()) return
    setLoading(true)
    setError('')
    const result = await authService.verify2FALogin(challengeId, code.trim())
    setLoading(false)
    if (!result.ok || !result.user) {
      setError(
        result.error === 'challenge_expired'
          ? 'Срок действия кода истёк. Войдите снова с email и паролем.'
          : 'Неверный код. Попробуйте снова.',
      )
      if (backupMode) {
        setBackupValue('')
      } else {
        clearOtp()
      }
      return
    }
    onSuccess(result.user)
  }

  const handleOtpChange = (index: number, value: string) => {
    const d = value.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[index] = d
    setDigits(next)
    if (d && index < CELL_COUNT - 1) {
      inputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus()
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CELL_COUNT)
    if (text.length === 0) return
    const next = text.split('').concat(Array(CELL_COUNT).fill('')).slice(0, CELL_COUNT)
    setDigits(next)
    const last = Math.min(text.length, CELL_COUNT) - 1
    inputsRef.current[last]?.focus()
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <Card padding="lg" className="w-full text-center">
        <h1 className="font-bold text-xl md:text-2xl mb-2 text-neutral dark:text-white">
          Двухфакторная аутентификация
        </h1>
        <p className="text-gray-600 dark:text-gray-400 text-sm mb-6">
          {backupMode
            ? 'Введите резервный код (как в Google Authenticator при настройке)'
            : 'Введите 6-значный код из Google Authenticator'}
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm">
            {error}
          </div>
        )}

        {backupMode ? (
          <div className="space-y-4 text-left">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Резервный код
            </label>
            <input
              type="text"
              autoComplete="one-time-code"
              value={backupValue}
              onChange={(e) => setBackupValue(e.target.value.toUpperCase())}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono tracking-wider"
              placeholder="XXXX-XXXX"
            />
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                size="lg"
                isLoading={loading}
                className="w-full"
                onClick={() => void submit(backupValue.trim())}
              >
                Подтвердить
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className="flex justify-center gap-2"
              onPaste={handlePaste}
            >
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    inputsRef.current[i] = el
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  autoFocus={i === 0}
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  className="w-10 h-12 sm:w-12 text-center text-lg font-semibold border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              ))}
            </div>
            <Button
              type="button"
              size="lg"
              isLoading={loading}
              className="w-full"
              onClick={() => void submit(digits.join(''))}
            >
              Подтвердить
            </Button>
          </div>
        )}

        <button
          type="button"
          className="mt-4 text-sm text-primary hover:underline"
          onClick={() => {
            setBackupMode(!backupMode)
            setError('')
            clearOtp()
            setBackupValue('')
          }}
        >
          {backupMode ? 'Использовать одноразовый 6-значный код' : 'Использовать резервный код'}
        </button>
      </Card>
    </div>
  )
}
