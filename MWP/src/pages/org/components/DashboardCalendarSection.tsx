import { useState, useEffect, useMemo } from 'react'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Input from '@/shared/ui/Input'
import ConfirmCard from '@/shared/ui/ConfirmCard'
// READ — backendReads, WRITE — реальные backend endpoints.
import { apiClient } from '@/lib/apiClient'
import {
  getProfiles,
  getCoursesList,
  getTrainingEventAttendees,
} from '@/shared/api/backendReads'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import {
  createBriefingEvent,
  deleteBriefingEvent,
  updateBriefingEventSchedule,
} from '@/shared/api/briefingsApi'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  differenceInHours,
} from 'date-fns'
import { ru } from 'date-fns/locale'

type CalendarEvent = {
  id: string
  title: string
  description: string | null
  location: string | null
  start_at: string
  end_at: string
  repeat_annually: boolean
  event_type?: string | null
  status?: string | null
  course: {
    id: string
    title: string | null
  } | null
  attendees: Array<{
    user_id: string
    status: string | null
    profiles: {
      full_name: string | null
      email: string | null
    } | null
  }>
}

type CalendarOccurrence = {
  event: CalendarEvent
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
  event: CalendarEvent,
  rangeStart: Date,
  rangeEnd: Date,
): CalendarOccurrence[] {
  const occurrences: CalendarOccurrence[] = []
  const originalStart = parseISO(event.start_at)
  const originalEnd = parseISO(event.end_at)
  const startYear = event.repeat_annually
    ? Math.max(originalStart.getFullYear(), rangeStart.getFullYear() - 1)
    : originalStart.getFullYear()
  const endYear = event.repeat_annually ? rangeEnd.getFullYear() + 1 : originalStart.getFullYear()

  for (let year = startYear; year <= endYear; year++) {
    const occurrenceStart = cloneWithYear(originalStart, year)
    const occurrenceEnd = cloneWithYear(originalEnd, year)
    if (occurrenceEnd < rangeStart || occurrenceStart > rangeEnd) continue
    occurrences.push({
      event,
      start: occurrenceStart,
      end: occurrenceEnd,
    })
  }

  return occurrences
}

export interface DashboardCalendarSectionProps {
  currentMonth: Date
  setCurrentMonth: (date: Date | ((prev: Date) => Date)) => void
  events: CalendarEvent[]
  organizationId: string | null
  onRefresh: () => Promise<void>
}

