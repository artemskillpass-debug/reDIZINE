import { useState, useEffect, useMemo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { ru } from 'date-fns/locale'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Badge from '@/shared/ui/Badge'
import { authService } from '@/lib/authService'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { useBriefingEvents } from '@/hooks/useBriefingEvents'
import {
  getCoursesList,
  getTrainingEventAttendees,
  getTrainingEvents,
} from '@/shared/api/backendReads'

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

const BRIEFING_TYPE_TITLES: Record<string, string> = {
  intro: 'Вводный инструктаж',
  primary: 'Первичный инструктаж',
  repeat: 'Повторный инструктаж',
}

/** Нормализация события инструктажа в формат календаря (одно событие в день scheduled_at) */
function briefingEventToCalendarRecord(be: { id: string; briefing_type?: string; scheduled_at: string; status: string; location?: string | null; description?: string | null }): TrainingEventRecord {
  const start = new Date(be.scheduled_at)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const title = BRIEFING_TYPE_TITLES[be.briefing_type ?? 'intro'] ?? 'Инструктаж'
  return {
    event_id: be.id,
    title,
    description: be.description ?? null,
    location: be.location ?? null,
    start_at: start.toISOString(),
    end_at: end.toISOString(),
    repeat_annually: false,
    reminder_offset_minutes: 60,
    course_title: null,
  }
}

export default function EmployeeCalendar() {
  const { t } = useTranslation()
  const [trainingEvents, setTrainingEvents] = useState<TrainingEventRecord[]>([])
  const { events: briefingEvents, loading: briefingLoading } = useBriefingEvents()
  const [calendarDate, setCalendarDate] = useState(() => new Date())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { loading: authLoading, email } = useAuthInfo()
  const [selectedEvent, setSelectedEvent] = useState<CalendarOccurrence | null>(null)
  const [isEventModalOpen, setIsEventModalOpen] = useState(false)

  useEffect(() => {
    if (!authLoading && email) {
      loadTrainingEvents()
    }
  }, [authLoading, email])

  const loadTrainingEvents = useCallback(async () => {
    setLoading(true)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setTrainingEvents([])
        setLoading(false)
        return
      }

      // Бэкенд не отдаёт join'ы, поэтому делаем три отдельных запроса и склеиваем по id.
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
      setError('Ошибка загрузки мероприятий')
    } finally {
      setLoading(false)
    }
  }, [])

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

  const briefingCalendarRecords = useMemo(
    () => briefingEvents.map((be) => briefingEventToCalendarRecord(be)),
    [briefingEvents]
  )
  const allCalendarEvents = useMemo(
    () => [...trainingEvents, ...briefingCalendarRecords],
    [trainingEvents, briefingCalendarRecords]
  )
  const calendarOccurrences = useMemo(() => {
    if (!allCalendarEvents.length) return []
    const list: CalendarOccurrence[] = []
    allCalendarEvents.forEach((event) => {
      list.push(...generateOccurrencesForRange(event, calendarRangeStart, calendarRangeEnd))
    })
    return list
  }, [allCalendarEvents, calendarRangeStart, calendarRangeEnd])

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

  // Ближайшие мероприятия - события на ближайшие 6 месяцев
  const upcomingEvents = useMemo(() => {
    const now = new Date()
    const future = addMonths(now, 6)
    const occurrences: CalendarOccurrence[] = []
    allCalendarEvents.forEach((event) => {
      occurrences.push(...generateOccurrencesForRange(event, now, future))
    })
    return occurrences.sort((a, b) => a.start.getTime() - b.start.getTime()).slice(0, 10)
  }, [allCalendarEvents])

  function renderDayCell(date: Date) {
    const key = format(date, 'yyyy-MM-dd')
    const dailyEvents = groupedByDate.get(key) ?? []
    const isCurrentMonth = isSameMonth(date, calendarDate)
    const isTodayCell = isSameDay(date, new Date())
    const hasEvents = dailyEvents.length > 0

    return (
      <button
        key={key}
        onClick={() => {
          if (hasEvents && dailyEvents.length > 0) {
            setSelectedEvent(dailyEvents[0])
            setIsEventModalOpen(true)
          }
        }}
        className={`aspect-square rounded-lg border-2 relative transition hover:bg-gray-50 dark:hover:bg-gray-800 flex flex-col items-center justify-center ${
          isTodayCell
            ? 'border-purple-500 dark:border-purple-500 bg-purple-50 dark:bg-purple-900/20'
            : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900'
        } ${isCurrentMonth ? '' : 'opacity-60'} ${hasEvents ? 'cursor-pointer' : ''}`}
      >
        <span
          className={`text-sm font-medium ${
            isTodayCell ? 'text-purple-600 dark:text-purple-400' : 'text-gray-700 dark:text-gray-200'
          }`}
        >
          {format(date, 'd', { locale: ru })}
        </span>
        {hasEvents && (
          <span className="absolute bottom-2 left-1/2 transform -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-orange-500"></span>
        )}
      </button>
    )
  }

  if (loading || briefingLoading || authLoading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-gray-500">Загрузка расписания...</div>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="h2 mb-2">{t('org.schedule.title')}</h1>
          <p className="text-gray-600 dark:text-gray-400">
            {t('org.schedule.subtitle')}
          </p>
        </div>
      </div>

      {error && (
        <Card padding="md" className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8">
        {/* Календарь - левая колонка (2/3 ширины) */}
        <Card padding="md" className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="h4">{format(calendarDate, 'LLLL yyyy', { locale: ru })}</h2>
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

          {/* Заголовки дней недели */}
          <div className="grid grid-cols-7 gap-2 mb-2">
            {weekDays.map((day) => (
              <div
                key={day}
                className="text-xs font-semibold uppercase text-center py-2 text-gray-600 dark:text-gray-400"
              >
                {day}
              </div>
            ))}
          </div>
          {/* Календарная сетка */}
          <div className="grid grid-cols-7 gap-2">
            {monthDays.map((date) => renderDayCell(date))}
          </div>
          
          {/* Легенда */}
          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-purple-500"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Сегодня</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-500"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Есть события</span>
            </div>
          </div>
        </Card>

        {/* Ближайшие мероприятия - правая колонка (1/3 ширины) */}
        <Card padding="md" className="max-h-[620px] overflow-hidden flex flex-col">
          <h2 className="h4 mb-3">Ближайшие мероприятия</h2>
          <div className="space-y-3 overflow-y-auto pr-2">
            {upcomingEvents.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-500">Пока нет запланированных событий.</p>
            ) : (
              upcomingEvents.map(({ event, start, end }) => (
                <div
                  key={`${event.event_id}-${start.toISOString()}`}
                  className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{event.title}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {format(start, "d MMMM 'в' HH:mm", { locale: ru })} · {format(end, 'HH:mm')}
                      </p>
                      {event.repeat_annually && (
                        <p className="text-[11px] text-primary">Повторяется ежегодно</p>
                      )}
                    </div>
                  </div>
                  {event.course_title && (
                    <p className="text-xs text-primary">Курс: {event.course_title}</p>
                  )}
                  {event.location && (
                    <p className="text-xs text-gray-500 dark:text-gray-400">📍 {event.location}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>
        <Card padding="md" className="xl:col-span-3">
          <h2 className="h4 mb-4">Все мероприятия</h2>
        {allCalendarEvents.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-500">
            Пока нет запланированных мероприятий.
          </p>
        ) : (
          <div className="space-y-3 max-h-[360px] overflow-y-auto pr-2">
            {allCalendarEvents
              .slice()
              .sort((a, b) => parseISO(a.start_at).getTime() - parseISO(b.start_at).getTime())
              .map((event) => {
                const start = parseISO(event.start_at)
                const end = parseISO(event.end_at)
                return (
                  <div key={event.event_id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{event.title}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {format(start, "d MMMM yyyy 'в' HH:mm", { locale: ru })} · {format(end, 'HH:mm')}
                        </p>
                        {event.repeat_annually && (
                          <p className="text-[11px] text-primary mt-1">Повторяется ежегодно</p>
                        )}
                      </div>
                    </div>
                    {event.course_title && (
                      <p className="text-xs text-primary">Курс: {event.course_title}</p>
                    )}
                    {event.location && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">📍 {event.location}</p>
                    )}
                  </div>
                )
              })}
          </div>
        )}
      </Card>
      </div>

      {/* Модальное окно с подробной информацией о мероприятии */}
      <Modal
        isOpen={isEventModalOpen}
        onClose={() => {
          setIsEventModalOpen(false)
          setSelectedEvent(null)
        }}
        title={selectedEvent ? selectedEvent.event.title : "Мероприятие"}
        size="md"
      >
        {selectedEvent && (
          <div className="space-y-4">
            {/* Дата и время */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Дата начала
                  </p>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {format(selectedEvent.start, "d MMMM yyyy", { locale: ru })}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {format(selectedEvent.start, "HH:mm")}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Дата окончания
                  </p>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {format(selectedEvent.end, "d MMMM yyyy", { locale: ru })}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {format(selectedEvent.end, "HH:mm")}
                  </p>
                </div>
              </div>
            </div>

            {/* Курс */}
            {selectedEvent.event.course_title && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Связанный курс
                </p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedEvent.event.course_title}
                </p>
              </div>
            )}

            {/* Локация */}
            {selectedEvent.event.location && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Локация
                </p>
                <p className="text-sm text-gray-900 dark:text-white">
                  📍 {selectedEvent.event.location}
                </p>
              </div>
            )}

            {/* Описание */}
            {selectedEvent.event.description && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Описание
                </p>
                <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
                  {selectedEvent.event.description}
                </p>
              </div>
            )}

            {/* Повторение ежегодно */}
            {selectedEvent.event.repeat_annually && (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Повторяется ежегодно</span>
              </div>
            )}

            {/* Напоминание */}
            {selectedEvent.event.reminder_offset_minutes && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Напоминание
                </p>
                <p className="text-sm text-gray-900 dark:text-white">
                  За {selectedEvent.event.reminder_offset_minutes} минут до начала
                </p>
              </div>
            )}
          </div>
        )}
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsEventModalOpen(false)
              setSelectedEvent(null)
            }}
          >
            Закрыть
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}

