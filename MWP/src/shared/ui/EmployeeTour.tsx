/**
 * Guided tour для роли employee: подсказки на /Employee/profile и /Employee/courses.
 * Показывается 1 раз на каждый визит route (перезагрузка или переход туда-обратно), без localStorage.
 *
 * - shownForPath: in-memory, не показывать повторно на том же pathname до перехода/перезагрузки
 * - Обработка закрытия: status FINISHED/SKIPPED, action close
 * - Sidebar открыт перед туром (profile), target видим
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import Joyride, { STATUS, ACTIONS } from 'react-joyride'
import { useSidebarForTour } from '@/layouts/SidebarTourContext'
import { waitForTourTarget, pickVisibleElement } from '@/shared/utils/tourUtils'

const PROFILE_TARGET = '[data-tour="employee-nav-courses"]'
const JOYRIDE_Z_INDEX = 20000

export function EmployeeTour() {
  const location = useLocation()
  const sidebarCtx = useSidebarForTour()
  const [run, setRun] = useState(false)
  const [courseStepTarget, setCourseStepTarget] = useState<string>('[data-tour="employee-course-start"]')
  const [tourKey, setTourKey] = useState(0)
  const [shownForPath, setShownForPath] = useState<Record<string, boolean>>({})
  const mountedRef = useRef(true)
  const shownForPathRef = useRef<Record<string, boolean>>({})

  const pathname = location.pathname
  const isProfile = pathname === '/Employee/profile'
  const isCourses = pathname === '/Employee/courses'

  // Завершение тура: скрыть попап и отметить pathname как показанный
  const finishTour = useCallback((currentPath: string) => {
    setRun(false)
    setShownForPath((prev) => {
      const next = { ...prev, [currentPath]: true }
      shownForPathRef.current = next
      return next
    })
  }, [])

  const handleCallback = useCallback(
    (data: { status?: string; action?: string; type?: string }) => {
      const { status, action } = data
      const isClosed =
        status === STATUS.FINISHED ||
        status === STATUS.SKIPPED ||
        action === ACTIONS.CLOSE ||
        action === 'close'
      if (isClosed) {
        finishTour(pathname)
      }
    },
    [pathname, finishTour]
  )

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      setRun(false)
    }
  }, [])

  // Запуск тура: только если ещё не показали на этом pathname
  useEffect(() => {
    if (!isProfile && !isCourses) return
    if (shownForPath[pathname]) return

    let cancelled = false

    const startTour = async () => {
      try {
        if (isProfile && sidebarCtx) {
          await sidebarCtx.openSidebarForTour()
          if (cancelled || !mountedRef.current) return
        }

        const coursesSelector =
          '[data-tour="employee-course-start"], [data-tour="employee-course-card"]'
        const selector = isProfile ? PROFILE_TARGET : coursesSelector

        await waitForTourTarget(selector, { pickVisible: true, timeoutMs: 12000 })
        if (cancelled || !mountedRef.current) return

        if (isCourses) {
          const el = pickVisibleElement(coursesSelector)
          const tourAttr = el?.getAttribute('data-tour')
          setCourseStepTarget(
            tourAttr === 'employee-course-start'
              ? '[data-tour="employee-course-start"]'
              : '[data-tour="employee-course-card"]'
          )
          if (cancelled || !mountedRef.current) return
          await new Promise((r) => setTimeout(r, 50))
          if (cancelled || !mountedRef.current) return
        } else {
          await new Promise((r) => setTimeout(r, 100))
          if (cancelled || !mountedRef.current) return
        }

        if (shownForPathRef.current[pathname]) return
        setTourKey((k) => k + 1)
        setRun(true)
      } catch {
        if (import.meta.env.DEV) {
          console.warn('[EmployeeTour] Target not found or timeout, tour skipped')
        }
      }
    }

    startTour()
    return () => {
      cancelled = true
    }
  }, [isProfile, isCourses, pathname, shownForPath, sidebarCtx])

  const stepsProfile = [
    {
      target: PROFILE_TARGET,
      content: 'Начните обучение — нажмите «Курсы»',
      placement: 'right' as const,
      disableBeacon: true,
    },
  ]

  const stepsCourses = [
    {
      target: courseStepTarget,
      content: 'Нажмите «Начать», чтобы приступить к обучению',
      placement: 'bottom' as const,
      disableBeacon: true,
    },
  ]

  const steps = isProfile ? stepsProfile : isCourses ? stepsCourses : []

  if (steps.length === 0) return null

  return (
    <Joyride
      key={tourKey}
      run={run}
      steps={steps}
      callback={handleCallback}
      continuous
      showSkipButton
      disableOverlayClose
      scrollToFirstStep
      styles={{
        options: {
          zIndex: JOYRIDE_Z_INDEX,
        },
      }}
      locale={{
        back: 'Назад',
        close: 'Закрыть',
        last: 'Готово',
        next: 'Далее',
        skip: 'Пропустить',
      }}
    />
  )
}
