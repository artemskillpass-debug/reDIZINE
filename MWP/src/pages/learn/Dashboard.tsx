import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { ru } from 'date-fns/locale'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import { authService } from '@/lib/authService'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import {
  getAssignments,
  getCoursesList,
  getTrainingEventAttendees,
  getTrainingEvents,
} from '@/shared/api/backendReads'

type CourseAssignment = {
  id: string
  course_id: string
  user_id: string
  status: string | null
  progress: number | null
  created_at: string
  course: {
    id: string
    title: string
    description: string | null
    category: string | null
    status: 'published' | 'draft'
    lessons_count: number | null
    duration_minutes: number | null
  }
}

type TrainingEventRecord = {
  event_id: string
  title: string
  description: string | null
  location: string | null
  start_at: string
  end_at: string
  repeat_annually: boolean
  reminder_offset_minutes: number
  course_title: string | null
}

type CalendarOccurrence = {
  event: TrainingEventRecord
  start: Date
  end: Date
}

function cloneWithYear(date: Date, year: number) {
  const cloned = new Date(date.getTime())
  const month = cloned.getMonth()
  cloned.setFullYear(year)
  if (cloned.getMonth() !== month) {
    cloned.setDate(0)
  }
  return cloned
}

function generateOccurrencesForRange(
  event: TrainingEventRecord,
  rangeStart: Date,
  rangeEnd: Date,
): CalendarOccurrence[] {
  const occurrences: CalendarOccurrence[] = []
  const originalStart = new Date(event.start_at)
  const originalEnd = new Date(event.end_at)
  const startYear = event.repeat_annually
    ? Math.max(originalStart.getFullYear(), rangeStart.getFullYear() - 1)
    : originalStart.getFullYear()
  const endYear = event.repeat_annually ? rangeEnd.getFullYear() + 1 : originalStart.getFullYear()

  for (let year = startYear; year <= endYear; year++) {
    const occurrenceStart = cloneWithYear(originalStart, year)
    const occurrenceEnd = cloneWithYear(originalEnd, year)
    if (occurrenceEnd < rangeStart || occurrenceStart > rangeEnd) continue
    occurrences.push({ event, start: occurrenceStart, end: occurrenceEnd })
  }

  return occurrences
}

function getNextOccurrence(
  event: TrainingEventRecord,
  reference: Date,
): CalendarOccurrence | null {
  const originalStart = new Date(event.start_at)
  const originalEnd = new Date(event.end_at)

  if (!event.repeat_annually) {
    if (originalEnd < reference) return null
    return { event, start: originalStart, end: originalEnd }
  }

  let year = originalStart.getFullYear()
  while (year < reference.getFullYear() - 1) {
    year += 1
  }

  for (let i = 0; i < 6; i++) {
    const occurrenceStart = cloneWithYear(originalStart, year + i)
    const occurrenceEnd = cloneWithYear(originalEnd, year + i)
    if (occurrenceEnd < reference) continue
    return { event, start: occurrenceStart, end: occurrenceEnd }
  }

  return null
}

