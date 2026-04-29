/**
 * Точка входа «Журнал» для сотрудника.
 * Роут /Employee/journal — выбор из 3 журналов инструктажей.
 * Вложенные: /Employee/journal/intro, /primary, /repeat — таблицы журналов.
 * Доступ только для сотрудников, привязанных к организации.
 */
import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { authService } from '@/lib/authService'
import { getMyProfile } from '@/shared/api/backendReads'

export default function JournalLayout() {
  const navigate = useNavigate()
  const [allowed, setAllowed] = useState<boolean | null>(null)

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const user = await authService.getCurrentUser()
        if (!mounted || !user) {
          if (mounted) setAllowed(false)
          return
        }
        const profiles = await getMyProfile()
        const orgId = profiles[0]?.organization_id ?? null
        if (mounted) setAllowed(!!orgId)
      } catch {
        if (mounted) setAllowed(false)
      }
    })()
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (allowed === false) {
      navigate('/Employee/profile', { replace: true })
    }
  }, [allowed, navigate])

  if (allowed === null) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[200px]">
        <div className="animate-pulse text-gray-500 dark:text-gray-400">Загрузка...</div>
      </div>
    )
  }
  if (allowed === false) {
    return null
  }
  return <Outlet />
}
