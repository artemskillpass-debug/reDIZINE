import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { authService } from '@/lib/authService'
import {
  getAssignments,
  getJournalEntries,
  getTestResults,
} from '@/shared/api/backendReads'
import { getCourseTests } from '@/shared/api/coursesApi'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'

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

type TestResult = {
  questionIndex: number
  selectedOptions: number[]
}

type Assignment = {
  id: string
  allow_test_retake: boolean
}

export default function EmployeeTakeTest() {
  const { courseId, testId } = useParams<{ courseId: string; testId: string }>()
  const navigate = useNavigate()
  const [test, setTest] = useState<CourseTest | null>(null)
  const [, setAssignment] = useState<Assignment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [answers, setAnswers] = useState<TestResult[]>([])
  const [submitted, setSubmitted] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [startedAt, setStartedAt] = useState<Date | null>(null)
  const [canRetake, setCanRetake] = useState(false)
  const [hasPreviousResult, setHasPreviousResult] = useState(false)
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const questions = test?.questions || []
  const passingScore = test?.passing_score || 70

  useEffect(() => {
    if (testId && courseId) {
      loadTest()
    }
  }, [testId, courseId])

  useEffect(() => {
    if (timeLeft !== null && timeLeft > 0 && !submitted && !submitting) {
      timerIntervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev === null || prev <= 1) {
            handleTimeUp()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
      }
    }
  }, [timeLeft, submitted, submitting])

  function handleTimeUp() {
    if (!submitted && !submitting) {
      notify.warn('Время истекло! Тест будет автоматически завершен.')
      handleSubmit(true)
    }
  }

  function formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  async function loadTest() {
    if (!testId || !courseId) return

    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError('Пользователь не авторизован')
        setLoading(false)
        return
      }

      // Грузим assignment, чтобы знать allow_test_retake (бэкенд возвращает этот флаг).
      const assignments = await getAssignments({ course_id: courseId, user_id: user.id })
      const assignmentData: Assignment | null = assignments[0]
        ? { id: assignments[0].id, allow_test_retake: assignments[0].allow_test_retake ?? false }
        : null

      setAssignment(assignmentData)

      const courseTests = await getCourseTests(courseId)

      // Спец-случай /test/no-tests — выясняем, есть ли тесты.
      if (testId === 'no-tests') {
        if (courseTests.length === 0) {
          setError('Тесты не были добавлены')
          setLoading(false)
          return
        }
        const sorted = [...courseTests].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
        navigate(`/Employee/courses/${courseId}/test/${sorted[0].id}`)
        return
      }

      const testData = courseTests.find((t) => t.id === testId)

      if (!testData) {
        if (courseTests.length === 0) {
          setError('Тесты не были добавлены')
        } else {
          setError('Тест не найден или у вас нет доступа к этому тесту. Убедитесь, что курс назначен вам.')
        }
        setLoading(false)
        return
      }

      const questionList = Array.isArray(testData.questions) ? testData.questions : []
      const loadedTest: CourseTest = {
        id: testData.id,
        course_id: testData.course_id ?? courseId,
        section_id: testData.section_id ?? null,
        title: testData.title ?? '',
        description: testData.description ?? null,
        questions: questionList as CourseTest['questions'],
        passing_score: testData.passing_score ?? null,
        time_limit_minutes: testData.time_limit_minutes ?? null,
        allow_retake: testData.allow_retake,
        order_index: testData.order_index ?? 0,
        created_at: '',
      }

      setTest(loadedTest)

      // journal_entries — проверяем, был ли сотрудник отправлен на пересдачу.
      let isRetakeRequested = false
      if (assignmentData?.id) {
        const entries = await getJournalEntries({ assignment_id: assignmentData.id })
        const journalEntry = entries[0] ?? null
        isRetakeRequested =
          journalEntry?.approval_status === 'rejected' && journalEntry?.approved_at !== null
      }

      // Предыдущие результаты теста.
      const allTestResults = await getTestResults({ course_id: courseId, user_id: user.id })
      const previousForTest = allTestResults
        .filter((r) => r.test_id === testId)
        .sort((a, b) => (b.attempt_number ?? 0) - (a.attempt_number ?? 0))

      if (previousForTest.length > 0) {
        setHasPreviousResult(true)
        const allowTestRetake = assignmentData?.allow_test_retake || false
        if (loadedTest.allow_retake || allowTestRetake || isRetakeRequested) {
          setCanRetake(true)
        } else {
          setError('Тест можно пройти только один раз. Обратитесь к администратору для повторного прохождения.')
          setLoading(false)
          return
        }
      } else if (isRetakeRequested) {
        setCanRetake(true)
        setHasPreviousResult(false)
      }

      setAnswers(
        loadedTest.questions.map((_, idx) => ({
          questionIndex: idx,
          selectedOptions: [],
        })),
      )

      if (loadedTest.time_limit_minutes) {
        setTimeLeft(loadedTest.time_limit_minutes * 60)
        setStartedAt(new Date())
      }
    } catch (err) {
      console.error('Error loading test:', err)
      setError('Ошибка загрузки теста')
    } finally {
      setLoading(false)
    }
  }

  function handleAnswerChange(questionIndex: number, optionIndex: number, isMultiple: boolean) {
    if (submitted || timeLeft === 0) return

    setAnswers(prev => {
      const updated = prev.map((ans, idx) => {
        if (idx !== questionIndex) return ans
        
        const currentAnswer = { ...ans }
        
        if (isMultiple) {
          const selectedIndex = currentAnswer.selectedOptions.indexOf(optionIndex)
          if (selectedIndex >= 0) {
            currentAnswer.selectedOptions = currentAnswer.selectedOptions.filter(i => i !== optionIndex)
          } else {
            currentAnswer.selectedOptions = [...currentAnswer.selectedOptions, optionIndex]
          }
        } else {
          currentAnswer.selectedOptions = [optionIndex]
        }
        
        return currentAnswer
      })
      
      return updated
    })
  }

  function calculateScore(): { score: number; total: number; percentage: number } {
    if (!test || !test.questions) return { score: 0, total: 0, percentage: 0 }

    let correctAnswers = 0
    const totalQuestions = test.questions.length

    test.questions.forEach((question, qIndex) => {
      const userAnswer = answers[qIndex]?.selectedOptions || []
      const correctOptions = question.options
        .map((opt, idx) => opt.isCorrect ? idx : -1)
        .filter(idx => idx >= 0)
        .sort()

      const userSelected = [...userAnswer].sort()

      if (correctOptions.length === userSelected.length &&
          correctOptions.every((val, idx) => val === userSelected[idx])) {
        correctAnswers++
      }
    })

    const percentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0

    return { score: correctAnswers, total: totalQuestions, percentage }
  }

  async function handleSubmit(timeUp = false) {
    if (!test || !testId || !courseId) return

    if (submitted || submitting) return

    const unanswered = answers.some((ans) => ans.selectedOptions.length === 0)

    if (!timeUp && unanswered) {
      if (!confirm('Некоторые вопросы не отвечены. Вы уверены, что хотите завершить тест?')) {
        return
      }
    }

    setSubmitting(true)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError('Пользователь не авторизован')
        return
      }

      const result = calculateScore()
      setScore(result.percentage)
      setSubmitted(true)

      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }

      try {
        await apiClient.post('/functions/v1/test-results', {
          test_id: testId,
          course_id: courseId,
          user_id: user.id,
          score: result.percentage,
          correct_answers: result.score,
          total_questions: result.total,
          answers: answers,
          passed: result.percentage >= passingScore,
          attempt_number: 1,
          completed_at: new Date().toISOString(),
        })
      } catch (saveErr) {
        handleApiError(saveErr, 'Не удалось сохранить результат теста')
      }

      try {
        const userAssignments = await getAssignments({
          course_id: courseId,
          user_id: user.id,
        })
        const assignment = (userAssignments ?? [])[0]
        if (assignment) {
          await apiClient.patch(`/functions/v1/assignments/${assignment.id}`, {
            status: result.percentage >= passingScore ? 'completed' : 'in_progress',
            progress: result.percentage >= passingScore ? 100 : Math.max(0, result.percentage),
          })
        }
      } catch (updateErr) {
        handleApiError(updateErr, 'Не удалось обновить прогресс назначения')
      }
    } catch (err) {
      console.error('Error submitting test:', err)
      handleApiError(err, 'Ошибка при сохранении результатов')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-white/70">Загрузка...</div>
      </div>
    )
  }

  if (error || !test) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="md" className="mb-6 bg-primary-dark border border-white/10">
          <p className="text-white">{error || 'Тест не найден'}</p>
          <Button onClick={() => navigate(`/Employee/courses/${courseId}`)} className="mt-4">
            Вернуться к курсу
          </Button>
        </Card>
      </div>
    )
  }

  if (submitted && score !== null) {
    const passed = score >= passingScore

    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="lg" className="mb-6 bg-primary-dark border border-white/10">
          <div className="text-center">
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-4">{test.title}</h1>
            {test.description && (
              <p className="text-white/80 mb-6">{test.description}</p>
            )}

            <div className={`inline-block p-8 rounded-lg mb-6 ${
              passed 
                ? 'bg-green-900/20 border-2 border-green-500' 
                : 'bg-red-900/20 border-2 border-red-500'
            }`}>
              <div className="text-6xl mb-4">{passed ? '✅' : '❌'}</div>
              <h2 className="text-2xl font-bold mb-2 text-white">
                {passed ? 'Тест завершен!' : 'Тест завершен'}
              </h2>
              <p className="text-sm text-white/70 mt-4">
                Результаты теста будут проверены администратором
              </p>
              <p className="text-sm text-white/70">
                Вы будете уведомлены о решении о допуске к работе
              </p>
            </div>

            <Card padding="md" className="mb-6 bg-white/5 border border-white/10">
              <p className="text-sm text-white/80">
                <strong>Обратите внимание:</strong> Детальные результаты теста доступны только администратору вашей организации. 
                После проверки результатов вы получите информацию о допуске к работе.
              </p>
            </Card>

            <div className="flex gap-4 justify-center flex-wrap">
              <Button onClick={() => navigate(`/Employee/courses/${courseId}`)}>
                Вернуться к курсу
              </Button>
              {canRetake && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSubmitted(false)
                    setScore(null)
                    setAnswers(questions.map((_, idx) => ({
                      questionIndex: idx,
                      selectedOptions: [],
                    })))
                    if (test.time_limit_minutes) {
                      setTimeLeft(test.time_limit_minutes * 60)
                      setStartedAt(new Date())
                    }
                  }}
                >
                  Пройти заново
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    )
  }

  // Подавляем lint warning о неиспользуемом startedAt — переменная нужна для side-effect в loadTest/handleSubmit.
  void startedAt

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-6">
        <Button variant="ghost" onClick={() => navigate(`/Employee/courses/${courseId}`)} className="mb-4 text-white/80 hover:text-white">
          ← Назад к курсу
        </Button>
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight">{test.title}</h1>
          {timeLeft !== null && (
            <Badge variant={timeLeft < 300 ? 'error' : 'info'} size="md" className="text-lg font-mono">
              ⏱️ {formatTime(timeLeft)}
            </Badge>
          )}
        </div>
        {test.description && (
          <p className="text-lg md:text-xl text-white/80">{test.description}</p>
        )}
        <div className="mt-4 flex items-center gap-4 text-sm text-white/80">
          <span>❓ Вопросов: {questions.length}</span>
          <span>✅ Проходной балл: {passingScore}%</span>
          {test.time_limit_minutes && (
            <span>⏱️ Время: {test.time_limit_minutes} мин</span>
          )}
          {hasPreviousResult && (
            <Badge variant="warning" size="sm">
              Повторная попытка
            </Badge>
          )}
        </div>
      </div>

      {timeLeft === 0 && (
        <Card padding="md" className="mb-6 bg-red-900/20 border-red-500">
          <p className="text-red-300 font-semibold">
            ⏰ Время истекло! Тест завершен автоматически.
          </p>
        </Card>
      )}

      <div className="space-y-6 mb-6">
        {questions.map((question, qIndex) => (
          <Card key={qIndex} padding="lg" className="bg-primary-dark border border-white/10">
            <h3 className="text-lg font-semibold mb-4 text-white">
              Вопрос {qIndex + 1}: {question.question}
            </h3>
            <div className="space-y-3">
              {question.options.map((option, oIndex) => {
                const isSelected = answers[qIndex]?.selectedOptions.includes(oIndex) || false
                const inputId = `question-${qIndex}-option-${oIndex}`
                
                return (
                  <label
                    key={oIndex}
                    htmlFor={inputId}
                    className={`flex items-start gap-3 p-3 rounded-lg cursor-pointer border-2 transition-colors ${
                      submitted || timeLeft === 0
                        ? 'opacity-50 cursor-not-allowed'
                        : isSelected
                        ? 'bg-primary/30 border-primary'
                        : 'bg-white/10 border-white/20 hover:bg-white/15'
                    }`}
                  >
                    <input
                      id={inputId}
                      type={question.type === 'single' ? 'radio' : 'checkbox'}
                      name={question.type === 'single' ? `question-${qIndex}` : undefined}
                      checked={isSelected}
                      onChange={() => {
                        if (!submitted && (timeLeft === null || timeLeft > 0)) {
                          handleAnswerChange(qIndex, oIndex, question.type === 'multiple')
                        }
                      }}
                      disabled={submitted || timeLeft === 0}
                      className="mt-1 w-4 h-4 cursor-pointer flex-shrink-0"
                    />
                    <span className="flex-1 select-none text-white">{option.text}</span>
                  </label>
                )
              })}
            </div>
          </Card>
        ))}
      </div>

      <div className="flex justify-between items-center">
        <p className="text-sm text-white/80">
          Отвечено: {answers.filter(a => a.selectedOptions.length > 0).length} из {questions.length}
        </p>
        <div className="flex items-center gap-4">
          {timeLeft !== null && timeLeft < 300 && timeLeft > 0 && (
            <Badge variant="error" className="text-sm">
              ⚠️ Осталось меньше 5 минут!
            </Badge>
          )}
          <Button
            onClick={() => handleSubmit(false)}
            disabled={submitting || timeLeft === 0}
            size="lg"
            className="shadow-lg hover:shadow-xl"
          >
            {submitting ? 'Обработка...' : 'Завершить тест'}
          </Button>
        </div>
      </div>
    </div>
  )
}
