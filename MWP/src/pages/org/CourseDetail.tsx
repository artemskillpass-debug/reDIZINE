import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { authService } from '@/lib/authService'
import {
  getProfiles,
  getAssignments,
  getCoursesList,
  getCourseSections,
  getCourseVideos,
  getCourseSectionMaterials,
  getTestResults,
} from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { getCourseTests, upsertVideoProgress } from '@/shared/api/coursesApi'
import { getCourseSectionMaterialDownloadURL } from '@/lib/storageClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import { toYouTubeEmbedUrl, isYouTubeUrl } from '@/shared/utils/youtube'

type Course = {
  id: string
  title: string
  category: string | null
  description: string | null
  status: 'published' | 'draft'
  created_at: string
  responsible_person_id?: string | null
  responsible_person?: {
    id: string
    full_name: string | null
    email: string | null
    responsibility_area: string | null
  } | null
}

type CourseSection = {
  id: string
  course_id: string
  title: string
  description: string | null
  order_index: number
}

type CourseVideo = {
  id: string
  course_id: string
  section_id: string | null
  title: string
  description: string | null
  video_url: string
  duration_seconds: number | null
  order_index: number
}

type CourseTest = {
  id: string
  course_id: string
  section_id: string | null
  title: string
  description: string | null
  questions: any[]
  passing_score: number | null
  allow_retake: boolean
  order_index: number
}

type CourseMaterial = {
  id: string
  section_id: string
  course_id: string
  file_name: string
  file_path: string
  file_size: number | null
  mime_type: string | null
  created_at: string
}

type Assignment = {
  id: string
  expires_at: string | null
}

type VideoProgress = {
  video_id: string
  watched_seconds: number
  is_completed: boolean
}

