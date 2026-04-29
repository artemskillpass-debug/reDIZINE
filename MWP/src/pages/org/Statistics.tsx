import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import Badge from '@/shared/ui/Badge'
import Button from '@/shared/ui/Button'
import { authService } from '@/lib/authService'
import {
  getProfiles,
  getTestResults,
  getTestsList,
  getCoursesList,
} from '@/shared/api/backendReads'
import { useOrganization } from '@/contexts/OrganizationContext'

type Employee = {
  id: string
  full_name: string | null
  email: string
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
  completed_at: string
  test: {
    id: string
    title: string
    passing_score: number | null
  } | null
  course: {
    id: string
    title: string
  } | null
  employee: {
    id: string
    full_name: string | null
    email: string
  }
}

type EmployeeStats = {
  employee: Employee
  totalTests: number
  passedTests: number
  averageScore: number
  lastTestDate: string | null
  results: TestResult[]
}

export default function OrgAdminStatistics() {
  const { t } = useTranslation()
  const { currentOrganization, isLoading: orgLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [employeeStats, setEmployeeStats] = useState<EmployeeStats[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null)
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null)

  useEffect(() => {
    if (!orgLoading) {
      loadStatistics()
    }
  }, [orgLoading, organizationId])

  async function loadStatistics() {
    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError(t('org.statistics.errors.notAuthorized'))
        setLoading(false)
        return
      }

      if (!organizationId) {
        setError(t('org.statistics.errors.organizationNotFound'))
        setLoading(false)
        return
      }

      // Загружаем сотрудников организации
      const profiles = await getProfiles({ organization_id: organizationId })
      const employeesData = profiles.filter((p: any) => p.role === 'employee')

      if (employeesData.length === 0) {
        setEmployeeStats([])
        setLoading(false)
        return
      }

      const employeeIds = employeesData.map((e: any) => e.id)
      const employeeIdSet = new Set(employeeIds)

      // Загружаем результаты тестов сотрудников + справочники тестов и курсов
      let testResults: any[] = []
      try {
        const [resultsRaw, tests, courses] = await Promise.all([
          getTestResults({}),
          getTestsList({}),
          getCoursesList({}),
        ])
        const testMap = new Map<string, any>(tests.map((t: any) => [t.id, t]))
        const courseMap = new Map<string, any>(courses.map((c: any) => [c.id, c]))
        testResults = (resultsRaw ?? [])
          .filter((r: any) => employeeIdSet.has(r.user_id))
          .map((r: any) => ({
            ...r,
            course_tests: testMap.has(r.test_id)
              ? {
                  id: r.test_id,
                  title: testMap.get(r.test_id)!.title,
                  passing_score: testMap.get(r.test_id)!.passing_score ?? null,
                }
              : null,
            courses: courseMap.has(r.course_id)
              ? { id: r.course_id, title: courseMap.get(r.course_id)!.title }
              : null,
          }))
          .sort(
            (a: any, b: any) =>
              new Date(b.completed_at ?? 0).getTime() -
              new Date(a.completed_at ?? 0).getTime()
          )
      } catch (resultsError) {
        console.error('Error loading test results:', resultsError)
        setError(t('org.statistics.errors.loadError'))
        setLoading(false)
        return
      }

      // Группируем результаты по сотрудникам
      const statsMap = new Map<string, EmployeeStats>()

      employeesData.forEach((employee) => {
        statsMap.set(employee.id, {
          employee: employee as Employee,
          totalTests: 0,
          passedTests: 0,
          averageScore: 0,
          lastTestDate: null,
          results: [],
        })
      })

      // Обрабатываем результаты
      const results = (testResults || []) as any[]
      results.forEach((result: any) => {
        const employeeId = result.user_id
        const stats = statsMap.get(employeeId)

        if (stats) {
          const testResult: TestResult = {
            id: result.id,
            test_id: result.test_id,
            course_id: result.course_id,
            user_id: result.user_id,
            score: result.score,
            correct_answers: result.correct_answers,
            total_questions: result.total_questions,
            passed: result.passed,
            completed_at: result.completed_at,
            test: Array.isArray(result.course_tests) ? result.course_tests[0] : result.course_tests,
            course: Array.isArray(result.courses) ? result.courses[0] : result.courses,
            employee: stats.employee,
          }

          stats.results.push(testResult)
          stats.totalTests++
          if (result.passed) {
            stats.passedTests++
          }

          // Обновляем дату последнего теста
          if (!stats.lastTestDate || result.completed_at > stats.lastTestDate) {
            stats.lastTestDate = result.completed_at
          }
        }
      })

      // Вычисляем средний балл для каждого сотрудника
      statsMap.forEach((stats) => {
        if (stats.results.length > 0) {
          const totalScore = stats.results.reduce((sum, r) => sum + r.score, 0)
          stats.averageScore = Math.round(totalScore / stats.results.length)
        }
      })

      // Сортируем по дате последнего теста (сначала те, кто недавно проходил)
      const sortedStats = Array.from(statsMap.values()).sort((a, b) => {
        if (!a.lastTestDate && !b.lastTestDate) return 0
        if (!a.lastTestDate) return 1
        if (!b.lastTestDate) return -1
        return new Date(b.lastTestDate).getTime() - new Date(a.lastTestDate).getTime()
      })

      setEmployeeStats(sortedStats)
    } catch (err) {
      console.error('Error loading statistics:', err)
      setError('Ошибка загрузки статистики')
    } finally {
      setLoading(false)
    }
  }

  const filteredStats = employeeStats.filter((stat) => {
    if (selectedEmployee && stat.employee.id !== selectedEmployee) return false
    if (selectedCourse) {
      return stat.results.some(r => r.course_id === selectedCourse)
    }
    return true
  })

  // Получаем уникальные курсы для фильтра
  const courses = Array.from(
    new Set(
      employeeStats.flatMap(stat => 
        stat.results.map(r => ({ id: r.course_id, title: r.course?.title || 'Неизвестный курс' }))
      )
    )
  )

  if (orgLoading || loading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-gray-500">{t('org.statistics.loading')}</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="md" className="bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error}</p>
          <Button onClick={loadStatistics} className="mt-4">
            {t('org.statistics.actions.retry')}
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-8">
        <h1 className="h2 mb-2">{t('org.statistics.title')}</h1>
        <p className="text-gray-600 dark:text-gray-400">
          {t('org.statistics.subtitle')}
        </p>
      </div>

      {/* Фильтры */}
      <div className="mb-6 flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <select
            value={selectedEmployee || ''}
            onChange={(e) => setSelectedEmployee(e.target.value || null)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            <option value="">{t('org.statistics.filters.allEmployees')}</option>
            {employeeStats.map((stat) => (
              <option key={stat.employee.id} value={stat.employee.id}>
                {stat.employee.full_name || stat.employee.email}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <select
            value={selectedCourse || ''}
            onChange={(e) => setSelectedCourse(e.target.value || null)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            <option value="">{t('org.statistics.filters.allCourses')}</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>
        {(selectedEmployee || selectedCourse) && (
          <Button
            variant="ghost"
            onClick={() => {
              setSelectedEmployee(null)
              setSelectedCourse(null)
            }}
          >
            {t('org.statistics.filters.reset')}
          </Button>
        )}
      </div>

      {/* Статистика по сотрудникам */}
      {filteredStats.length === 0 ? (
        <Card padding="md">
          <div className="text-center py-12 text-gray-500">
            {selectedEmployee || selectedCourse
              ? 'Нет результатов по выбранным фильтрам'
              : 'Нет данных о прохождении тестов'}
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {filteredStats.map((stat) => (
            <Card key={stat.employee.id} padding="lg">
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-semibold mb-1">
                      {stat.employee.full_name || 'Без имени'}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {stat.employee.email}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {stat.averageScore}%
                    </div>
                    <p className="text-xs text-gray-500">Средний балл</p>
                  </div>
                </div>

                {/* Общая статистика */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Всего тестов
                    </p>
                    <p className="text-2xl font-bold">{stat.totalTests}</p>
                  </div>
                  <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Пройдено
                    </p>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                      {stat.passedTests}
                    </p>
                  </div>
                  <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg">
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Не пройдено
                    </p>
                    <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                      {stat.totalTests - stat.passedTests}
                    </p>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Процент успеха
                    </p>
                    <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {stat.totalTests > 0
                        ? Math.round((stat.passedTests / stat.totalTests) * 100)
                        : 0}%
                    </p>
                  </div>
                </div>
              </div>

              {/* Детальные результаты */}
              {stat.results.length > 0 ? (
                <div>
                  <h4 className="font-semibold mb-4">Детальные результаты:</h4>
                  <div className="space-y-3">
                    {stat.results
                      .filter((r) => !selectedCourse || r.course_id === selectedCourse)
                      .map((result) => (
                        <div
                          key={result.id}
                          className="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <p className="font-medium">
                                {result.test?.title || 'Неизвестный тест'}
                              </p>
                              {result.course && (
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                  Курс: {result.course.title}
                                </p>
                              )}
                            </div>
                            <div className="text-right ml-4">
                              <Badge
                                variant={result.passed ? 'success' : 'error'}
                                size="sm"
                              >
                                {result.passed ? 'Пройден' : 'Не пройден'}
                              </Badge>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center justify-between text-sm">
                            <div className="flex gap-4">
                              <span>
                                <strong>{result.score}%</strong> правильных ответов
                              </span>
                              <span className="text-gray-500">
                                {result.correct_answers} из {result.total_questions}
                              </span>
                              {result.test?.passing_score && (
                                <span className="text-gray-500">
                                  Проходной балл: {result.test.passing_score}%
                                </span>
                              )}
                            </div>
                            <span className="text-gray-500">
                              {new Date(result.completed_at).toLocaleDateString('ru-RU', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center py-4">
                  Нет результатов тестов
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}





















