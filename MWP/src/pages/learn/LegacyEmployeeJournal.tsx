/**
 * Legacy: журнал завершённых курсов и история отметок.
 * Не используется на вкладке «Журнал» (заменён на журналы инструктажей).
 * Оставлен для отката/использования в другом месте.
 */
import { useState, useEffect, useRef } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { authService } from '@/lib/authService'
import { useAuthInfo } from '@/hooks/useAuthInfo'

type CourseAssignment = {
  id: string
  course_id: string
  user_id: string
  progress: number | null
  course: {
    id: string
    title: string
    description: string | null
    category: string | null
    status?: string | null
  }
}

type ApprovalStatus = 'pending' | 'approved' | 'rejected'

type JournalEntry = {
  id: string
  assignment_id: string
  user_id: string
  course_id: string
  marked_at: string
  course: { title: string }
  approval_status: ApprovalStatus | null
  approved_at: string | null
  approved_by: string | null
}

export function LegacyEmployeeJournal() {
  const [completedCourses, setCompletedCourses] = useState<CourseAssignment[]>([])
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const currentUserIdRef = useRef<string | null>(null)
  const refreshTimeoutRef = useRef<number | null>(null)
  const { loading: authLoading, email } = useAuthInfo()

  type LoadOptions = { userId?: string; withLoader?: boolean }

  useEffect(() => {
    if (!authLoading && email) loadData()
  }, [authLoading, email])

  function scheduleReload() {
    if (refreshTimeoutRef.current != null) return
    refreshTimeoutRef.current = window.setTimeout(() => {
      const userId = currentUserIdRef.current
      if (userId) loadData({ userId, withLoader: false })
      refreshTimeoutRef.current = null
    }, 300)
  }

  // TODO(realtime): Supabase realtime заменён на polling каждые 30с
  useEffect(() => {
    if (!currentUserId) return
    const intervalId = window.setInterval(() => {
      scheduleReload()
    }, 30_000)
    return () => {
      clearInterval(intervalId)
      if (refreshTimeoutRef.current != null) {
        clearTimeout(refreshTimeoutRef.current)
        refreshTimeoutRef.current = null
      }
    }
  }, [currentUserId])

  async function loadData(options: LoadOptions = {}) {
    const { userId: providedUserId, withLoader = true } = options
    if (withLoader) setLoading(true)
    setError(null)
    try {
      let targetUserId = providedUserId || null
      if (!targetUserId) {
        const me = await authService.me()
        if (!me?.user?.user_id) {
          setError('Пользователь не авторизован')
          if (withLoader) setLoading(false)
          return
        }
        targetUserId = me.user.user_id
      }
      if (!targetUserId) {
        setError('Пользователь не найден')
        if (withLoader) setLoading(false)
        return
      }
      setCurrentUserId(targetUserId)
      currentUserIdRef.current = targetUserId

      // TODO(backend): GET /functions/v1/assignments?user_id=&progress=100 — не реализовано
      console.warn('[LegacyEmployeeJournal] assignments.select: backend endpoint not implemented. Returns [].')
      setCompletedCourses([])
      await loadJournalEntries(targetUserId)
    } catch (err) {
      setError('Ошибка загрузки данных')
    } finally {
      if (withLoader) setLoading(false)
    }
  }

  async function loadJournalEntries(_userId: string) {
    // TODO(backend): GET /functions/v1/journal-entries?user_id= — не реализовано
    console.warn('[LegacyEmployeeJournal] loadJournalEntries: backend endpoint not implemented. Returns [].')
    setJournalEntries([])
  }

  async function markAsCompleted(assignment: CourseAssignment) {
    setMarking(assignment.id)
    setError(null)
    try {
      const me = await authService.me()
      const user = me?.user
      if (!user?.user_id) throw new Error('Пользователь не авторизован')
      const alreadyMarked = journalEntries.some(e => e.assignment_id === assignment.id || e.course_id === assignment.course_id)
      if (alreadyMarked) {
        alert('Этот курс уже отмечен в журнале')
        setMarking(null)
        return
      }
      // TODO(backend): POST /functions/v1/journal-entries — создание записи в журнале курсов не реализовано
      console.warn('[LegacyEmployeeJournal] journal_entries.insert: backend endpoint not implemented')
      alert('Функция временно недоступна (backend endpoint не реализован)')
      await loadData({ userId: user.user_id, withLoader: false })
    } catch (err: any) {
      setError(err.message || 'Ошибка при отметке курса')
    } finally {
      setMarking(null)
    }
  }

  function getApprovalLabel(s: ApprovalStatus | null) {
    if (s === 'approved') return 'Допущен к работе'
    if (s === 'rejected') return 'Не допущен'
    return 'На проверке'
  }
  function getApprovalVariant(s: ApprovalStatus | null) {
    if (s === 'approved') return 'success'
    if (s === 'rejected') return 'error'
    return 'warning'
  }
  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString('ru-RU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  }
  function isMarked(courseId: string, assignmentId: string) {
    return journalEntries.some(e => e.assignment_id === assignmentId || e.course_id === courseId)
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
      <h1 className="h2 mb-2">Журнал (завершённые курсы)</h1>
      <p className="text-gray-600 dark:text-gray-400 mb-8">Отметьте завершенные курсы в журнале</p>
      {error && (
        <Card padding="md" className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </Card>
      )}
      <Card padding="md" className="mb-8">
        <h2 className="h4 mb-4">Завершенные курсы</h2>
        {completedCourses.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>У вас пока нет завершенных курсов</p>
            <p className="text-sm mt-2">Завершите курс, чтобы отметить его в журнале</p>
          </div>
        ) : (
          <div className="space-y-4">
            {completedCourses.map((assignment) => {
              const marked = isMarked(assignment.course_id, assignment.id)
              const entry = journalEntries.find(e => e.assignment_id === assignment.id || e.course_id === assignment.course_id)
              return (
                <div key={assignment.id} className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-1 text-gray-900 dark:text-white">{assignment.course.title}</h3>
                    {assignment.course.description && <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">{assignment.course.description}</p>}
                    {assignment.course.category && <p className="text-xs text-gray-500">Категория: {assignment.course.category}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    {marked ? (
                      <div className="flex flex-col items-end gap-1">
                        <Badge variant="success" size="sm">✓ Отмечено</Badge>
                        <Badge variant={getApprovalVariant(entry?.approval_status ?? null)} size="sm">{getApprovalLabel(entry?.approval_status ?? null)}</Badge>
                      </div>
                    ) : (
                      <Button size="sm" onClick={() => markAsCompleted(assignment)} disabled={marking === assignment.id}>
                        {marking === assignment.id ? 'Отмечается...' : 'Отметить'}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
      <Card padding="md">
        <h2 className="h4 mb-4">История отметок</h2>
        {journalEntries.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>В журнале пока нет записей</p>
            <p className="text-sm mt-2">Отметьте завершенный курс выше</p>
          </div>
        ) : (
          <div className="space-y-3">
            {journalEntries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between py-3 border-b border-gray-200 dark:border-gray-700 last:border-0">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{entry.course.title}</p>
                  <p className="text-sm text-gray-500">Отмечено: {formatDate(entry.marked_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant="success" size="sm">✓ Отмечено</Badge>
                  <Badge variant={getApprovalVariant(entry.approval_status)} size="sm">{getApprovalLabel(entry.approval_status)}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