export default function DashboardCalendarSection({ currentMonth, setCurrentMonth, events, organizationId, onRefresh }: DashboardCalendarSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [editingBriefingEventId, setEditingBriefingEventId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [employees, setEmployees] = useState<any[]>([])
  const [courses, setCourses] = useState<any[]>([])
  const [selectedDate, setSelectedDate] = useState<Date | null>(() => new Date())
  const [activeTab, setActiveTab] = useState<'calendar' | 'events'>('calendar')
  const [eventDeleteConfirm, setEventDeleteConfirm] = useState<{isOpen: boolean, eventId: string | null, eventType?: string | null, onConfirm: (() => void) | null}>({
    isOpen: false,
    eventId: null,
    eventType: null,
    onConfirm: null
  })
  const [form, setForm] = useState<{
    title: string
    description: string
    location: string
    courseId: string
    startAt: string
    endAt: string
    attendeeIds: string[]
    reminderMinutes: number
    repeatAnnually: boolean
    eventType: string
    /** Создание инструктажа ПБ: внеплановый/целевой */
    fireBriefingType: '' | 'fire_unplanned' | 'fire_targeted'
    fireEmployeeId: string
    /** Создание инструктажа ОТ: внеплановый/целевой */
    laborBriefingType: '' | 'labor_unplanned' | 'labor_targeted'
    laborEmployeeId: string
    /** Причина проведения внепланового ОТ */
    laborUnplannedReason: string
    /** АТЗ: инструктаж (ручное создание из календаря) */
    atzBriefingType: '' | 'atz_instruction'
    atzEmployeeId: string
  }>({
    title: '',
    description: '',
    location: '',
    courseId: '',
    startAt: '',
    endAt: '',
    attendeeIds: [],
    reminderMinutes: 60,
    repeatAnnually: false,
    eventType: '',
    fireBriefingType: '',
    fireEmployeeId: '',
    laborBriefingType: '',
    laborEmployeeId: '',
    laborUnplannedReason: '',
    atzBriefingType: '',
    atzEmployeeId: '',
  })

  useEffect(() => {
    if (organizationId) {
      loadEmployees()
      loadCourses()
    }
  }, [organizationId])

  async function loadEmployees() {
    if (!organizationId) return
    try {
      const data = await getProfiles({ organization_id: organizationId })
      const list = (data ?? [])
        .filter((p: any) => p.role === 'employee')
        .sort((a: any, b: any) => (a.full_name ?? '').localeCompare(b.full_name ?? ''))
      setEmployees(list as any[])
    } catch (err) {
      console.warn('[DashboardCalendarSection] loadEmployees failed:', err)
      setEmployees([])
    }
  }

  async function loadCourses() {
    try {
      const data = await getCoursesList({})
      const filtered = (data ?? [])
        .filter((c: any) => c.status === 'published')
        .sort((a: any, b: any) => (a.title ?? '').localeCompare(b.title ?? ''))
      setCourses(filtered as any[])
    } catch (err) {
      console.warn('[DashboardCalendarSection] loadCourses failed:', err)
      setCourses([])
    }
  }

  const calendarRangeStart = useMemo(
    () => startOfWeek(startOfMonth(currentMonth), { locale: ru }),
    [currentMonth],
  )
  const calendarRangeEnd = useMemo(
    () => endOfWeek(endOfMonth(currentMonth), { locale: ru }),
    [currentMonth],
  )

  const monthDays = useMemo(() => {
    return eachDayOfInterval({ start: calendarRangeStart, end: calendarRangeEnd })
  }, [calendarRangeStart, calendarRangeEnd])

  const calendarOccurrences = useMemo(() => {
    const list: CalendarOccurrence[] = []
    events.forEach((event: any) => {
      list.push(...generateOccurrencesForRange(event, calendarRangeStart, calendarRangeEnd))
    })
    return list
  }, [events, calendarRangeStart, calendarRangeEnd])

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

  const selectedDateEvents = useMemo(() => {
    if (!selectedDate) return []
    const key = format(selectedDate, 'yyyy-MM-dd')
    return groupedByDate.get(key) || []
  }, [selectedDate, groupedByDate])

  const calendarKPIs = useMemo(() => {
    const now = startOfDay(new Date())
    const upcoming = calendarOccurrences.filter((occ) => isAfter(occ.start, now)).length
    const today = calendarOccurrences.filter((occ) => isSameDay(occ.start, now)).length
    const total = calendarOccurrences.length
    
    // Подсчёт перегрузок (даты с более чем 3 событиями одновременно)
    const overloadedDates = new Set<string>()
    groupedByDate.forEach((events, dateKey) => {
      const timeSlots = new Map<string, number>()
      events.forEach((occ) => {
        const timeKey = format(occ.start, 'HH:mm')
        timeSlots.set(timeKey, (timeSlots.get(timeKey) || 0) + 1)
      })
      if (Array.from(timeSlots.values()).some((count) => count > 2)) {
        overloadedDates.add(dateKey)
      }
    })
    
    return {
      total,
      today,
      upcoming,
      overloaded: overloadedDates.size,
    }
  }, [calendarOccurrences, groupedByDate])

  const nextEvent = useMemo(() => {
    const now = new Date()
    const upcoming = calendarOccurrences
      .filter((occ) => isAfter(occ.start, now))
      .sort((a, b) => a.start.getTime() - b.start.getTime())[0]
    
    if (!upcoming) return null
    
    const hoursUntil = differenceInHours(upcoming.start, now)
    return {
      occurrence: upcoming,
      hoursUntil: Math.max(0, hoursUntil),
    }
  }, [calendarOccurrences])

  const upcomingEvents = useMemo(() => {
    const now = new Date()
    const future = addMonths(now, 6)
    const occurrences: CalendarOccurrence[] = []
    events.forEach((event: any) => {
      occurrences.push(...generateOccurrencesForRange(event, now, future))
    })
    return occurrences.sort((a, b) => a.start.getTime() - b.start.getTime()).slice(0, 10)
  }, [events])

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { locale: ru })
    return eachDayOfInterval({ start, end: endOfWeek(start, { locale: ru }) }).map((date) =>
      format(date, 'EEEEEE', { locale: ru }),
    )
  }, [])

  function handleOpenModal(date?: Date) {
    setEditingEventId(null)
    const baseDate = date ?? new Date()
    const start = new Date(baseDate)
    start.setMinutes(0, 0, 0)
    const end = new Date(start.getTime() + 60 * 60 * 1000)

    setForm({
      title: '',
      description: '',
      location: '',
      courseId: '',
      startAt: format(start, "yyyy-MM-dd'T'HH:mm"),
      endAt: format(end, "yyyy-MM-dd'T'HH:mm"),
      attendeeIds: [],
      reminderMinutes: 60,
      repeatAnnually: false,
      eventType: '',
      fireBriefingType: '',
      fireEmployeeId: '',
      laborBriefingType: '',
      laborEmployeeId: '',
      laborUnplannedReason: '',
    })
    setIsModalOpen(true)
  }

  async function handleEditEvent(eventId: string) {
    const event = events.find((e: any) => e.id === eventId)
    if (!event) return

    const isBriefing = isBriefingEventType(event.event_type)
    if (isBriefing) {
      setEditingBriefingEventId(eventId)
      setEditingEventId(null)
      setForm({
        title: event.title || '',
        description: event.description || '',
        location: event.location || '',
        courseId: '',
        startAt: event.start_at ? format(parseISO(event.start_at), "yyyy-MM-dd'T'HH:mm") : '',
        endAt: event.end_at ? format(parseISO(event.end_at), "yyyy-MM-dd'T'HH:mm") : '',
        attendeeIds: [],
        reminderMinutes: 60,
        repeatAnnually: false,
        eventType: event.event_type || 'briefing_intro',
        fireBriefingType: '',
        fireEmployeeId: '',
        laborBriefingType: '',
        laborEmployeeId: '',
        laborUnplannedReason: '',
        atzBriefingType: '',
        atzEmployeeId: '',
      })
      setIsModalOpen(true)
      return
    }

    let attendeesData: any[] = []
    try {
      const all = await getTrainingEventAttendees({})
      attendeesData = (all ?? []).filter((a: any) => a.event_id === eventId)
    } catch (err) {
      console.warn('[DashboardCalendarSection] load attendees failed:', err)
    }

    const attendeeIds = attendeesData.map((a: any) => a.user_id)
    const reminderMinutes = attendeesData.length > 0
      ? attendeesData[0].reminder_offset_minutes || 60
      : 60

    setEditingBriefingEventId(null)
    setEditingEventId(eventId)
    setForm({
      title: event.title || '',
      description: event.description || '',
      location: event.location || '',
      courseId: event.course_id || '',
      startAt: event.start_at ? format(parseISO(event.start_at), "yyyy-MM-dd'T'HH:mm") : '',
      endAt: event.end_at ? format(parseISO(event.end_at), "yyyy-MM-dd'T'HH:mm") : '',
      attendeeIds: attendeeIds,
      reminderMinutes: reminderMinutes,
      repeatAnnually: Boolean(event.repeat_annually),
      eventType: event.event_type || '',
      fireBriefingType: '',
      fireEmployeeId: '',
      laborBriefingType: '',
      laborEmployeeId: '',
      laborUnplannedReason: '',
    })
    setIsModalOpen(true)
  }

  function handleToggleAttendee(id: string) {
    setForm((prev) => {
      const exists = prev.attendeeIds.includes(id)
      return {
        ...prev,
        attendeeIds: exists ? prev.attendeeIds.filter((item) => item !== id) : [...prev.attendeeIds, id],
      }
    })
  }

  async function handleCreateEvent() {
    if (!organizationId) return

    // Создание инструктажа ПБ (внеплановый/целевой)
    if (!editingEventId && !editingBriefingEventId && (form.fireBriefingType === 'fire_unplanned' || form.fireBriefingType === 'fire_targeted')) {
      if (!form.fireEmployeeId) {
        notify.warn('Выберите сотрудника')
        return
      }
      if (!form.startAt) {
        notify.warn('Укажите дату и время проведения')
        return
      }
      setSaving(true)
      try {
        const data = await createBriefingEvent('fire', {
          employee_id: form.fireEmployeeId,
          briefing_type: form.fireBriefingType,
          scheduled_at: new Date(form.startAt).toISOString(),
        })
        if (data?.ok === false) throw new Error(data.error || data.where || 'Не удалось создать')
        notify.success('Инструктаж по ПБ назначен')
        setIsModalOpen(false)
        setForm({ title: '', description: '', location: '', courseId: '', startAt: '', endAt: '', attendeeIds: [], reminderMinutes: 60, repeatAnnually: false, eventType: '', fireBriefingType: '', fireEmployeeId: '', laborBriefingType: '', laborEmployeeId: '', laborUnplannedReason: '', atzBriefingType: '', atzEmployeeId: '' })
        if (onRefresh) await onRefresh()
      } catch (err: any) {
        handleApiError(err, 'Ошибка создания инструктажа по ПБ')
      } finally {
        setSaving(false)
      }
      return
    }

    // Создание инструктажа АТЗ (ручное из календаря)
    if (!editingEventId && !editingBriefingEventId && form.atzBriefingType === 'atz_instruction') {
      if (!form.atzEmployeeId) {
        notify.warn('Выберите сотрудника')
        return
      }
      if (!form.startAt) {
        notify.warn('Укажите дату и время проведения')
        return
      }
      setSaving(true)
      try {
        const data = await createBriefingEvent('atz', {
          employee_id: form.atzEmployeeId,
          scheduled_at: new Date(form.startAt).toISOString(),
        })
        if (data?.ok === false) throw new Error(data.error || data.where || 'Не удалось создать')
        notify.success('Инструктаж по АТЗ назначен')
        setIsModalOpen(false)
        setForm({ title: '', description: '', location: '', courseId: '', startAt: '', endAt: '', attendeeIds: [], reminderMinutes: 60, repeatAnnually: false, eventType: '', fireBriefingType: '', fireEmployeeId: '', laborBriefingType: '', laborEmployeeId: '', laborUnplannedReason: '', atzBriefingType: '', atzEmployeeId: '' })
        if (onRefresh) await onRefresh()
      } catch (err: any) {
        handleApiError(err, 'Ошибка создания инструктажа по АТЗ')
      } finally {
        setSaving(false)
      }
      return
    }

    // Создание инструктажа ОТ (внеплановый/целевой)
    if (!editingEventId && !editingBriefingEventId && (form.laborBriefingType === 'labor_unplanned' || form.laborBriefingType === 'labor_targeted')) {
      if (!form.laborEmployeeId) {
        notify.warn('Выберите сотрудника')
        return
      }
      if (!form.startAt) {
        notify.warn('Укажите дату и время проведения')
        return
      }
      if (!form.laborUnplannedReason?.trim()) {
        notify.warn(form.laborBriefingType === 'labor_unplanned' ? 'Укажите причину проведения внепланового инструктажа' : 'Укажите причину/основание целевого инструктажа')
        return
      }
      setSaving(true)
      try {
        const body: { employee_id: string; briefing_type: string; scheduled_at: string; reason: string } = {
          employee_id: form.laborEmployeeId,
          briefing_type: form.laborBriefingType,
          scheduled_at: new Date(form.startAt).toISOString(),
          reason: form.laborUnplannedReason.trim(),
        }
        const data = await createBriefingEvent('labor', body)
        if (data?.ok === false) throw new Error(data.error || data.where || 'Не удалось создать')
        notify.success('Инструктаж по ОТ назначен')
        setIsModalOpen(false)
        setForm({ title: '', description: '', location: '', courseId: '', startAt: '', endAt: '', attendeeIds: [], reminderMinutes: 60, repeatAnnually: false, eventType: '', fireBriefingType: '', fireEmployeeId: '', laborBriefingType: '', laborEmployeeId: '', laborUnplannedReason: '', atzBriefingType: '', atzEmployeeId: '' })
        if (onRefresh) await onRefresh()
      } catch (err: any) {
        handleApiError(err, 'Ошибка создания инструктажа по ОТ')
      } finally {
        setSaving(false)
      }
      return
    }

    // Редактирование события инструктажа (briefing_events): intro — нужно отдельное PATCH; primary/repeat/unplanned/targeted — Edge Function
    if (editingBriefingEventId) {
      if (!form.startAt) {
        notify.warn('Укажите дату и время проведения')
        return
      }
      setSaving(true)
      try {
        const briefingEvent = events.find((e: any) => e.id === editingBriefingEventId)
        const isPrimaryOrRepeatOrFireExtra =
          briefingEvent?.briefing_type === 'primary' || briefingEvent?.briefing_type === 'repeat' ||
          briefingEvent?.briefing_type === 'fire_primary' || briefingEvent?.briefing_type === 'fire_repeat' ||
          briefingEvent?.briefing_type === 'fire_unplanned' || briefingEvent?.briefing_type === 'fire_targeted' ||
          briefingEvent?.briefing_type === 'atz_primary' || briefingEvent?.briefing_type === 'atz_repeat' ||
          briefingEvent?.briefing_type === 'atz_instruction'

        if (isPrimaryOrRepeatOrFireExtra) {
          const fnData = await updateBriefingEventSchedule(
            editingBriefingEventId,
            new Date(form.startAt).toISOString(),
            form.location?.trim() || undefined
          )
          if (fnData?.ok === false) throw new Error(fnData.error || fnData.where || 'Не удалось обновить')
          notify.success('Инструктаж обновлён')
        } else {
          const scheduledAt = new Date(form.startAt).toISOString()
          const fnData = await updateBriefingEventSchedule(
            editingBriefingEventId,
            scheduledAt,
            form.location?.trim() || undefined,
          )
          if (fnData?.ok === false) throw new Error(fnData.error || fnData.where || 'Не удалось обновить')
          notify.success('Вводный инструктаж обновлён')
        }
        setIsModalOpen(false)
        setEditingBriefingEventId(null)
        setForm({ title: '', description: '', location: '', courseId: '', startAt: '', endAt: '', attendeeIds: [], reminderMinutes: 60, repeatAnnually: false, eventType: '', fireBriefingType: '', fireEmployeeId: '', laborBriefingType: '', laborEmployeeId: '', laborUnplannedReason: '', atzBriefingType: '', atzEmployeeId: '' })
        if (onRefresh) await onRefresh()
      } catch (err: any) {
        handleApiError(err, 'Ошибка сохранения инструктажа')
      } finally {
        setSaving(false)
      }
      return
    }

    if (!form.title.trim()) {
      notify.warn('Укажите название мероприятия')
      return
    }
    if (!form.startAt || !form.endAt) {
      notify.warn('Укажите дату и время начала и окончания')
      return
    }

    const start = new Date(form.startAt)
    const end = new Date(form.endAt)
    if (isAfter(start, end)) {
      notify.warn('Дата окончания должна быть позже даты начала')
      return
    }

    setSaving(true)
    try {
      if (editingEventId) {
        await apiClient.patch(`/functions/v1/training-events/${editingEventId}`, {
          course_id: form.courseId || null,
          title: form.title.trim(),
          description: form.description.trim() || null,
          location: form.location.trim() || null,
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          repeat_annually: form.repeatAnnually,
          event_type: form.eventType || null,
          attendees: form.attendeeIds.map((userId) => ({
            user_id: userId,
            reminder_offset_minutes: form.reminderMinutes,
          })),
        })
        notify.success('Мероприятие успешно обновлено')
      } else {
        await apiClient.post('/functions/v1/training-events', {
          organization_id: organizationId,
          course_id: form.courseId || null,
          title: form.title.trim(),
          description: form.description.trim() || null,
          location: form.location.trim() || null,
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          repeat_annually: form.repeatAnnually,
          event_type: form.eventType || null,
          status: 'pending',
          attendees: form.attendeeIds.map((userId) => ({
            user_id: userId,
            reminder_offset_minutes: form.reminderMinutes,
          })),
        })
        notify.success('Мероприятие успешно создано')
      }

      setIsModalOpen(false)
      setEditingEventId(null)
      setEditingBriefingEventId(null)
      setForm({
        title: '',
        description: '',
        location: '',
        courseId: '',
        startAt: '',
        endAt: '',
        attendeeIds: [],
        reminderMinutes: 60,
        repeatAnnually: false,
        eventType: '',
        fireBriefingType: '',
        fireEmployeeId: '',
        laborBriefingType: '',
        laborEmployeeId: '',
        laborUnplannedReason: '',
      })
      if (onRefresh) {
        await onRefresh()
      }
    } catch (err: any) {
      handleApiError(err, 'Ошибка создания мероприятия')
    } finally {
      setSaving(false)
    }
  }

  const BRIEFING_EVENT_TYPES = [
    'briefing_intro', 'briefing_primary', 'briefing_repeat',
    'fire_briefing_intro', 'fire_briefing_primary', 'fire_briefing_repeat',
    'fire_briefing_unplanned', 'fire_briefing_targeted',
    'labor_unplanned', 'labor_targeted',
    'atz_briefing_intro', 'atz_briefing_primary', 'atz_briefing_repeat', 'atz_briefing_instruction',
  ]

  function isBriefingEventType(t: string | null | undefined): boolean {
    return t != null && BRIEFING_EVENT_TYPES.includes(t)
  }

  async function handleDeleteEvent(eventId: string) {
    const event = events.find((e: any) => e.id === eventId)
    const eventType = event?.event_type ?? null
    const isBriefing = isBriefingEventType(eventType)
    if (isBriefing) {
      setEventDeleteConfirm({
        isOpen: true,
        eventId: eventId,
        eventType: eventType!,
        onConfirm: () => performDeleteEvent(eventId, eventType),
      })
      return
    }
    setEventDeleteConfirm({
      isOpen: true,
      eventId: eventId,
      eventType: null,
      onConfirm: () => performDeleteEvent(eventId, null),
    })
  }

  const briefingEventTitles: Record<string, string> = {
    briefing_intro: 'Вводный инструктаж',
    briefing_primary: 'Первичный инструктаж',
    briefing_repeat: 'Повторный инструктаж',
    fire_briefing_intro: 'Вводный инструктаж по пожарной безопасности',
    fire_briefing_primary: 'Первичный инструктаж по пожарной безопасности',
    fire_briefing_repeat: 'Повторный инструктаж по пожарной безопасности',
    fire_briefing_unplanned: 'Внеплановый инструктаж по пожарной безопасности',
    fire_briefing_targeted: 'Целевой инструктаж по пожарной безопасности',
    labor_unplanned: 'ОТ: Внеплановый инструктаж',
    labor_targeted: 'ОТ: Целевой инструктаж',
    atz_briefing_intro: 'Вводный инструктаж по антитеррористической защищённости',
    atz_briefing_primary: 'Первичный инструктаж по антитеррористической защищённости',
    atz_briefing_repeat: 'Повторный инструктаж по антитеррористической защищённости',
    atz_briefing_instruction: 'Инструктаж по антитеррористической защищённости',
  }

  async function performDeleteEvent(eventId: string, knownEventType?: string | null) {
    const event = events.find((e: any) => e.id === eventId)
    const eventType = event?.event_type ?? knownEventType ?? null
    const isBriefingEvent = isBriefingEventType(eventType)

    if (isBriefingEvent) {
      setEventDeleteConfirm({ isOpen: false, eventId: null, eventType: null, onConfirm: null })

      try {
        const fnData = await deleteBriefingEvent(eventId)
        if (fnData?.ok === false) {
          notify.error(fnData.error || 'Не удалось удалить событие.')
          return
        }
      } catch (err: any) {
        handleApiError(err, 'Не удалось удалить событие.')
        return
      }

      const title = briefingEventTitles[eventType ?? 'briefing_intro'] ?? 'Инструктаж'
      notify.success(`Событие «${title}» удалено`)
      if (onRefresh) await onRefresh()
      return
    }

    setEventDeleteConfirm({ isOpen: false, eventId: null, eventType: null, onConfirm: null })
    try {
      await apiClient.delete(`/functions/v1/training-events/${eventId}`)
      notify.success('Мероприятие удалено')
    } catch (err) {
      handleApiError(err, 'Не удалось удалить мероприятие')
    }
    if (onRefresh) {
      await onRefresh()
    }
  }

  // События для сайдбара (все события месяца или выбранной даты)
  const sidebarEvents = useMemo(() => {
    if (selectedDate) {
      return selectedDateEvents
    }
    // Все события текущего месяца
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(currentMonth)
    const allMonthEvents: CalendarOccurrence[] = []
    events.forEach((event: any) => {
      allMonthEvents.push(...generateOccurrencesForRange(event, monthStart, monthEnd))
    })
    return allMonthEvents.sort((a, b) => a.start.getTime() - b.start.getTime())
  }, [selectedDate, selectedDateEvents, currentMonth, events])

  // Все события месяца для вкладки "События месяца"
  const allMonthEvents = useMemo(() => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(currentMonth)
    const eventsList: CalendarOccurrence[] = []
    events.forEach((event: any) => {
      eventsList.push(...generateOccurrencesForRange(event, monthStart, monthEnd))
    })
    return eventsList.sort((a, b) => a.start.getTime() - b.start.getTime())
  }, [currentMonth, events])

  const today = new Date()
  const isTodayDate = (date: Date) => isSameDay(date, today)

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-6 py-6">
      {/* Заголовок страницы */}
      <div className="mb-6">
        <h1 className="text-2xl md:text-3xl font-bold text-[#e9eef7] mb-2 tracking-tight">
          Календарь мероприятий
        </h1>
        <p className="text-sm text-[#9fb0c7]">Управление событиями и планирование</p>
      </div>

      {/* KPI карточки и кнопка добавления */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4 h-[84px] flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
              <svg className="w-4 h-4 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-xs text-[#9fb0c7]">Всего событий</p>
          </div>
          <p className="text-2xl font-bold text-[#e9eef7]">{calendarKPIs.total}</p>
        </div>
        <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4 h-[84px] flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
              <svg className="w-4 h-4 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-xs text-[#9fb0c7]">Сегодня</p>
          </div>
          <p className="text-2xl font-bold text-emerald-400">{calendarKPIs.today}</p>
        </div>
        <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4 h-[84px] flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
              <svg className="w-4 h-4 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
            <p className="text-xs text-[#9fb0c7]">Предстоящих</p>
          </div>
          <p className="text-2xl font-bold text-[#885cf6]">{calendarKPIs.upcoming}</p>
        </div>
      </div>

      {/* Вкладки */}
      <div className="mb-6">
        <div className="flex items-center gap-2 border-b border-white/10">
          <button
            onClick={() => setActiveTab('calendar')}
            className={`px-4 py-2 text-sm font-medium transition-colors relative ${
              activeTab === 'calendar'
                ? 'text-[#885cf6]'
                : 'text-[#9fb0c7] hover:text-[#e9eef7]'
            }`}
          >
            Календарь
            {activeTab === 'calendar' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#885cf6] rounded-t" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-4 py-2 text-sm font-medium transition-colors relative ${
              activeTab === 'events'
                ? 'text-[#885cf6]'
                : 'text-[#9fb0c7] hover:text-[#e9eef7]'
            }`}
          >
            События месяца
            {activeTab === 'events' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#885cf6] rounded-t" />
            )}
          </button>
        </div>
      </div>

      {/* Основной контент */}
      {activeTab === 'calendar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
        {/* Календарь */}
        <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4 md:p-6">
          {/* Навигация по месяцам */}
          <div className="flex items-center justify-between mb-6 gap-2 min-w-0">
            <h2 className="text-sm sm:text-lg font-semibold text-[#e9eef7] truncate min-w-0 flex-1">
              {format(currentMonth, 'LLLL yyyy', { locale: ru }).toLowerCase()} г.
            </h2>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                aria-label="Предыдущий месяц"
              >
                <svg className="w-4 h-4 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                aria-label="Следующий месяц"
              >
                <svg className="w-4 h-4 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>

          {/* Календарная сетка */}
          <div role="grid" aria-label="Календарь">
            {/* Дни недели */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
              {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => (
                <div key={day} className="text-center text-xs font-medium text-[#9fb0c7] py-2 min-w-0">
                  {day}
                </div>
              ))}
            </div>
            {/* Даты */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
              {monthDays.map((date) => {
                const isCurrentMonth = isSameMonth(date, currentMonth)
                const isSelected = selectedDate && isSameDay(date, selectedDate)
                const isToday = isTodayDate(date)
                const dateKey = format(date, 'yyyy-MM-dd')
                const dayEvents = groupedByDate.get(dateKey) || []
                const hasEvents = dayEvents.length > 0

                return (
                  <button
                    key={date.toISOString()}
                    role="gridcell"
                    onClick={() => {
                      setSelectedDate(date)
                      if (!isCurrentMonth) {
                        setCurrentMonth(date)
                      }
                    }}
                    onDoubleClick={() => handleOpenModal(date)}
                    className={`
                      aspect-square rounded-2xl transition-all relative
                      flex flex-col items-center justify-center
                      min-h-[44px] sm:min-h-[44px] cursor-pointer
                      min-w-0 w-full overflow-hidden
                      ${!isCurrentMonth 
                        ? 'text-[#9fb0c7]/30' 
                        : 'text-[#e9eef7]'
                      }
                      ${isToday
                        ? 'bg-[#885cf6]/20 ring-2 ring-[#885cf6] shadow-lg shadow-[#885cf6]/20'
                        : isSelected
                          ? 'bg-white/10 ring-1 ring-white/20'
                          : hasEvents
                            ? 'bg-[#172336] hover:bg-white/5 hover:shadow-md hover:-translate-y-0.5'
                            : 'bg-[#121c2b] hover:bg-white/5 hover:shadow-md hover:-translate-y-0.5'
                      }
                    `}
                    title={hasEvents ? `${dayEvents.length} событий` : 'Нет событий'}
                  >
                    <span className={`text-xs sm:text-sm font-medium ${isToday ? 'text-[#885cf6] font-bold' : ''}`}>
                      {format(date, 'd')}
                    </span>
                    {hasEvents && (
                      <div className="absolute bottom-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#ff7a45]" />
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Легенда */}
          <div className="flex items-center gap-4 mt-6 text-xs text-[#9fb0c7]">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#885cf6] ring-2 ring-[#885cf6]/20" />
              <span>Сегодня</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#ff7a45]" />
              <span>Есть события</span>
            </div>
          </div>
        </div>

        {/* Сайдбар */}
        <div className="space-y-6">
          {/* Быстрое добавление */}
          <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-[#e9eef7] mb-3">Быстрое добавление</h3>
            <Button 
              onClick={() => handleOpenModal()} 
              className="w-full bg-gradient-to-r from-[#885cf6] to-[#5cc2ff] hover:from-[#7a4fe6] hover:to-[#4db3f0] text-white font-semibold rounded-lg"
            >
              Создать событие
            </Button>
          </div>

          {/* События месяца */}
          <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-[#e9eef7] mb-4">
              {selectedDate ? `События ${format(selectedDate, 'd MMMM', { locale: ru })}` : 'События месяца'}
            </h3>
            <div className="space-y-3 max-h-[600px] overflow-y-auto">
              {sidebarEvents.length > 0 ? (
                sidebarEvents.map((occurrence) => {
                  const startTime = format(occurrence.start, 'HH:mm')
                  const eventDate = format(occurrence.start, 'd числа', { locale: ru })
                  const isPast = isAfter(new Date(), occurrence.end)
                  
                  // Определяем цвет индикатора по статусу
                  let indicatorColor = '#ff7a45' // оранжевый по умолчанию
                  if (occurrence.event.status === 'confirmed') {
                    indicatorColor = '#10b981' // зеленый
                  } else if (occurrence.event.status === 'cancelled') {
                    indicatorColor = '#ef4444' // красный
                  } else if (isPast) {
                    indicatorColor = '#6b7280' // серый для прошедших
                  }

                  return (
                    <div
                      key={`${occurrence.event.id}-${occurrence.start.toISOString()}`}
                      className="bg-[#172336] border border-white/5 rounded-lg p-3 hover:bg-white/5 transition-colors cursor-pointer"
                      onClick={() => setSelectedDate(occurrence.start)}
                    >
                      <div className="flex items-start gap-3">
                        <div 
                          className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" 
                          style={{ backgroundColor: indicatorColor }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#e9eef7] mb-1 flex items-center gap-2 flex-wrap">
                            {occurrence.event.title}
                            {(occurrence.event as any)?.employee_deleted_snapshot === true && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-600/50 text-gray-300 font-normal">
                                Удалён
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[#9fb0c7]">
                            {eventDate} в {startTime}
                          </p>
                          {occurrence.event.course?.title && (
                            <p className="text-xs text-[#9fb0c7] mt-1">
                              {occurrence.event.course.title}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleEditEvent(occurrence.event.id)
                            }}
                            className="text-xs text-[#5cc2ff] hover:text-[#4db3f0] p-1"
                            title="Редактировать"
                          >
                            ✏️
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteEvent(occurrence.event.id)
                            }}
                            className="text-xs text-red-400 hover:text-red-300 p-1"
                            title="Удалить"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <p className="text-sm text-[#9fb0c7] text-center py-4">
                  {selectedDate ? 'Нет событий на эту дату' : 'Нет событий в этом месяце'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      ) : (
        /* Вкладка "События месяца" */
        <div className="space-y-6">
          {/* Навигация по месяцам */}
          <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4 md:p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-[#e9eef7]">
                {format(currentMonth, 'LLLL yyyy', { locale: ru }).toLowerCase()} г.
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                  aria-label="Предыдущий месяц"
                >
                  <svg className="w-4 h-4 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                  aria-label="Следующий месяц"
                >
                  <svg className="w-4 h-4 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Список всех событий месяца */}
          <div className="bg-[#121c2b] border border-white/5 rounded-xl p-4 md:p-6">
            <h3 className="text-lg font-semibold text-[#e9eef7] mb-6">
              Все события месяца ({allMonthEvents.length})
            </h3>
            <div className="space-y-3">
              {allMonthEvents.length > 0 ? (
                allMonthEvents.map((occurrence) => {
                  const startTime = format(occurrence.start, 'HH:mm')
                  const endTime = format(occurrence.end, 'HH:mm')
                  const eventDate = format(occurrence.start, 'd MMMM yyyy', { locale: ru })
                  const isPast = isAfter(new Date(), occurrence.end)
                  
                  // Определяем цвет индикатора по статусу
                  let indicatorColor = '#ff7a45' // оранжевый по умолчанию
                  if (occurrence.event.status === 'confirmed') {
                    indicatorColor = '#10b981' // зеленый
                  } else if (occurrence.event.status === 'cancelled') {
                    indicatorColor = '#ef4444' // красный
                  } else if (isPast) {
                    indicatorColor = '#6b7280' // серый для прошедших
                  }

                  const eventType = occurrence.event.event_type || 'Общее'
                  const eventTypeColors: Record<string, string> = {
                    'Инструктаж': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
                    'Мероприятие': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
                    'Обучение': 'bg-green-500/20 text-green-300 border-green-500/30',
                    'Совещание': 'bg-orange-500/20 text-orange-300 border-orange-500/30',
                    'Экзамен': 'bg-red-500/20 text-red-300 border-red-500/30',
                    'Общее': 'bg-gray-500/20 text-gray-300 border-gray-500/30',
                  }
                  const tagClass = eventTypeColors[eventType] || eventTypeColors['Общее']

                  return (
                    <div
                      key={`${occurrence.event.id}-${occurrence.start.toISOString()}`}
                      className="bg-[#172336] border border-white/5 rounded-lg p-4 hover:bg-white/5 transition-colors"
                    >
                      <div className="flex items-start gap-4">
                        <div 
                          className="w-3 h-3 rounded-full mt-1 flex-shrink-0" 
                          style={{ backgroundColor: indicatorColor }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div className="flex-1">
                              <p className="text-base font-semibold text-[#e9eef7] mb-1 flex items-center gap-2 flex-wrap">
                                {occurrence.event.title}
                                {(occurrence.event as any)?.employee_deleted_snapshot === true && (
                                  <span className="text-xs px-2 py-0.5 rounded bg-gray-600/50 text-gray-300 font-normal">
                                    Удалён
                                  </span>
                                )}
                              </p>
                              <div className="flex items-center gap-3 text-sm text-[#9fb0c7] mb-2">
                                <span>{eventDate}</span>
                                <span>•</span>
                                <span>{startTime} – {endTime}</span>
                              </div>
                              {occurrence.event.description && (
                                <p className="text-sm text-[#9fb0c7] mb-2 line-clamp-2">
                                  {occurrence.event.description}
                                </p>
                              )}
                              {occurrence.event.course?.title && (
                                <p className="text-sm text-[#5cc2ff] mb-2">
                                  📚 Курс: {occurrence.event.course.title}
                                </p>
                              )}
                              {occurrence.event.location && (
                                <p className="text-sm text-[#9fb0c7] mb-2">
                                  📍 {occurrence.event.location}
                                </p>
                              )}
                              {occurrence.event.attendees && occurrence.event.attendees.length > 0 && (
                                <p className="text-sm text-[#9fb0c7] mb-2">
                                  👥 Участники: {occurrence.event.attendees
                                    .map((attendee: any) => attendee.profiles?.full_name || attendee.profiles?.email || 'Сотрудник')
                                    .join(', ')}
                                </p>
                              )}
                              <div className="flex items-center gap-2 mt-3">
                                <span className={`text-xs px-2 py-1 rounded border ${tagClass}`}>
                                  {eventType}
                                </span>
                                {occurrence.event.status === 'confirmed' && (
                                  <span className="text-xs px-2 py-1 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                    ✓ Подтверждено
                                  </span>
                                )}
                                {occurrence.event.status === 'pending' && (
                                  <span className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                    ⏳ Ожидает
                                  </span>
                                )}
                                {occurrence.event.status === 'cancelled' && (
                                  <span className="text-xs px-2 py-1 rounded bg-red-500/20 text-red-400 border border-red-500/30">
                                    ✕ Отменено
                                  </span>
                                )}
                                {occurrence.event.repeat_annually && (
                                  <span className="text-xs px-2 py-1 rounded bg-[#885cf6]/20 text-[#885cf6] border border-[#885cf6]/30">
                                    🔁 Повторяется ежегодно
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  setSelectedDate(occurrence.start)
                                  setActiveTab('calendar')
                                }}
                                className="text-xs text-[#5cc2ff] hover:text-[#4db3f0] px-3 py-1.5 rounded-lg bg-[#5cc2ff]/10 hover:bg-[#5cc2ff]/20 transition-colors"
                                title="Показать в календаре"
                              >
                                📅
                              </button>
                              <button
                                onClick={() => handleEditEvent(occurrence.event.id)}
                                className="text-xs text-[#5cc2ff] hover:text-[#4db3f0] px-3 py-1.5 rounded-lg bg-[#5cc2ff]/10 hover:bg-[#5cc2ff]/20 transition-colors"
                                title="Редактировать"
                              >
                                ✏️ Редактировать
                              </button>
                              <button
                                onClick={() => handleDeleteEvent(occurrence.event.id)}
                                className="text-xs text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 transition-colors"
                                title="Удалить"
                              >
                                🗑️ Удалить
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
                    <svg className="w-8 h-8 text-[#9fb0c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p className="text-lg font-medium text-[#e9eef7] mb-2">Нет событий в этом месяце</p>
                  <p className="text-sm text-[#9fb0c7] mb-4">Создайте первое событие, нажав кнопку "Создать событие"</p>
                  <Button 
                    onClick={() => handleOpenModal()} 
                    className="bg-gradient-to-r from-[#885cf6] to-[#5cc2ff] hover:from-[#7a4fe6] hover:to-[#4db3f0] text-white font-semibold"
                  >
                    Создать событие
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingEventId(null)
          setEditingBriefingEventId(null)
        }}
        title={editingBriefingEventId ? (briefingEventTitles[form.eventType || ''] ? `Редактировать: ${briefingEventTitles[form.eventType || '']}` : 'Редактировать инструктаж') : editingEventId ? 'Редактировать мероприятие' : 'Новое мероприятие'}
        size="lg"
      >
        <div className="space-y-4">
          {editingBriefingEventId ? (
            <>
              {(() => {
                const editingBriefingEvent = events.find((e: any) => e.id === editingBriefingEventId)
                const isEmployeeDeleted = editingBriefingEvent?.employee_deleted_snapshot === true || !editingBriefingEvent?.employee_id
                return isEmployeeDeleted ? (
                  <div className="rounded-md bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-3 py-2 mb-4">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Сотрудник удалён (событие сохранено для истории). Редактирование даты и места проведения разрешено.
                    </p>
                  </div>
                ) : null
              })()}
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Событие</label>
                <p className="text-sm text-gray-600 dark:text-gray-400 py-2">{form.title}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Дата и время проведения</label>
                <input
                  type="datetime-local"
                  value={form.startAt}
                  onChange={(event) => setForm({ ...form, startAt: event.target.value })}
                  className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                  required
                />
              </div>
              <Input
                label="Место проведения (необязательно)"
                placeholder="Например, Кабинет 101, Конференц-зал"
                value={form.location}
                onChange={(event) => setForm({ ...form, location: event.target.value })}
              />
              {/* Описание только для вводного (ОТ, ПБ, АТЗ); primary/repeat редактируются только по дате/времени/месту */}
              {(['briefing_intro', 'fire_briefing_intro', 'atz_briefing_intro'].includes(form.eventType || '') || !form.eventType) && (
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Описание / примечание</label>
                  <textarea
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    rows={3}
                    className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm placeholder-gray-400 dark:placeholder-gray-500"
                    placeholder="Дополнительная информация по инструктажу"
                  />
                </div>
              )}
            </>
          ) : (
            <>
              {!editingEventId && (
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Что создаём</label>
                  <select
                    value={form.fireBriefingType || form.laborBriefingType || form.atzBriefingType || ''}
                    onChange={(e) => {
                      const v = e.target.value || ''
                      setForm({
                        ...form,
                        fireBriefingType: (v === 'fire_unplanned' || v === 'fire_targeted' ? v : '') as '' | 'fire_unplanned' | 'fire_targeted',
                        fireEmployeeId: v === 'fire_unplanned' || v === 'fire_targeted' ? form.fireEmployeeId : '',
                        laborBriefingType: (v === 'labor_unplanned' || v === 'labor_targeted' ? v : '') as '' | 'labor_unplanned' | 'labor_targeted',
                        laborEmployeeId: v === 'labor_unplanned' || v === 'labor_targeted' ? form.laborEmployeeId : '',
                        laborUnplannedReason: v === 'labor_unplanned' ? form.laborUnplannedReason : '',
                        atzBriefingType: (v === 'atz_instruction' ? v : '') as '' | 'atz_instruction',
                        atzEmployeeId: v === 'atz_instruction' ? form.atzEmployeeId : '',
                      })
                    }}
                    className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                  >
                    <option value="">Мероприятие (курс, участники)</option>
                    <option value="fire_unplanned">ПБ: Внеплановый инструктаж</option>
                    <option value="fire_targeted">ПБ: Целевой инструктаж</option>
                    <option value="labor_unplanned">ОТ: Внеплановый инструктаж</option>
                    <option value="labor_targeted">ОТ: Целевой инструктаж</option>
                    <option value="atz_instruction">АТЗ: Инструктаж</option>
                  </select>
                </div>
              )}
              {(form.fireBriefingType === 'fire_unplanned' || form.fireBriefingType === 'fire_targeted') && !editingEventId ? (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Сотрудник</label>
                    <select
                      value={form.fireEmployeeId}
                      onChange={(e) => setForm({ ...form, fireEmployeeId: e.target.value })}
                      className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                      required
                    >
                      <option value="">Выберите сотрудника</option>
                      {employees.map((emp: any) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name || emp.email || 'Сотрудник'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Дата и время проведения</label>
                    <input
                      type="datetime-local"
                      value={form.startAt}
                      onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                      className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                      required
                    />
                  </div>
                </>
              ) : form.atzBriefingType === 'atz_instruction' && !editingEventId ? (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Сотрудник</label>
                    <select
                      value={form.atzEmployeeId}
                      onChange={(e) => setForm({ ...form, atzEmployeeId: e.target.value })}
                      className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                      required
                    >
                      <option value="">Выберите сотрудника</option>
                      {employees.map((emp: any) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name || emp.email || 'Сотрудник'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Дата и время проведения</label>
                    <input
                      type="datetime-local"
                      value={form.startAt}
                      onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                      className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                      required
                    />
                  </div>
                </>
              ) : (form.laborBriefingType === 'labor_unplanned' || form.laborBriefingType === 'labor_targeted') && !editingEventId ? (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Сотрудник</label>
                    <select
                      value={form.laborEmployeeId}
                      onChange={(e) => setForm({ ...form, laborEmployeeId: e.target.value })}
                      className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                      required
                    >
                      <option value="">Выберите сотрудника</option>
                      {employees.map((emp: any) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name || emp.email || 'Сотрудник'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Дата и время проведения</label>
                    <input
                      type="datetime-local"
                      value={form.startAt}
                      onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                      className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">
                      {form.laborBriefingType === 'labor_unplanned'
                        ? 'Причина проведения внепланового инструктажа'
                        : 'Причина/основание целевого инструктажа'}
                    </label>
                    <textarea
                      value={form.laborUnplannedReason}
                      onChange={(e) => setForm({ ...form, laborUnplannedReason: e.target.value })}
                      rows={3}
                      className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm placeholder-gray-400 dark:placeholder-gray-500"
                      placeholder={form.laborBriefingType === 'labor_unplanned' ? 'Например: ввод в эксплуатацию нового оборудования, нарушение требований охраны труда' : 'Например: выполнение разовых работ, проведение экскурсии'}
                      required
                    />
                  </div>
                </>
              ) : (
                <>
              <Input
                label="Название"
                placeholder="Например, Вводный инструктаж"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                required
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Дата и время начала</label>
                  <input
                    type="datetime-local"
                    value={form.startAt}
                    onChange={(event) => setForm({ ...form, startAt: event.target.value })}
                    className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Дата и время окончания</label>
                  <input
                    type="datetime-local"
                    value={form.endAt}
                    onChange={(event) => setForm({ ...form, endAt: event.target.value })}
                    className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Тип мероприятия</label>
                  <select
                    value={form.eventType || ''}
                    onChange={(event) => setForm({ ...form, eventType: event.target.value })}
                    className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                  >
                    <option value="">Выберите тип</option>
                    <option value="Инструктаж">Инструктаж</option>
                    <option value="Мероприятие">Мероприятие</option>
                    <option value="Обучение">Обучение</option>
                    <option value="Совещание">Совещание</option>
                    <option value="Экзамен">Экзамен</option>
                    <option value="Общее">Общее</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">Курс (необязательно)</label>
                  <select
                    value={form.courseId}
                    onChange={(event) => setForm({ ...form, courseId: event.target.value })}
                    className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm"
                  >
                    <option value="">Без привязки к курсу</option>
                    {courses.map((course: any) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Input
                label="Локация (необязательно)"
                placeholder="Например, Конференц-зал или Zoom"
                value={form.location}
                onChange={(event) => setForm({ ...form, location: event.target.value })}
              />
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1 block">
                  Описание 
                </label>
                <textarea
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  rows={3}
                  className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm placeholder-gray-400 dark:placeholder-gray-500"
                  placeholder="Какие темы будут рассмотрены, что подготовить и т. п."
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 block">
                  Участники
                </label>
                {employees.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-gray-500">
                    В вашей организации пока нет сотрудников.
                  </p>
                ) : (
                  <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2">
                    {employees.map((employee: any) => (
                      <label key={employee.id} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <input
                          type="checkbox"
                          checked={form.attendeeIds.includes(employee.id)}
                          onChange={() => handleToggleAttendee(employee.id)}
                          className="mt-0.5"
                        />
                        <span>
                          {employee.full_name || employee.email || 'Сотрудник'}
                          {employee.email && (
                            <span className="block text-xs text-gray-500 dark:text-gray-500">{employee.email}</span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Напоминание (мин)"
                  type="number"
                  min={0}
                  value={form.reminderMinutes}
                  onChange={(event) => setForm({ ...form, reminderMinutes: Number(event.target.value) })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={form.repeatAnnually}
                  onChange={(event) => setForm({ ...form, repeatAnnually: event.target.checked })}
                />
                Повторять ежегодно (дата и время будут переноситься на следующий год)
              </label>
                </>
              )}
            </>
          )}
        </div>
        <ModalFooter>
          <Button 
            variant="ghost" 
            onClick={() => {
              setIsModalOpen(false)
              setEditingEventId(null)
              setEditingBriefingEventId(null)
            }} 
            disabled={saving}
          >
            Отмена
          </Button>
          <Button onClick={handleCreateEvent} disabled={saving}>
            {saving ? 'Сохраняем...' : editingBriefingEventId ? 'Сохранить изменения' : editingEventId ? 'Сохранить изменения' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Карточка подтверждения удаления мероприятия */}
      <ConfirmCard
        isOpen={eventDeleteConfirm.isOpen}
        onClose={() => setEventDeleteConfirm({ isOpen: false, eventId: null, eventType: null, onConfirm: null })}
        onConfirm={eventDeleteConfirm.onConfirm || (() => {})}
        title={
          eventDeleteConfirm.eventType === 'briefing_intro'
            ? 'Удаление события «Вводный инструктаж»'
            : eventDeleteConfirm.eventType === 'briefing_primary'
              ? 'Удаление события «Первичный инструктаж»'
              : eventDeleteConfirm.eventType === 'briefing_repeat'
                ? 'Удаление события «Повторный инструктаж»'
                : eventDeleteConfirm.eventType === 'fire_briefing_intro'
                  ? 'Удаление события «Вводный инструктаж по пожарной безопасности»'
                  : eventDeleteConfirm.eventType === 'fire_briefing_primary'
                    ? 'Удаление события «Первичный инструктаж по пожарной безопасности»'
                    : eventDeleteConfirm.eventType === 'fire_briefing_repeat'
                      ? 'Удаление события «Повторный инструктаж по пожарной безопасности»'
                      : eventDeleteConfirm.eventType === 'atz_briefing_intro'
                        ? 'Удаление события «Вводный инструктаж по антитеррористической защищённости»'
                        : eventDeleteConfirm.eventType === 'atz_briefing_primary'
                          ? 'Удаление события «Первичный инструктаж по антитеррористической защищённости»'
                          : eventDeleteConfirm.eventType === 'atz_briefing_repeat'
                            ? 'Удаление события «Повторный инструктаж по антитеррористической защищённости»'
                            : eventDeleteConfirm.eventType === 'atz_briefing_instruction'
                              ? 'Удаление события «Инструктаж по антитеррористической защищённости»'
                              : eventDeleteConfirm.eventType === 'fire_briefing_unplanned'
                              ? 'Удаление события «Внеплановый инструктаж по пожарной безопасности»'
                              : eventDeleteConfirm.eventType === 'fire_briefing_targeted'
                                ? 'Удаление события «Целевой инструктаж по пожарной безопасности»'
                                : eventDeleteConfirm.eventType === 'labor_unplanned'
                                  ? 'Удаление события «ОТ: Внеплановый инструктаж»'
                                  : eventDeleteConfirm.eventType === 'labor_targeted'
                                    ? 'Удаление события «ОТ: Целевой инструктаж»'
                                    : 'Удаление мероприятия'
        }
        message={
          isBriefingEventType(eventDeleteConfirm.eventType)
            ? 'Удалить событие? Удалять можно только события со статусом «Назначено» (ещё не подписанные). Действие нельзя отменить.'
            : 'Удалить мероприятие? Это действие нельзя отменить.'
        }
        confirmText="Удалить"
        cancelText="Отмена"
        variant="danger"
      />
    </div>
  )
}