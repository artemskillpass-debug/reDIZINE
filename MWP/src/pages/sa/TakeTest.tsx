import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import { authService } from '@/lib/authService'
import { getAssignments } from '@/shared/api/backendReads'
import { getCourseTests } from '@/shared/api/coursesApi'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { normalizeRole } from '@/shared/lib/rbac'

type CourseTest = {
  id: string
  course_id: string
  title: string
  description: string | null
  questions: Array<{
    id?: string
    question: string
    type: 'single' | 'multiple'
    options: Array<{ text: string; isCorrect: boolean }>
  }>
  passing_score: number | null
  order_index: number
  created_at: string
}

type TestResult = {
  questionIndex: number
  selectedOptions: number[]
}

export default function TakeTest() {
  const { courseId, testId } = useParams<{ courseId: string; testId: string }>()
  const navigate = useNavigate()
  const { email, role } = useAuthInfo()
  const [test, setTest] = useState<CourseTest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [answers, setAnswers] = useState<TestResult[]>([])
  const [submitted, setSubmitted] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [markingInJournal, setMarkingInJournal] = useState(false)
  const [showJournalConfirm, setShowJournalConfirm] = useState(false)
  const [journalMarked, setJournalMarked] = useState(false)
  
  // Определяем роль пользователя
  const userRole = email && role ? normalizeRole(email, role) : null
  const isEmployee = userRole === 'employee'

  useEffect(() => {
    if (testId) {
      loadTest()
    }
  }, [testId])

  async function loadTest() {
    if (!testId) return
    if (!courseId) {
      setError('Курс не указан')
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const tests = await getCourseTests(courseId)
      const found = tests.find((t) => t.id === testId)

      if (!found) {
        setError('Тест не найден')
        setLoading(false)
        return
      }

      const qRaw = found.questions
      const qList = Array.isArray(qRaw) ? qRaw : []
      setTest({
        id: found.id,
        course_id: found.course_id,
        title: found.title,
        description: found.description,
        questions: qList as CourseTest['questions'],
        passing_score: found.passing_score,
        order_index: found.order_index,
        created_at: '',
      })

      setAnswers(qList.map((_, idx) => ({
        questionIndex: idx,
        selectedOptions: [],
      })))
    } catch (err: any) {
      console.error('Error loading test:', err)
      if (err?.name === 'AbortError' || err?.message?.includes('aborted') || err?.message?.includes('превысил')) {
        setError('Загрузка теста заняла слишком много времени. Попробуйте обновить страницу.')
      } else {
        setError('Ошибка загрузки теста')
      }
    } finally {
      setLoading(false)
    }
  }

  function handleAnswerChange(questionIndex: number, optionIndex: number, isMultiple: boolean) {
    setAnswers(prev => {
      // Создаем новый массив, чтобы гарантировать обновление состояния
      const updated = prev.map((ans, idx) => {
        if (idx !== questionIndex) return ans
        
        const currentAnswer = { ...ans }
        
        if (isMultiple) {
          // Множественный выбор - переключаем состояние
          const selectedIndex = currentAnswer.selectedOptions.indexOf(optionIndex)
          if (selectedIndex >= 0) {
            // Удаляем из выбранных
            currentAnswer.selectedOptions = currentAnswer.selectedOptions.filter(i => i !== optionIndex)
          } else {
            // Добавляем к выбранным
            currentAnswer.selectedOptions = [...currentAnswer.selectedOptions, optionIndex]
          }
        } else {
          // Одиночный выбор - заменяем весь массив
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

      // Проверяем, совпадают ли выбранные ответы с правильными
      if (correctOptions.length === userSelected.length &&
          correctOptions.every((val, idx) => val === userSelected[idx])) {
        correctAnswers++
      }
    })

    const percentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0

    return { score: correctAnswers, total: totalQuestions, percentage }
  }

  async function handleSubmit() {
    if (!test || !testId || !courseId) return

    const unanswered = answers.some((ans) => {
      return ans.selectedOptions.length === 0
    })

    if (unanswered) {
      if (!confirm('Некоторые вопросы не отвечены. Вы уверены, что хотите завершить тест?')) {
        return
      }
    }

    setSubmitting(true)
    try {
      const result = calculateScore()
      setScore(result.percentage)
      setSubmitted(true)

      const user = await authService.getCurrentUser()
      if (user) {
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
          console.warn('Не удалось сохранить результат теста:', saveErr)
        }
      }
    } catch (err) {
      handleApiError(err, 'Ошибка при сохранении результатов')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-gray-500">Загрузка теста...</div>
      </div>
    )
  }

  if (error || !test) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="md" className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error || 'Тест не найден'}</p>
          <Button onClick={() => navigate(`/sa/courses/${courseId}`)} className="mt-4">
            Вернуться к курсу
          </Button>
        </Card>
      </div>
    )
  }

  const questions = test.questions || []
  const passingScore = test.passing_score || 70

  function handleMarkInJournalClick() {
    setShowJournalConfirm(true)
  }

  async function handleMarkInJournal() {
    if (!courseId || !test) return

    setMarkingInJournal(true)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        notify.error('Ошибка: пользователь не авторизован')
        return
      }

      const assignmentsForUser = await getAssignments({
        user_id: user.id,
        course_id: courseId,
      })
      const assignmentData = (assignmentsForUser ?? [])[0]

      if (!assignmentData) {
        notify.error('Ошибка: не найдено назначение курса')
        return
      }

      try {
        await apiClient.patch(`/functions/v1/assignments/${assignmentData.id}`, {
          status: 'completed',
          progress: 100,
        })
      } catch (assignErr) {
        console.warn('Не удалось обновить assignment:', assignErr)
      }

      try {
        await apiClient.post('/functions/v1/journal-entries', {
          assignment_id: assignmentData.id,
          user_id: user.id,
          course_id: courseId,
          marked_at: new Date().toISOString(),
          approval_status: 'pending',
        })
      } catch (journalErr) {
        console.warn('Не удалось создать запись в журнале:', journalErr)
      }

      notify.success('Отмечено в журнале')
      setJournalMarked(true)
      setShowJournalConfirm(false)
    } catch (err: any) {
      handleApiError(err, 'Ошибка при отметке в журнале')
    } finally {
      setMarkingInJournal(false)
    }
  }

  if (submitted && score !== null) {
    const result = calculateScore()
    const passed = score >= passingScore

    // Для employee показываем упрощенный экран результатов
    if (isEmployee) {
      return (
        <div className="p-6 md:p-10 max-w-container mx-auto">
          <Card padding="lg" className="mb-6">
            <div className="text-center">
              <h1 className="h2 mb-4">{test.title}</h1>
              
              {/* Блок "Тест завершен!" */}
              <div className="inline-block p-8 rounded-lg mb-6 bg-green-500 dark:bg-green-600 border-2 border-green-400 dark:border-green-500">
                <div className="text-6xl mb-4 text-white">✅</div>
                <h2 className="text-2xl font-bold mb-2 text-white">
                  Тест завершен!
                </h2>
                <p className="text-sm text-green-100 dark:text-green-200">
                  Результаты теста будут проверены администратором<br />
                  Вы будете уведомлены о решении о допуске к работе
                </p>
              </div>

              {/* Информационный блок */}
              <Card padding="md" className="mb-6 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-left">
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  <strong>Обратите внимание:</strong> Детальные результаты теста доступны только администратору вашей организации. После проверки результатов вы получите информацию о допуске к работе.
                </p>
              </Card>

              {/* Блок подтверждения отметки в журнале */}
              {journalMarked && (
                <Card padding="md" className="mb-6 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
                  <div className="flex items-center gap-3 justify-center">
                    <div className="text-2xl">✅</div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      Вы отметились в журнале. Запись отправлена администратору на проверку.
                    </p>
                  </div>
                </Card>
              )}

              {/* Кнопки действий */}
              {!journalMarked && (
                <div className="flex gap-4 justify-center">
                  <Button
                    onClick={handleMarkInJournalClick}
                    disabled={markingInJournal}
                    size="lg"
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    Отметиться в журнале
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => navigate(`/Employee/courses/${courseId}`)}
                    size="lg"
                  >
                    Вернуться к курсу
                  </Button>
                </div>
              )}

              {journalMarked && (
                <div className="flex gap-4 justify-center">
                  <Button
                    onClick={() => navigate(`/Employee/courses/${courseId}`)}
                    size="lg"
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Вернуться к курсу
                  </Button>
                </div>
              )}
            </div>
          </Card>

          {/* Модальное окно подтверждения отметки в журнале */}
          {showJournalConfirm && (
            <div className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 flex items-center justify-center p-4">
              <Card padding="lg" className="border-4 border-yellow-500 dark:border-yellow-400 shadow-2xl bg-white dark:bg-gray-900 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
                      Подтверждение отметки в журнале
                    </h3>
                    <button
                      onClick={() => setShowJournalConfirm(false)}
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <p className="font-semibold text-sm text-gray-900 dark:text-white mb-3">
                      Внимательно прочитайте и подтвердите следующее:
                    </p>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700 dark:text-gray-300">
                      <li>Я подтверждаю, что прошел(а) курс обучения "{test.title}".</li>
                      <li>Я ознакомился(лась) со всеми материалами курса и прошел(а) все тесты.</li>
                      <li>Я понимаю, что результаты теста будут проверены администратором организации.</li>
                      <li>Я готов(а) к работе и подтверждаю свою готовность выполнять обязанности, связанные с пройденным курсом.</li>
                      <li>Я понимаю, что отметка в журнале означает мое согласие с тем, что я прошел обучение и готов(а) к работе.</li>
                    </ol>
                  </div>

                  <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg p-4">
                    <p className="font-semibold text-sm text-gray-900 dark:text-white mb-2">
                      Важно:
                    </p>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      Нажав кнопку "Подтвердить и отметиться", вы даете свое согласие на обработку данных и подтверждаете, что прошли курс обучения.
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
                      onClick={() => setShowJournalConfirm(false)}
                    >
                      Отмена
                    </Button>
                    <Button
                      variant="primary"
                      size="lg"
                      className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                      onClick={handleMarkInJournal}
                      disabled={markingInJournal}
                    >
                      {markingInJournal ? 'Обработка...' : 'Подтвердить и отметиться'}
                    </Button>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      )
    }

    // Для super_admin и org_admin показываем детальные результаты
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="lg" className="mb-6">
          <div className="text-center">
            <h1 className="h2 mb-4">{test.title}</h1>
            {test.description && (
              <p className="text-gray-600 dark:text-gray-400 mb-6">{test.description}</p>
            )}

            <div className={`inline-block p-8 rounded-lg mb-6 ${
              passed 
                ? 'bg-green-50 dark:bg-green-900/20 border-2 border-green-500' 
                : 'bg-red-50 dark:bg-red-900/20 border-2 border-red-500'
            }`}>
              <div className="text-6xl mb-4">{passed ? '✅' : '❌'}</div>
              <h2 className="text-2xl font-bold mb-2">
                {passed ? 'Тест пройден!' : 'Тест не пройден'}
              </h2>
              <p className="text-lg mb-2">
                Ваш результат: <strong>{score}%</strong>
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Правильных ответов: {result.score} из {result.total}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Проходной балл: {passingScore}%
              </p>
            </div>

            <div className="space-y-4 mb-6">
              {questions.map((question, qIndex) => {
                const userAnswer = answers[qIndex]?.selectedOptions || []
                const correctOptions = question.options
                  .map((opt, idx) => opt.isCorrect ? idx : -1)
                  .filter(idx => idx >= 0)

                const isCorrect = correctOptions.length === userAnswer.length &&
                  correctOptions.every((val, idx) => val === userAnswer[idx])

                return (
                  <Card key={qIndex} padding="md" className={`${
                    isCorrect ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'
                  }`}>
                    <div className="flex items-start gap-2 mb-3">
                      <span className="text-lg">{isCorrect ? '✅' : '❌'}</span>
                      <div className="flex-1">
                        <h3 className="font-semibold mb-2">
                          Вопрос {qIndex + 1}: {question.question}
                        </h3>
                        <div className="space-y-2">
                          {question.options.map((option, oIndex) => {
                            const isSelected = userAnswer.includes(oIndex)
                            const isCorrectOption = option.isCorrect
                            
                            return (
                              <div
                                key={oIndex}
                                className={`p-2 rounded ${
                                  isCorrectOption
                                    ? 'bg-green-100 dark:bg-green-800/30 border border-green-300 dark:border-green-700'
                                    : isSelected
                                    ? 'bg-red-100 dark:bg-red-800/30 border border-red-300 dark:border-red-700'
                                    : 'bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-700'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type={question.type === 'single' ? 'radio' : 'checkbox'}
                                    checked={isSelected}
                                    disabled
                                    className="w-4 h-4"
                                  />
                                  <span className={isCorrectOption ? 'font-semibold' : ''}>
                                    {option.text}
                                    {isCorrectOption && ' ✓ (Правильный ответ)'}
                                    {isSelected && !isCorrectOption && ' ✗ (Ваш ответ)'}
                                  </span>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>

            <div className="flex gap-4 justify-center">
              <Button onClick={() => {
                const basePath = isEmployee ? '/Employee' : '/sa'
                navigate(`${basePath}/courses/${courseId}`)
              }}>
                Вернуться к курсу
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setSubmitted(false)
                  setScore(null)
                  setAnswers(questions.map((_, idx) => ({
                    questionIndex: idx,
                    selectedOptions: [],
                  })))
                }}
              >
                Пройти заново
              </Button>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-6">
        <Button variant="ghost" onClick={() => {
          const basePath = isEmployee ? '/Employee' : '/sa'
          navigate(`${basePath}/courses/${courseId}`)
        }} className="mb-4">
          ← Назад к курсу
        </Button>
        <h1 className="h2 mb-2">{test.title}</h1>
        {test.description && (
          <p className="text-gray-600 dark:text-gray-400">{test.description}</p>
        )}
        <div className="mt-4 flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
          <span>❓ Вопросов: {questions.length}</span>
          <span>✅ Проходной балл: {passingScore}%</span>
        </div>
      </div>

      <div className="space-y-6 mb-6">
        {questions.map((question, qIndex) => (
          <Card key={qIndex} padding="lg">
            <h3 className="text-lg font-semibold mb-4">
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
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-500'
                        : 'bg-gray-50 dark:bg-gray-800 border-transparent hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  >
                    <input
                      id={inputId}
                      type={question.type === 'single' ? 'radio' : 'checkbox'}
                      name={question.type === 'single' ? `question-${qIndex}` : undefined}
                      checked={isSelected}
                      onChange={() => {
                        // Обрабатываем изменение состояния
                        handleAnswerChange(qIndex, oIndex, question.type === 'multiple')
                      }}
                      className="mt-1 w-4 h-4 cursor-pointer flex-shrink-0"
                    />
                    <span className="flex-1 select-none">{option.text}</span>
                  </label>
                )
              })}
            </div>
          </Card>
        ))}
      </div>

      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Отвечено: {answers.filter(a => a.selectedOptions.length > 0).length} из {questions.length}
        </p>
        <Button
          onClick={handleSubmit}
          disabled={submitting}
          size="lg"
        >
          {submitting ? 'Обработка...' : 'Завершить тест'}
        </Button>
      </div>
    </div>
  )
}

