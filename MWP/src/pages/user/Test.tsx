import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { authService } from '@/lib/authService'
import { getAssignments, getCoursesList, getTestResults } from '@/shared/api/backendReads'
import { getCourseTests } from '@/shared/api/coursesApi'

type CourseTest = {
  id: string
  course_id: string
  section_id: string | null
  title: string
  description: string | null
  questions: Array<{
    id?: string
    question: string
    type: 'single' | 'multiple'
    options: Array<{ text: string; isCorrect: boolean }>
  }>
  passing_score: number | null
  time_limit_minutes: number | null
  allow_retake: boolean
  order_index: number
  created_at: string
}

type Course = {
  id: string
  title: string
  category: string | null
}

export default function EmployeeTests() {
  const { courseId } = useParams<{ courseId: string }>()
  const navigate = useNavigate()
  const [course, setCourse] = useState<Course | null>(null)
  const [tests, setTests] = useState<CourseTest[]>([])
  const [testResults, setTestResults] = useState<Map<string, { passed: boolean; score: number; canRetake: boolean }>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (courseId) {
      loadData()
    }
  }, [courseId])

  async function loadData() {
    if (!courseId) return

    setLoading(true)
    setError(null)

    try {
      // Бэкенд не имеет /courses/:id, поэтому фильтруем общий список.
      const courses = await getCoursesList()
      const courseData = courses.find((c) => c.id === courseId)

      if (!courseData) {
        setError('Курс не найден')
        setLoading(false)
        return
      }

      setCourse({
        id: courseData.id,
        title: courseData.title ?? '',
        category: courseData.category ?? null,
      })

      await loadTests()
    } catch (err) {
      console.error('Error loading data:', err)
      setError('Ошибка загрузки данных')
    } finally {
      setLoading(false)
    }
  }

  async function loadTests() {
    if (!courseId) return

    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setTests([])
        return
      }

      const assignments = await getAssignments({ course_id: courseId, user_id: user.id })
      const assignmentData = assignments[0] ?? null

      if (!assignmentData) {
        console.log('No assignment found for course:', courseId)
        setTests([])
        return
      }

      const items = await getCourseTests(courseId)
      const sorted = [...items].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))

      const loadedTests: CourseTest[] = sorted.map((t) => ({
        id: t.id,
        course_id: t.course_id ?? courseId,
        section_id: t.section_id ?? null,
        title: t.title ?? '',
        description: t.description ?? null,
        questions: (Array.isArray(t.questions) ? t.questions : []) as CourseTest['questions'],
        passing_score: t.passing_score ?? null,
        time_limit_minutes: t.time_limit_minutes ?? null,
        allow_retake: t.allow_retake,
        order_index: t.order_index ?? 0,
        created_at: '',
      }))

      setTests(loadedTests)
      await loadTestResults(loadedTests)
    } catch (err) {
      console.error('Error loading tests:', err)
      setTests([])
    }
  }

  async function loadTestResults(testsList: CourseTest[] = tests) {
    if (!courseId) return

    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const results = await getTestResults({ course_id: courseId, user_id: user.id })

      // allow_test_retake берём из assignment.
      const assignments = await getAssignments({ course_id: courseId, user_id: user.id })
      const allowTestRetake = assignments[0]?.allow_test_retake ?? false

      const resultsMap = new Map<string, { passed: boolean; score: number; canRetake: boolean }>()

      for (const result of results) {
        const passed = result.passed ?? false
        const score = result.score ?? 0
        const test = testsList.find((t) => t.id === result.test_id)
        const canRetake = allowTestRetake || test?.allow_retake || false

        resultsMap.set(result.test_id, { passed, score, canRetake })
      }

      setTestResults(resultsMap)
    } catch (err) {
      console.error('Error loading test results:', err)
    }
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-white/70">Загрузка...</div>
      </div>
    )
  }

  if (error || !course) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="md" className="mb-6 bg-primary-dark border border-white/10">
          <p className="text-white">{error || 'Курс не найден'}</p>
          <Button onClick={() => navigate('/Employee/courses')} className="mt-4">
            Вернуться к курсам
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="mb-8">
        <Button 
          variant="ghost" 
          onClick={() => navigate(`/Employee/courses/${courseId}`)} 
          className="mb-4 text-white/80 hover:text-white"
        >
          ← Назад к курсу
        </Button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">
              Тесты
            </h1>
            <p className="text-white/70">
              Курс: {course.title}
            </p>
          </div>
        </div>
      </div>

      {/* Секция с тестами */}
      <Card padding="lg" className="bg-primary/15 border border-primary/20">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">Список тестов</h2>
        </div>

        {tests.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">📝</div>
            <h3 className="text-xl font-bold text-white mb-2">Тесты не были добавлены</h3>
            <p className="text-white/70">
              Для этого курса пока не добавлены тесты. Обратитесь к администратору для получения дополнительной информации.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {tests.map((test) => {
              const testResult = testResults.get(test.id)
              const canRetake = testResult?.canRetake || false
              const hasPassed = testResult?.passed || false
              const isDisabled = hasPassed && !canRetake

              return (
                <Card key={test.id} padding="md" className="bg-primary-dark border border-primary-dark">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-white mb-2 break-words">{test.title}</h3>
                      {test.description && (
                        <p className="text-sm text-white/80 mb-3 break-words">
                          {test.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-sm text-white/70">
                        <span className="whitespace-nowrap">❓ Вопросов: {test.questions?.length || 0}</span>
                        {test.passing_score && (
                          <span className="whitespace-nowrap">✅ Проходной балл: {test.passing_score}%</span>
                        )}
                        {test.time_limit_minutes && (
                          <span className="whitespace-nowrap">⏱️ Время: {test.time_limit_minutes} мин</span>
                        )}
                        {hasPassed && (
                          <Badge variant="success" size="sm">
                            Пройден
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 sm:ml-4 w-full sm:w-auto">
                      {isDisabled ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled
                          className="w-full sm:w-auto"
                        >
                          Пройден
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            
                            if (!courseId || !test.id) {
                              return
                            }
                            
                            navigate(`/Employee/courses/${courseId}/test/${test.id}`)
                          }}
                          className="w-full sm:w-auto"
                        >
                          Пройти тест
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