export default function OrgAdminCourseDetail() {
  const { courseId } = useParams<{ courseId: string }>()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'overview' | 'test'>('overview')
  const [course, setCourse] = useState<Course | null>(null)
  const [sections, setSections] = useState<CourseSection[]>([])
  const [videos, setVideos] = useState<CourseVideo[]>([])
  const [tests, setTests] = useState<CourseTest[]>([])
  const [materials, setMaterials] = useState<CourseMaterial[]>([])
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [selectedVideo, setSelectedVideo] = useState<CourseVideo | null>(null)
  const [videoProgress, setVideoProgress] = useState<Map<string, VideoProgress>>(new Map())
  const [testResults, setTestResults] = useState<Map<string, { passed: boolean; score: number; canRetake: boolean }>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCourseDetails, setShowCourseDetails] = useState(false)

  useEffect(() => {
    if (courseId) {
      loadCourseData()
    }
  }, [courseId])

  // Автоматически выбираем первое видео при загрузке
  useEffect(() => {
    if (activeTab === 'overview' && videos.length > 0 && !selectedVideo) {
      const firstSection = sections[0]
      if (firstSection) {
        const firstSectionVideo = videos.find(v => v.section_id === firstSection.id)
        if (firstSectionVideo) {
          setSelectedVideo(firstSectionVideo)
          return
        }
      }
      const firstVideo = videos.find(v => !v.section_id) || videos[0]
      if (firstVideo) {
        setSelectedVideo(firstVideo)
      }
    }
  }, [videos.length, sections.length, activeTab])

  async function loadCourseData() {
    if (!courseId) return

    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError('Пользователь не авторизован')
        setLoading(false)
        return
      }

      // Проверяем роль пользователя
      const myProfiles = await getProfiles({ id: user.id })
      const profile = myProfiles[0] ?? null
      const isOrgAdmin = profile?.role === 'org_admin'

      // Назначения текущего пользователя на этот курс
      const myAssignments = await getAssignments({ user_id: user.id, course_id: courseId })
      const assignmentData = (myAssignments ?? []).find(
        (a: any) => a.course_id === courseId
      ) as any | undefined

      if (!isOrgAdmin) {
        if (!assignmentData) {
          setError('У вас нет доступа к этому курсу')
          setLoading(false)
          return
        }
        if (assignmentData.expires_at) {
          const expiresDate = new Date(assignmentData.expires_at)
          if (expiresDate <= new Date()) {
            setError('Доступ к этому курсу истек')
            setLoading(false)
            return
          }
        }
        setAssignment(assignmentData)
      } else if (assignmentData) {
        setAssignment(assignmentData)
      }

      // Загружаем курс с информацией об ответственном
      const allCourses = await getCoursesList({})
      const courseData = (allCourses ?? []).find((c: any) => c.id === courseId) as any
      if (!courseData) {
        setError('Курс не найден')
        setLoading(false)
        return
      }

      let respPerson = null as any
      if (courseData.responsible_person_id) {
        const respList = await getProfiles({ id: courseData.responsible_person_id })
        respPerson = respList[0] ?? null
      }

      const processedCourse: Course = {
        ...(courseData as any),
        responsible_person: respPerson,
      }

      setCourse(processedCourse)

      // Загружаем разделы
      await loadSections()

      // Загружаем видео
      await loadVideos()

      // Загружаем тесты
      await loadTests()

      // Загружаем материалы
      await loadMaterials()

      // Загружаем результаты тестов (после загрузки тестов)
      setTimeout(() => loadTestResults(), 100)
    } catch (err) {
      console.error('Error loading course data:', err)
      setError('Ошибка загрузки данных курса')
    } finally {
      setLoading(false)
    }
  }

  async function loadSections() {
    if (!courseId) return

    try {
      const data = await getCourseSections({ course_id: courseId })
      const sorted = (data ?? [])
        .slice()
        .sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0))
      setSections(sorted as CourseSection[])
    } catch (err) {
      console.error('Error loading sections:', err)
      setSections([])
    }
  }

  async function loadVideos() {
    if (!courseId) return

    try {
      const data = await getCourseVideos({ course_id: courseId })
      const sorted = (data ?? [])
        .slice()
        .sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0))
      setVideos(sorted as CourseVideo[])
    } catch (err) {
      console.error('Error loading videos:', err)
      setVideos([])
    }
  }

  async function loadMaterials() {
    if (!courseId) return

    try {
      const data = await getCourseSectionMaterials({ course_id: courseId })
      const sorted = (data ?? [])
        .slice()
        .sort(
          (a: any, b: any) =>
            new Date(b.created_at ?? 0).getTime() -
            new Date(a.created_at ?? 0).getTime()
        )
      setMaterials(sorted as CourseMaterial[])
    } catch (err) {
      console.error('Error loading materials:', err)
      setMaterials([])
    }
  }

  async function handleDownloadMaterial(materialId: string, fileName: string) {
    try {
      const url = await getCourseSectionMaterialDownloadURL(materialId)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch (err) {
      handleApiError(err, 'Ошибка скачивания файла')
    }
  }

  function formatFileSize(bytes: number | null): string {
    if (!bytes) return '-'
    if (bytes < 1024) return `${bytes} Б`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
  }

  async function updateVideoProgress(videoId: string, watchedSeconds: number, isCompleted: boolean) {
    if (!courseId) return

    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const progress: VideoProgress = {
        video_id: videoId,
        watched_seconds: watchedSeconds,
        is_completed: isCompleted,
      }

      try {
        await upsertVideoProgress({
          video_id: videoId,
          course_id: courseId,
          watched_seconds: watchedSeconds,
          is_completed: isCompleted,
          last_watched_at: new Date().toISOString(),
        })
      } catch (e) {
        console.error('Error updating video progress:', e)
        return
      }

      // Обновляем локальное состояние (для будущего использования в UI)
      setVideoProgress((prev: Map<string, VideoProgress>) => {
        const updated = new Map(prev)
        updated.set(videoId, progress)
        return updated
      })
      // Используем videoProgress для предотвращения предупреждения
      void videoProgress
    } catch (err) {
      console.error('Error updating video progress:', err)
    }
  }

  // Функция для получения следующего видео
  function getNextVideo(currentVideo: CourseVideo): CourseVideo | null {
    if (!currentVideo) return null

    // Сортируем все видео по order_index
    const sortedVideos = [...videos].sort((a, b) => {
      // Сначала по section_id, потом по order_index
      if (a.section_id !== b.section_id) {
        const aSection = sections.find(s => s.id === a.section_id)
        const bSection = sections.find(s => s.id === b.section_id)
        if (aSection && bSection) {
          return aSection.order_index - bSection.order_index
        }
        if (aSection) return -1
        if (bSection) return 1
      }
      return (a.order_index || 0) - (b.order_index || 0)
    })

    const currentIndex = sortedVideos.findIndex(v => v.id === currentVideo.id)
    if (currentIndex === -1 || currentIndex === sortedVideos.length - 1) {
      return null
    }

    return sortedVideos[currentIndex + 1]
  }

  // Функция завершения урока и перехода к следующему
  async function handleCompleteLesson() {
    if (!selectedVideo || !courseId) {
      notify.error('Ошибка: отсутствуют необходимые данные')
      return
    }

    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        notify.error('Ошибка: пользователь не авторизован')
        return
      }

      // Отмечаем текущее видео как завершенное
      await updateVideoProgress(selectedVideo.id, selectedVideo.duration_seconds || 0, true)

      // Получаем следующее видео
      const nextVideo = getNextVideo(selectedVideo)

      if (nextVideo) {
        // Если есть следующее видео - переключаемся на него
        setSelectedVideo(nextVideo)
        // Прокручиваем к началу страницы для удобства
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        // Если это последнее видео - проверяем, что все тесты пройдены (если есть assignment)
        if (assignment) {
          // Проверяем, что все тесты пройдены перед завершением курса
          if (tests.length > 0) {
            // Загружаем актуальные результаты тестов напрямую
            const currentUser = await authService.getCurrentUser()
            if (!currentUser) {
              notify.error('Ошибка: пользователь не авторизован')
              return
            }

            let results: any[] = []
            try {
              const all = await getTestResults({ user_id: currentUser.id, course_id: courseId })
              results = (all ?? []).filter((r: any) => r.course_id === courseId)
            } catch (resultsError) {
              console.error('Error loading test results:', resultsError)
            }

            // Группируем результаты по test_id (берем последнюю попытку)
            const latestResults = new Map<string, { passed: boolean; score: number; attempt_number: number }>()
            if (results) {
              results.forEach((result: any) => {
                const existing = latestResults.get(result.test_id)
                if (!existing || result.attempt_number > existing.attempt_number) {
                  latestResults.set(result.test_id, {
                    passed: result.passed,
                    score: result.score,
                    attempt_number: result.attempt_number || 0,
                  })
                }
              })
            }

            // Проверяем, что все тесты пройдены
            const allTestsPassed = tests.every(test => {
              const result = latestResults.get(test.id)
              return result?.passed === true
            })

            if (!allTestsPassed) {
              // Показываем карточку с предупреждением и кнопкой
              setShowCourseDetails(true)
              return
            }

            // Обновляем состояние результатов тестов
            await loadTestResults()
          }

          try {
            await apiClient.patch(`/functions/v1/assignments/${assignment.id}`, {
              progress: 100,
              status: 'completed',
            })
          } catch (assignmentError) {
            handleApiError(assignmentError, 'Ошибка при обновлении прогресса курса')
            return
          }

          const journalData = {
            assignment_id: assignment.id,
            user_id: user.id,
            course_id: courseId,
            marked_at: new Date().toISOString(),
            approval_status: 'pending',
          }

          try {
            await apiClient.post('/functions/v1/journal-entries', journalData)
          } catch (journalEntriesError) {
            console.warn('Не удалось создать запись в журнале, но курс завершен:', journalEntriesError)
          }

          // Обновляем локальное состояние assignment
          setAssignment(prev => prev ? { ...prev } : null)

          // Перенаправляем на главный экран курсов
          navigate('/org/courses')
        } else {
          // Если нет assignment (org-admin просматривает курс без назначения)
          // Просто перенаправляем на список курсов
          navigate('/org/courses')
        }
      }
    } catch (err) {
      handleApiError(err, 'Ошибка при завершении урока. Попробуйте еще раз.')
    }
  }

  async function loadTests() {
    if (!courseId) return

    try {
      const data = await getCourseTests(courseId)
      const sorted = (data ?? [])
        .slice()
        .sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0))
      setTests(sorted as CourseTest[])
    } catch (err: any) {
      console.error('Error loading tests:', err)
      setTests([])
    }
  }

  async function loadTestResults() {
    if (!courseId) return

    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      // Загружаем результаты тестов
      let results: any[] = []
      try {
        const all = await getTestResults({ user_id: user.id, course_id: courseId })
        results = (all ?? []).filter((r: any) => r.course_id === courseId)
      } catch (resultsError) {
        console.error('Error loading test results:', resultsError)
        return
      }

      // Загружаем настройки назначения для проверки разрешения на повторное прохождение
      const myAssignments = await getAssignments({ user_id: user.id, course_id: courseId })
      const assignmentData = (myAssignments ?? []).find(
        (a: any) => a.course_id === courseId
      ) as any | undefined

      const allowTestRetake = assignmentData?.allow_test_retake || false

      // Группируем результаты по test_id (берем последнюю попытку)
      const resultsMap = new Map<string, { passed: boolean; score: number; canRetake: boolean }>()
      const groupedResults = new Map<string, any>()
      
      ;(results || []).forEach((result: any) => {
        const existing = groupedResults.get(result.test_id)
        if (!existing || result.attempt_number > existing.attempt_number) {
          groupedResults.set(result.test_id, result)
        }
      })

      // Используем текущие загруженные тесты из состояния
      const currentTests = tests.length > 0 ? tests : []
      
      // Для каждого теста проверяем, можно ли его пересдать
      currentTests.forEach(test => {
        const result = groupedResults.get(test.id)
        if (result) {
          resultsMap.set(test.id, {
            passed: result.passed,
            score: result.score,
            canRetake: test.allow_retake || allowTestRetake,
          })
        } else {
          resultsMap.set(test.id, {
            passed: false,
            score: 0,
            canRetake: test.allow_retake || allowTestRetake,
          })
        }
      })

      setTestResults(resultsMap)
    } catch (err) {
      console.error('Error loading test results:', err)
    }
  }

  function getExpiresText(expiresAt: string | null): string {
    if (!expiresAt) return 'Бессрочный доступ'
    const expiresDate = new Date(expiresAt)
    const now = new Date()
    const diff = expiresDate.getTime() - now.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    
    if (days < 0) return 'Доступ истек'
    if (days === 0) return 'Истекает сегодня'
    if (days === 1) return 'Истекает завтра'
    return `Истекает через ${days} ${days === 1 ? 'день' : days < 5 ? 'дня' : 'дней'}`
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      </div>
    )
  }

  if (error || !course) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="md" className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error || 'Курс не найден'}</p>
          <Button onClick={() => navigate('/org/courses')} className="mt-4">
            Вернуться к курсам
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Карточка с предупреждением о необходимости пройти тест */}
      {showCourseDetails && course && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 flex items-center justify-center p-4">
          <Card padding="lg" className="border-4 border-yellow-500 dark:border-yellow-400 shadow-2xl bg-white dark:bg-gray-900 rounded-xl max-w-md w-full">
            <div className="space-y-6">
              {/* Иконка и заголовок */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center shadow-lg flex-shrink-0">
                  <span className="text-4xl">⚠️</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                    Необходимо пройти тест
                  </h3>
                  <p className="text-base text-gray-600 dark:text-gray-400">
                    Для завершения курса необходимо пройти все тесты
                  </p>
                </div>
              </div>

              {/* Кнопки действий */}
              <div className="flex gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={() => {
                    setShowCourseDetails(false)
                    setActiveTab('test')
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  Пройти тест
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => {
                    setShowCourseDetails(false)
                  }}
                >
                  Отмена
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
      {/* Header */}
      <div className="mb-8">
        <Button variant="ghost" onClick={() => navigate('/org/dashboard')} className="mb-4">
          ← Назад к панели управления
        </Button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="h2 mb-2">{course.title}</h1>
            <div className="flex items-center gap-3">
              {course.category && (
                <Badge variant="info" size="sm">
                  {course.category}
                </Badge>
              )}
              {assignment && (
                <Badge variant="success" size="sm">
                  {getExpiresText(assignment.expires_at)}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'overview'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Обзор
          </button>
          <button
            onClick={() => setActiveTab('test')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'test'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Тесты ({tests.length})
          </button>
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Левая колонка - Видео плеер */}
            <div className="lg:col-span-2 space-y-4">
              <Card padding="lg" className="bg-white dark:bg-gray-800">
                {selectedVideo ? (
                  <div className="space-y-4">
                    <div className="aspect-video w-full bg-black rounded-lg overflow-hidden shadow-lg">
                      {isYouTubeUrl(selectedVideo.video_url) ? (
                        <iframe
                          title={selectedVideo.title}
                          src={toYouTubeEmbedUrl(selectedVideo.video_url)}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={selectedVideo.video_url}
                          controls
                          className="w-full h-full"
                        >
                          Ваш браузер не поддерживает видео.
                        </video>
                      )}
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                        {selectedVideo.title}
                      </h2>
                      {selectedVideo.description && (
                        <p className="text-gray-600 dark:text-gray-400 mb-3">
                          {selectedVideo.description}
                        </p>
                      )}
                      {selectedVideo.duration_seconds && (
                        <p className="text-sm text-gray-500 dark:text-gray-500">
                          ⏱️ {Math.floor(selectedVideo.duration_seconds / 60)}:
                          {(selectedVideo.duration_seconds % 60).toString().padStart(2, '0')}
                        </p>
                      )}
                    </div>
                    {/* Кнопка завершения урока */}
                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                      <Button
                        onClick={handleCompleteLesson}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white font-medium py-3 px-6 rounded-lg transition-colors"
                      >
                        Завершить урок и перейти к следующему
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="aspect-video w-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900 rounded-lg flex items-center justify-center">
                    <div className="text-center">
                      <svg
                        className="w-20 h-20 mx-auto text-gray-400 dark:text-gray-600 mb-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <p className="text-gray-500 dark:text-gray-400 font-medium">
                        Выберите урок для просмотра
                      </p>
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Правая колонка - Список уроков */}
            <div className="lg:col-span-1">
              <Card padding="lg" className="bg-white dark:bg-gray-800 sticky top-4">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Уроки</h3>

                {(() => {
                  const totalDuration = videos.reduce((sum, v) => sum + (v.duration_seconds || 0), 0)
                  const hours = Math.floor(totalDuration / 3600)
                  const minutes = Math.floor((totalDuration % 3600) / 60)
                  return (
                    <div className="mb-4 pb-4 border-b border-gray-200 dark:border-gray-700">
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Общая продолжительность:{' '}
                        {hours > 0 && (
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {hours} {hours === 1 ? 'час' : hours < 5 ? 'часа' : 'часов'}
                          </span>
                        )}{' '}
                        {minutes > 0 && (
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {minutes} {minutes === 1 ? 'минута' : minutes < 5 ? 'минуты' : 'минут'}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {sections.length}{' '}
                        {sections.length === 1
                          ? 'урок'
                          : sections.length < 5
                            ? 'урока'
                            : 'уроков'}
                      </p>
                    </div>
                  )
                })()}

                {sections.length === 0 ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <p className="text-sm">Уроки пока не добавлены</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[600px] overflow-y-auto">
                    {sections.map((section, index) => {
                      const sectionVideos = videos.filter((v) => v.section_id === section.id)
                      const sectionDuration = sectionVideos.reduce(
                        (sum, v) => sum + (v.duration_seconds || 0),
                        0,
                      )
                      const sectionMinutes = Math.floor(sectionDuration / 60)
                      const firstVideo = sectionVideos.length > 0 ? sectionVideos[0] : null

                      return (
                        <div key={section.id} className="space-y-1">
                          <div
                            className={`group cursor-pointer rounded-lg p-3 transition-all ${
                              selectedVideo?.section_id === section.id && !sectionVideos.find(v => v.id === selectedVideo.id)
                                ? 'bg-primary/10 border-2 border-primary dark:bg-primary/20'
                                : 'bg-gray-50 dark:bg-gray-700/50 border-2 border-transparent hover:bg-gray-100 dark:hover:bg-gray-700'
                            }`}
                            onClick={() => {
                              if (firstVideo) {
                                setSelectedVideo(firstVideo)
                              }
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 dark:bg-primary/30 flex items-center justify-center text-primary font-bold text-sm mt-0.5">
                                {index + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-sm text-gray-900 dark:text-white line-clamp-2">
                                  Урок {index + 1}: {section.title}
                                </h4>
                                <div className="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                  <span>📹 {sectionVideos.length}</span>
                                  {sectionMinutes > 0 && (
                                    <span>
                                      ⏱️ {sectionMinutes}{' '}
                                      {sectionMinutes === 1
                                        ? 'мин'
                                        : sectionMinutes < 5
                                          ? 'мин'
                                          : 'мин'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {sectionVideos.length > 0 && (
                            <div className="ml-11 space-y-1">
                              {sectionVideos.map((video) => (
                                <div
                                  key={video.id}
                                  className={`group/video cursor-pointer rounded-lg p-2 transition-all ${
                                    selectedVideo?.id === video.id
                                      ? 'bg-primary/10 border border-primary dark:bg-primary/20'
                                      : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                                  }`}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedVideo(video)
                                  }}
                                >
                                  <div className="flex items-center gap-2">
                                    <div className="flex-shrink-0 w-6 h-6 rounded bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-xs text-gray-600 dark:text-gray-400">
                                      <svg
                                        className="w-3 h-3"
                                        fill="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path d="M8 5v14l11-7z" />
                                      </svg>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-medium text-gray-900 dark:text-white truncate">
                                        {video.title}
                                      </p>
                                      {video.duration_seconds && (
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                          {Math.floor(video.duration_seconds / 60)}:
                                          {(video.duration_seconds % 60).toString().padStart(2, '0')}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                    
                    {/* Тесты в конце списка */}
                    {tests.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                          Тесты ({tests.length})
                        </h4>
                        <div className="space-y-1">
                          {tests.map((test) => {
                            const result = testResults.get(test.id)
                            const isPassed = result?.passed || false
                            return (
                              <div
                                key={test.id}
                                className={`group/test cursor-pointer rounded-lg p-2 transition-all ${
                                  isPassed
                                    ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
                                    : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                                }`}
                                onClick={() => {
                                  setActiveTab('test')
                                  window.scrollTo({ top: 0, behavior: 'smooth' })
                                }}
                              >
                                <div className="flex items-center gap-2">
                                  <div className={`flex-shrink-0 w-6 h-6 rounded flex items-center justify-center text-xs ${
                                    isPassed
                                      ? 'bg-green-200 dark:bg-green-800 text-green-700 dark:text-green-300'
                                      : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                                  }`}>
                                    {isPassed ? '✓' : '📝'}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium text-gray-900 dark:text-white truncate">
                                      {test.title}
                                    </p>
                                    {result && (
                                      <p className={`text-xs ${
                                        isPassed
                                          ? 'text-green-600 dark:text-green-400'
                                          : 'text-gray-500 dark:text-gray-400'
                                      }`}>
                                        {isPassed ? `✓ Пройден (${result.score}%)` : `✗ Не пройден (${result.score}%)`}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>
          </div>

          {/* Описание курса вверху */}
          {course.description && (
            <Card padding="lg" className="bg-white dark:bg-gray-800">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Описание</h3>
              <div className="prose dark:prose-invert max-w-none">
                <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                  {course.description}
                </p>
              </div>
            </Card>
          )}

          {/* Материалы урока */}
          <Card padding="lg" className="bg-white dark:bg-gray-800">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Материалы урока</h3>

            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-600">
              <div className="grid grid-cols-12 gap-4 p-3 border-b border-gray-200 dark:border-gray-600 bg-gray-100 dark:bg-gray-700">
                <div className="col-span-6">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Название</span>
                </div>
                <div className="col-span-3 text-center">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Размер</span>
                </div>
                <div className="col-span-3 text-right">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Действие</span>
                </div>
              </div>

              {materials.length === 0 ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  <svg
                    className="w-12 h-12 mx-auto mb-3 text-gray-400 dark:text-gray-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <p className="text-sm">Материалы урока пока не добавлены</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200 dark:divide-gray-600">
                  {materials.map((material) => {
                    const section = sections.find(s => s.id === material.section_id)
                    return (
                      <div
                        key={material.id}
                        className="grid grid-cols-12 gap-4 p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                      >
                        <div className="col-span-6 flex items-center gap-3">
                          <svg
                            className="w-5 h-5 text-gray-500 dark:text-gray-400 flex-shrink-0"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                            />
                          </svg>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {material.file_name}
                            </p>
                            {section && (
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                Урок: {section.title}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="col-span-3 flex items-center justify-center">
                          <span className="text-sm text-gray-600 dark:text-gray-400">
                            {formatFileSize(material.file_size)}
                          </span>
                        </div>
                        <div className="col-span-3 flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadMaterial(material.id, material.file_name)}
                            className="text-primary hover:text-primary/80"
                          >
                            <svg
                              className="w-4 h-4 mr-1"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                              />
                            </svg>
                            Скачать
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Test Tab */}
      {activeTab === 'test' && (
        <div>
          {tests.length === 0 ? (
            <Card padding="md">
              <div className="text-center py-12 text-gray-500">
                Тесты пока не добавлены
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {tests.map((test) => (
                <Card key={test.id} padding="md">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">{test.title}</h3>
                      {test.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                          {test.description}
                        </p>
                      )}
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        <p>❓ Вопросов: {test.questions?.length || 0}</p>
                        {test.passing_score && (
                          <p>✅ Проходной балл: {test.passing_score}%</p>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/org/courses/${courseId}/test/${test.id}`)}
                    >
                      Пройти тест
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}


















