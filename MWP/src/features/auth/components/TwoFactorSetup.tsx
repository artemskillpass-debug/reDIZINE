import { useState, useEffect } from 'react'
import Button from '@/shared/ui/Button'
import { setup2FA, verifySetup, disable2FA, getTwoFAStatus } from '../hooks/useTwoFactor'
import { BackupCodes } from './BackupCodes'

type Step = 'idle' | 'showQr' | 'showBackups' | 'done'

type TwoFactorSetupProps = {
  onDone?: () => void
  on2FAStateChange?: (enabled: boolean) => void
}

export function TwoFactorSetup({ onDone, on2FAStateChange }: TwoFactorSetupProps) {
  const [step, setStep] = useState<Step>('idle')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [statusLoading, setStatusLoading] = useState(true)
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [backups, setBackups] = useState<string[] | null>(null)
  const [code, setCode] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [isEnabled, setIsEnabled] = useState(false)

  useEffect(() => {
    let cancel = false
    ;(async () => {
      try {
        const s = await getTwoFAStatus()
        if (!cancel && s.ok) {
          setIsEnabled(Boolean(s.two_factor_enabled))
        }
      } catch {
        // без статуса — только локальный flow
      } finally {
        if (!cancel) setStatusLoading(false)
      }
    })()
    return () => {
      cancel = true
    }
  }, [])

  const startSetup = async () => {
    setError('')
    setLoading(true)
    try {
      const r = await setup2FA()
      if (!r.secret || !r.qr_code_url) {
        setError('Не удалось начать настройку')
        return
      }
      setSecret(r.secret)
      setQrUrl(r.qr_code_url)
      setStep('showQr')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка запроса')
    } finally {
      setLoading(false)
    }
  }

  const confirmEnable = async () => {
    setError('')
    if (code.length < 6) {
      setError('Введите 6-значный код')
      return
    }
    setLoading(true)
    try {
      const r = await verifySetup(code)
      if (!r.success || !r.backup_codes?.length) {
        setError('Неверный код или ошибка сервера')
        return
      }
      setBackups(r.backup_codes)
      setStep('showBackups')
      setIsEnabled(true)
      on2FAStateChange?.(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Неверный код')
    } finally {
      setLoading(false)
    }
  }

  const copyAll = () => {
    if (!backups) return
    void navigator.clipboard.writeText(backups.join('\n'))
  }

  const finishBackups = () => {
    setStep('done')
    onDone?.()
  }

  const doDisable = async () => {
    setError('')
    if (disableCode.length < 6) {
      setError('Введите текущий TOTP')
      return
    }
    setLoading(true)
    try {
      await disable2FA(disableCode)
      setIsEnabled(false)
      setDisableCode('')
      on2FAStateChange?.(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Неверный код')
    } finally {
      setLoading(false)
    }
  }

  if (statusLoading) {
    return <p className="text-sm text-gray-500">Загрузка…</p>
  }

  if (isEnabled && step !== 'showQr' && step !== 'showBackups') {
    return (
      <div className="space-y-3 text-left">
        <p className="text-sm text-gray-600 dark:text-gray-400">Двухфакторная аутентификация включена.</p>
        <div className="space-y-2">
          <label className="text-sm font-medium">Код из приложения для отключения</label>
          <input
            type="text"
            inputMode="numeric"
            className="w-full max-w-xs px-3 py-2 border rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
            value={disableCode}
            onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="button" size="md" isLoading={loading} variant="secondary" onClick={() => void doDisable()}>
          Отключить 2FA
        </Button>
      </div>
    )
  }

  if (step === 'showBackups' && backups) {
    return (
      <div className="space-y-4 text-left max-w-lg">
        <div className="p-3 rounded-lg bg-amber-100/90 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-sm text-amber-950 dark:text-amber-100">
          Сохраните эти коды. Они показываются только один раз.
        </div>
        <BackupCodes codes={backups} onCopyAll={copyAll} />
        <Button type="button" className="w-full" size="lg" onClick={finishBackups}>
          Я сохранил коды
        </Button>
      </div>
    )
  }

  if (step === 'showQr' && qrUrl && secret) {
    return (
      <div className="space-y-4 text-left max-w-lg">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Отсканируйте QR в Google Authenticator или введите секрет вручную.
        </p>
        <div className="flex justify-center">
          <img src={qrUrl} alt="QR" className="w-48 h-48 object-contain border rounded bg-white" />
        </div>
        <p className="text-xs break-all font-mono bg-gray-100 dark:bg-gray-800 p-2 rounded">{secret}</p>
        <div className="space-y-2">
          <label className="text-sm font-medium">Код из приложения</label>
          <input
            type="text"
            inputMode="numeric"
            className="w-full max-w-xs px-3 py-2 border rounded-lg"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <Button type="button" isLoading={loading} onClick={() => void confirmEnable()}>
            Подтвердить и включить 2FA
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3 text-left">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Защитите аккаунт: подключите приложение-аутентификатор (TOTP).
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="button" isLoading={loading} onClick={() => void startSetup()}>
        Настроить 2FA
      </Button>
    </div>
  )
}