export default function EmployeeDashboard() {
  const [courses, setCourses] = useState<CourseAssignment[]>([])
  const [trainingEvents, setTrainingEvents] = useState<TrainingEventRecord[]>([])
  const [calendarDate, setCalendarDate] = useState(() => new Date())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { loading: authLoading, email } = useAuthInfo()

  useEffect(() => {
    if (!authLoading && email) {
      loadAssignedCourses()
    }
  }, [authLoading, email])

  async function loadAssignedCourses() {
    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError('Пользователь не авторизован')
        setLoading(false)
        return
      }

      // backend ограничивает выборку assignment по caller, фильтр user_id передаём для надёжности
      const [assignments, allCourses] = await Promise.all([
        getAssignments({ user_id: user.id }),
        getCoursesList(),
      ])

      const coursesById = new Map(allCourses.map((c) => [c.id, c]))
      const merged: CourseAssignment[] = []

      for (const a of assignments) {
        const course = coursesById.get(a.course_id)
        if (!course || course.status !== 'published') continue
        merged.push({
          id: a.id,
          course_id: a.course_id,
          user_id: a.user_id,
          status: a.status ?? 'assigned',
          progress: a.progress ?? 0,
          created_at: a.created_at ?? '',
          course: {
            id: course.id,
            title: course.title ?? '',
            description: course.description ?? null,
            category: course.category ?? null,
            status: (course.status === 'published' ? 'published' : 'draft') as
              | 'published'
              | 'draft',
            lessons_count: course.lessons_count ?? null,
            duration_minutes: course.duration_minutes ?? null,
          },
        })
      }

      setCourses(merged)
    } catch (err) {
      console.error('Error loading assigned courses:', err)
      setError('Ошибка загрузки курсов')
      setCourses([])
    } finally {
      setLoading(false)
    }
  }

  const loadTrainingEvents = useCallback(async () => {
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setTrainingEvents([])
        return
      }

      const [attendees, events, allCourses] = await Promise.all([
        getTrainingEventAttendees({ user_id: user.id }),
        getTrainingEvents(),
        getCoursesList(),
      ])

      const eventsById = new Map(events.map((e) => [e.id, e]))
      const coursesById = new Map(allCourses.map((c) => [c.id, c]))

      const normalized: TrainingEventRecord[] = []
      for (const att of attendees) {
        const event = eventsById.get(att.event_id)
        if (!event || !event.start_at || !event.end_at) continue
        const courseTitle = event.course_id
          ? coursesById.get(event.course_id)?.title ?? null
          : null
        normalized.push({
          event_id: event.id,
          title: event.title ?? '',
          description: event.description,
          location: event.location,
          start_at: event.start_at,
          end_at: event.end_at,
          repeat_annually: Boolean(event.repeat_annually),
          reminder_offset_minutes: att.reminder_offset_minutes ?? 60,
          course_title: courseTitle,
        })
      }

      setTrainingEvents(normalized)
    } catch (err) {
      console.error('Error loading training events:', err)
      setTrainingEvents([])
    }
  }, [])

  useEffect(() => {
    if (!authLoading && email) {
      loadTrainingEvents()
    }
  }, [authLoading, email, loadTrainingEvents])

  useEffect(() => {
    if (!('Notification' in window)) return
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (!('Notification' in window)) return
    if (Notification.permission !== 'granted') return
    if (!trainingEvents.length) return

    const now = new Date()
    const occurrences = trainingEvents
      .map((event) => getNextOccurrence(event, now))
      .filter(Boolean) as CalendarOccurrence[]

    if (!occurrences.length) return

    const notifiedRaw = localStorage.getItem('sp_notified_events')
    const notified: Record<string, number> = notifiedRaw ? JSON.parse(notifiedRaw) : {}
    let updated = { ...notified }
    let hasUpdate = false

    occurrences.forEach(({ event, start }) => {
      const diffMinutes = (start.getTime() - now.getTime()) / 60000
      if (diffMinutes <= event.reminder_offset_minutes && diffMinutes > 0) {
        const key = `${event.event_id}-${start.toISOString()}`
        const already = updated[key]
        if (!already || now.getTime() - already > 10 * 60 * 1000) {
          new Notification(event.title, {
            body: `Старт через ${Math.round(diffMinutes)} мин · ${event.course_title ?? 'Обучение'}`,
            tag: key,
          })
          updated = { ...updated, [key]: now.getTime() }
          hasUpdate = true
        }
      }
    })

    if (hasUpdate) {
      localStorage.setItem('sp_notified_events', JSON.stringify(updated))
    }
  }, [trainingEvents])

  const getStatusText = (progress: number | null): string => {
    const prog = progress || 0
    if (prog === 0) return 'Не начат'
    if (prog === 100) return 'Завершен'
    return 'В процессе'
  }

  const getStatusColor = (progress: number | null): string => {
    const prog = progress || 0
    if (prog === 100) return 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
    if (prog > 0) return 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
    return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
  }

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { locale: ru })
    return eachDayOfInterval({ start, end: endOfWeek(start, { locale: ru }) }).map((date) =>
      format(date, 'EEEEEE', { locale: ru }),
    )
  }, [])

  const calendarRangeStart = useMemo(
    () => startOfWeek(startOfMonth(calendarDate), { locale: ru }),
    [calendarDate],
  )
  const calendarRangeEnd = useMemo(
    () => endOfWeek(endOfMonth(calendarDate), { locale: ru }),
    [calendarDate],
  )

  const monthDays = useMemo(() => {
    return eachDayOfInterval({ start: calendarRangeStart, end: calendarRangeEnd })
  }, [calendarRangeStart, calendarRangeEnd])

  const calendarOccurrences = useMemo(() => {
    if (!trainingEvents.length) return []
    const list: CalendarOccurrence[] = []
    trainingEvents.forEach((event) => {
      list.push(...generateOccurrencesForRange(event, calendarRangeStart, calendarRangeEnd))
    })
    return list
  }, [trainingEvents, calendarRangeStart, calendarRangeEnd])

  const groupedByDate = useMemo(() => {
    const map = new Map<string, CalendarOccurrence[]>()
    calendarOccurrences.forEach((occurrence) => {
      const key = format(occurrence.start, 'yyyy-MM-dd')
      const arr = map.get(key) ?? []
      arr.push(occurrence)
      arr.sort((a, b) => a.start.getTime() - b.start.getTime())
      map.set(key, arr)
    })
    return map
  }, [calendarOccurrences])

  function renderDayCell(date: Date) {
    const key = format(date, 'yyyy-MM-dd')
    const dailyEvents = groupedByDate.get(key) ?? []
    const isCurrentMonth = isSameMonth(date, calendarDate)
    const isTodayCell = isSameDay(date, new Date())

    return (
      <div
        key={key}
        className={`min-h-[100px] border border-gray-200 dark:border-gray-700 p-3 transition ${
          isCurrentMonth ? '' : 'opacity-60'
        } ${isTodayCell ? 'bg-primary/5 border-primary/50' : ''}`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className={`text-sm font-medium ${isTodayCell ? 'text-primary' : 'text-gray-700 dark:text-gray-200'}`}>
            {format(date, 'd', { locale: ru })}
          </span>
        </div>
        {dailyEvents.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-gray-500">Нет событий</p>
        ) : (
          <div className="space-y-2">
            {dailyEvents.map(({ event, start, end }) => (
              <div key={`${event.event_id}-${start.toISOString()}`} className="rounded border border-primary/30 bg-primary/5 p-2 text-xs text-gray-700 dark:text-gray-300 space-y-1">
                <p className="font-semibold text-gray-900 dark:text-white truncate">{event.title}</p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {format(start, 'HH:mm')} – {format(end, 'HH:mm')}
                </p>
                {event.course_title && (
                  <p className="text-[11px] text-primary">{event.course_title}</p>
                )}
                {event.repeat_annually && (
                  <p className="text-[10px] text-primary">Ежегодно</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (loading || authLoading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <h1 className="h2 mb-2">Мое обучение</h1>
      <p className="text-gray-600 dark:text-gray-400 mb-8">
        Добро пожаловать! Продолжайте обучение
      </p>

      <Card padding="md" className="mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4 gap-3">
          <div>
            <h2 className="h4">Календарь обучения · {format(calendarDate, 'LLLL yyyy', { locale: ru })}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Здесь отображаются все назначенные мероприятия и тренинги.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCalendarDate(addMonths(calendarDate, -1))}>
              ←
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCalendarDate(new Date())}>
              Сегодня
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCalendarDate(addMonths(calendarDate, 1))}>
              →
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-[1px] bg-gray-200 dark:bg-gray-700 rounded-t-lg overflow-hidden">
          {weekDays.map((day) => (
            <div
              key={day}
              className="bg-white dark:bg-gray-900 text-xs font-semibold uppercase text-center py-2 text-gray-600 dark:text-gray-400"
            >
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-[1px] bg-gray-200 dark:bg-gray-700 rounded-b-lg overflow-hidden">
          {monthDays.map((date) => renderDayCell(date))}
        </div>
      </Card>

      {error && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {courses.length === 0 && !loading ? (
        <Card padding="md">
          <div className="text-center py-12">
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Вам пока не назначены курсы
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-500">
              Обратитесь к администратору для назначения курсов
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {courses.map((assignment) => {
            const progress = assignment.progress || 0
            const statusText = getStatusText(assignment.progress)
            const statusColor = getStatusColor(assignment.progress)

            return (
              <Card key={assignment.id} padding="md">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-2 text-gray-900 dark:text-white">
                      {assignment.course.title}
                    </h3>
                    {assignment.course.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-3 line-clamp-2">
                        {assignment.course.description}
                      </p>
                    )}
                    {assignment.course.category && (
                      <p className="text-xs text-gray-500 dark:text-gray-500 mb-2">
                        Категория: {assignment.course.category}
                      </p>
                    )}
                    <div className="flex items-center gap-4 mb-2">
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-sm text-gray-600 dark:text-gray-400 min-w-[50px]">
                        {progress}%
                      </span>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className={`text-xs px-2 py-1 rounded ${statusColor}`}>
                        {statusText}
                      </span>
                      {assignment.course.lessons_count !== null && (
                        <span className="text-xs text-gray-500 dark:text-gray-500">
                          📚 {assignment.course.lessons_count} уроков
                        </span>
                      )}
                      {assignment.course.duration_minutes !== null && (
                        <span className="text-xs text-gray-500 dark:text-gray-500">
                          ⏱️ {assignment.course.duration_minutes} мин
                        </span>
                      )}
                    </div>
                  </div>
                  <Link to={`/Employee/courses/${assignment.course.id}`}>
                    <Button size="sm">
                      {progress === 0 ? 'Начать' : progress === 100 ? 'Повторить' : 'Продолжить'}
                    </Button>
                  </Link>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
