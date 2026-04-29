import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { authService } from '@/lib/authService'
import clsx from 'clsx'
import { useOrganization } from '@/contexts/OrganizationContext'
import {
  getProfiles,
  getAssignments,
  getCoursesList,
  getTestResults,
  getTestsList,
  getVideoProgress,
  getCourseVideos,
} from '@/shared/api/backendReads'

type Employee = {
  id: string
  full_name: string | null
  email: string | null
}

type Course = {
  id: string
  title: string
  category: string | null
}

type TestResult = {
  id: string
  test_id: string
  course_id: string
  user_id: string
  score: number
  correct_answers: number
  total_questions: number
  passed: boolean
  attempt_number: number
  time_spent_seconds: number | null
  started_at: string | null
  completed_at: string | null
  employee: Employee
  course: Course
  test: {
    id: string
    title: string
    passing_score: number | null
    time_limit_minutes: number | null
  }
}

type VideoProgress = {
  video_id: string
  course_id: string
  user_id: string
  watched_seconds: number
  is_completed: boolean
  employee: Employee
  course: Course
  video: {
    id: string
    title: string
    duration_seconds: number | null
  }
}

export default function OrgAdminResults() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'tests' | 'videos'>('tests')
  const [testResults, setTestResults] = useState<TestResult[]>([])
  const [videoProgress, setVideoProgress] = useState<VideoProgress[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])

  useEffect(() => {
    if (!orgLoading) {
      void loadData()
    }
  }, [orgLoading, organizationId])

  useEffect(() => {
    if (orgLoading || !organizationId) return
    void loadResults()
  }, [activeTab, selectedCourseId, selectedEmployeeId, orgLoading, organizationId])

  async function loadData() {
    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError(t('org.results.errors.notAuthorized'))
        setLoading(false)
        return
      }

      if (!organizationId) {
        setError(t('org.results.errors.organizationNotFound'))
        setLoading(false)
        return
      }

      const profilesAll = await getProfiles({ organization_id: organizationId })
      const employeesData = (profilesAll ?? [])
        .filter((p: any) => p.role === 'employee')
        .map((p: any) => ({ id: p.id, full_name: p.full_name, email: p.email })) as Employee[]
      setEmployees(employeesData)

      const employeeIdSet = new Set(employeesData.map(e => e.id))

      const [assignmentsAll, coursesAll] = await Promise.all([
        getAssignments({}),
        getCoursesList({}),
      ])

      const courseMap = new Map<string, Course>(
        (coursesAll ?? []).map((c: any) => [
          c.id,
          { id: c.id, title: c.title, category: c.category ?? null },
        ])
      )

      const orgCoursesMap = new Map<string, Course>()
      ;(assignmentsAll ?? [])
        .filter((a: any) => employeeIdSet.has(a.user_id))
        .forEach((a: any) => {
          const course = courseMap.get(a.course_id)
          if (course && !orgCoursesMap.has(course.id)) {
            orgCoursesMap.set(course.id, course)
          }
        })
      setCourses(Array.from(orgCoursesMap.values()))
    } catch (err) {
      console.error('Error loading data:', err)
      setError('Ошибка загрузки данных')
    } finally {
      setLoading(false)
    }
  }

  async function loadResults() {
    if (orgLoading) return
    if (!organizationId) return

    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const profilesAll = await getProfiles({ organization_id: organizationId })
      const employeesData = (profilesAll ?? [])
        .filter((p: any) => p.role === 'employee')
        .map((p: any) => ({ id: p.id, full_name: p.full_name, email: p.email })) as Employee[]
      const employeeIds = new Set(employeesData.map(e => e.id))

      const coursesAll = await getCoursesList({})
      const courseMap = new Map<string, Course>(
        (coursesAll ?? []).map((c: any) => [
          c.id,
          { id: c.id, title: c.title, category: c.category ?? null },
        ])
      )

      if (activeTab === 'tests') {
        const [resultsAll, testsAll] = await Promise.all([
          selectedEmployeeId
            ? getTestResults({ user_id: selectedEmployeeId })
            : getTestResults({}),
          getTestsList({}),
        ])

        const testMap = new Map<string, any>(
          (testsAll ?? []).map((t: any) => [
            t.id,
            {
              id: t.id,
              title: t.title,
              passing_score: t.passing_score ?? null,
              time_limit_minutes: t.time_limit_minutes ?? null,
            },
          ])
        )

        const filtered = (resultsAll ?? [])
          .filter((r: any) => employeeIds.has(r.user_id))
          .filter((r: any) =>
            selectedCourseId ? r.course_id === selectedCourseId : true
          )
          .sort(
            (a: any, b: any) =>
              new Date(b.completed_at ?? 0).getTime() -
              new Date(a.completed_at ?? 0).getTime()
          )

        const resultsList = filtered
          .map((r: any) => {
            const course = courseMap.get(r.course_id)
            const test = testMap.get(r.test_id)
            const employee = employeesData.find(e => e.id === r.user_id)
            return { ...r, course, test, employee } as TestResult
          })
          .filter(r => r.course && r.test && r.employee) as TestResult[]

        setTestResults(resultsList)
      } else {
        const [progressAll, videosAll] = await Promise.all([
          selectedEmployeeId
            ? getVideoProgress({ user_id: selectedEmployeeId })
            : getVideoProgress({}),
          getCourseVideos({}),
        ])

        const videoMap = new Map<string, any>(
          (videosAll ?? []).map((v: any) => [
            v.id,
            {
              id: v.id,
              title: v.title,
              duration_seconds: v.duration_seconds ?? null,
            },
          ])
        )

        const filtered = (progressAll ?? [])
          .filter((p: any) => employeeIds.has(p.user_id))
          .filter((p: any) =>
            selectedCourseId ? p.course_id === selectedCourseId : true
          )
          .sort(
            (a: any, b: any) =>
              new Date(b.last_watched_at ?? 0).getTime() -
              new Date(a.last_watched_at ?? 0).getTime()
          )

        const progressList = filtered
          .map((p: any) => {
            const course = courseMap.get(p.course_id)
            const video = videoMap.get(p.video_id)
            const employee = employeesData.find(e => e.id === p.user_id)
            return { ...p, course, video, employee } as VideoProgress
          })
          .filter(p => p.course && p.video && p.employee) as VideoProgress[]

        setVideoProgress(progressList)
      }
    } catch (err) {
      console.error('Error loading results:', err)
    }
  }

  function formatTime(seconds: number | null): string {
    if (!seconds) return '—'
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  function formatDuration(seconds: number | null): string {
    if (!seconds) return '—'
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins} мин ${secs} сек`
  }

  if (orgLoading || loading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-gray-500">{t('org.results.loading')}</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="md" className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-8">
        <h1 className="h2 mb-2">{t('org.results.title')}</h1>
        <p className="text-gray-600 dark:text-gray-400">
          {t('org.results.subtitle')}
        </p>
      </div>

      {/* Filters */}
      <Card padding="md" className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('org.results.filters.course')}
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={selectedCourseId || ''}
              onChange={(e) => setSelectedCourseId(e.target.value || null)}
            >
              <option value="">{t('org.results.filters.allCourses')}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('org.results.filters.employee')}
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={selectedEmployeeId || ''}
              onChange={(e) => setSelectedEmployeeId(e.target.value || null)}
            >
              <option value="">{t('org.results.filters.allEmployees')}</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name || employee.email}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedCourseId(null)
                setSelectedEmployeeId(null)
              }}
            >
              {t('org.results.filters.reset')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('tests')}
            className={clsx(
              'px-4 py-2 font-medium border-b-2 transition-colors',
              activeTab === 'tests'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            )}
          >
            {t('org.results.tabs.tests')} ({testResults.length})
          </button>
          <button
            onClick={() => setActiveTab('videos')}
            className={clsx(
              'px-4 py-2 font-medium border-b-2 transition-colors',
              activeTab === 'videos'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            )}
          >
            {t('org.results.tabs.videos')} ({videoProgress.length})
          </button>
        </div>
      </div>

      {/* Test Results Tab */}
      {activeTab === 'tests' && (
        <div>
          {testResults.length === 0 ? (
            <Card padding="md">
              <div className="text-center py-12 text-gray-500">
                Результаты тестов пока отсутствуют
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {testResults.map((result) => (
                <Card key={result.id} padding="md">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-lg">{result.test.title}</h3>
                        <Badge variant={result.passed ? 'success' : 'danger'} size="sm">
                          {result.passed ? '✅ Пройден' : '❌ Не пройден'}
                        </Badge>
                        {result.attempt_number > 1 && (
                          <Badge variant="info" size="sm">
                            Попытка #{result.attempt_number}
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400 mb-3">
                        <p>
                          <strong>Курс:</strong> {result.course.title}
                        </p>
                        <p>
                          <strong>Сотрудник:</strong> {result.employee.full_name || result.employee.email}
                        </p>
                        <p>
                          <strong>Результат:</strong> {result.score}% ({result.correct_answers} из {result.total_questions} правильных ответов)
                        </p>
                        {result.test.passing_score && (
                          <p>
                            <strong>Проходной балл:</strong> {result.test.passing_score}%
                          </p>
                        )}
                        {result.time_spent_seconds && (
                          <p>
                            <strong>Время прохождения:</strong> {formatDuration(result.time_spent_seconds)}
                          </p>
                        )}
                        {result.test.time_limit_minutes && (
                          <p>
                            <strong>Ограничение по времени:</strong> {result.test.time_limit_minutes} мин
                          </p>
                        )}
                        {result.completed_at && (
                          <p>
                            <strong>Дата прохождения:</strong> {new Date(result.completed_at).toLocaleString('ru-RU')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Video Progress Tab */}
      {activeTab === 'videos' && (
        <div>
          {videoProgress.length === 0 ? (
            <Card padding="md">
              <div className="text-center py-12 text-gray-500">
                Прогресс просмотра видео пока отсутствует
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {videoProgress.map((progress) => {
                const progressPercent = progress.video.duration_seconds
                  ? Math.min(100, Math.round((progress.watched_seconds / progress.video.duration_seconds) * 100))
                  : 0

                return (
                  <Card key={`${progress.video_id}-${progress.user_id}`} padding="md">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold text-lg">{progress.video.title}</h3>
                          {progress.is_completed && (
                            <Badge variant="success" size="sm">
                              ✅ Просмотрено
                            </Badge>
                          )}
                        </div>
                        <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400 mb-3">
                          <p>
                            <strong>Курс:</strong> {progress.course.title}
                          </p>
                          <p>
                            <strong>Сотрудник:</strong> {progress.employee.full_name || progress.employee.email}
                          </p>
                          <p>
                            <strong>Прогресс:</strong> {progressPercent}%
                          </p>
                          {progress.video.duration_seconds && (
                            <p>
                              <strong>Просмотрено:</strong> {formatDuration(progress.watched_seconds)} / {formatDuration(progress.video.duration_seconds)}
                            </p>
                          )}
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                          <div
                            className={clsx(
                              'h-3 rounded-full transition-all duration-300',
                              progress.is_completed
                                ? 'bg-green-600'
                                : progressPercent > 50
                                ? 'bg-blue-600'
                                : 'bg-yellow-600'
                            )}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}



