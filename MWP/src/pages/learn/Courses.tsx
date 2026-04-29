import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import Input from '@/shared/ui/Input'
import { CategoryPills } from '@/shared/ui/CategoryPills'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { authService } from '@/lib/authService'
import {
  getAssignments,
  getCoursesList,
  getProfiles,
} from '@/shared/api/backendReads'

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
  assignment: {
    id: string
    expires_at: string | null
    created_at: string
    progress: number | null
    status: string | null
  }
}

export default function EmployeeCourses() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [courses, setCourses] = useState<Course[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [selectedCourseDetail, setSelectedCourseDetail] = useState<Course | null>(null)

  useEffect(() => {
    loadCourses()
  }, [])

  async function loadCourses() {
    setLoading(true)
    setError(null)
    try {
      const me = await authService.me()
      if (!me.ok || !me.user?.user_id) {
        setError('Пользователь не авторизован')
        setLoading(false)
        return
      }
      const userId = me.user.user_id

      const [assignments, allCourses] = await Promise.all([
        getAssignments({ user_id: userId }),
        getCoursesList(),
      ])

      const coursesById = new Map(allCourses.map((c) => [c.id, c]))

      // Собираем список responsible_person_id, чтобы одним запросом подтянуть профили.
      const responsibleIds = new Set<string>()
      for (const a of assignments) {
        const course = coursesById.get(a.course_id)
        if (course?.responsible_person_id) {
          responsibleIds.add(course.responsible_person_id)
        }
      }

      const profiles = responsibleIds.size > 0 ? await getProfiles() : []
      const profilesById = new Map(profiles.map((p) => [p.id, p]))

      const now = new Date()

      const merged: Course[] = []
      for (const assignment of assignments) {
        const course = coursesById.get(assignment.course_id)
        if (!course || course.status !== 'published') continue

        if (assignment.expires_at) {
          const expiresDate = new Date(assignment.expires_at)
          if (expiresDate <= now) continue
        }

        const responsibleProfile = course.responsible_person_id
          ? profilesById.get(course.responsible_person_id)
          : null

        merged.push({
          id: course.id,
          title: course.title ?? '',
          category: course.category ?? null,
          description: course.description ?? null,
          status: (course.status === 'published' ? 'published' : 'draft') as
            | 'published'
            | 'draft',
          created_at: course.created_at ?? '',
          responsible_person_id: course.responsible_person_id ?? null,
          responsible_person: responsibleProfile
            ? {
                id: responsibleProfile.id,
                full_name: responsibleProfile.full_name,
                email: responsibleProfile.email,
                responsibility_area: responsibleProfile.responsibility_area,
              }
            : null,
          assignment: {
            id: assignment.id,
            expires_at: assignment.expires_at,
            created_at: assignment.created_at ?? '',
            progress: assignment.progress,
            status: assignment.status,
          },
        })
      }

      // Сортируем по дате назначения, новые сверху.
      merged.sort((a, b) => {
        const ta = a.assignment.created_at ? new Date(a.assignment.created_at).getTime() : 0
        const tb = b.assignment.created_at ? new Date(b.assignment.created_at).getTime() : 0
        return tb - ta
      })

      setCourses(merged)
    } catch (err) {
      console.error('Error loading courses:', err)
      setError('Ошибка загрузки курсов')
      setCourses([])
    } finally {
      setLoading(false)
    }
  }

  function getStatusText(progress: number | null): string {
    const prog = progress || 0
    if (prog === 0) return 'Не начат'
    if (prog === 100) return 'Завершен'
    return 'В процессе'
  }

  function isExpired(expiresAt: string | null): boolean {
    if (!expiresAt) return false
    return new Date(expiresAt) <= new Date()
  }

  // Категории из курсов
  const categoryItems = useMemo(() => {
    const cats = new Set<string>()
    courses.forEach((c) => {
      if (c.category?.trim()) cats.add(c.category.trim())
    })
    const sorted = Array.from(cats).sort()
    return [
      { value: 'all', label: t('sa.marketplace.allCategories') },
      ...sorted.map((c) => ({ value: c, label: c })),
    ]
  }, [courses, t])

  const filteredCourses = courses.filter((course) => {
    const matchesSearch = !searchQuery.trim() ||
      course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (course.description || '').toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = selectedCategory === 'all' || course.category === selectedCategory
    return matchesSearch && matchesCategory
  })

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

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-8">
        <h1 className="h2 mb-2">Мои курсы</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Курсы, назначенные вам для изучения
        </p>
      </div>

      {!loading && courses.length > 0 && (
        <div className="mb-6">
          <Input
            placeholder="Поиск по названию или описанию..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {categoryItems.length > 1 && (
            <CategoryPills
              items={categoryItems}
              selectedValue={selectedCategory}
              onSelect={setSelectedCategory}
            />
          )}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      ) : error ? (
        <div className="text-center py-12 text-red-500">{error}</div>
      ) : filteredCourses.length === 0 ? (
        <Card padding="md">
          <div className="text-center py-12 text-gray-500">
            {courses.length === 0 ? (
              <>
                <p>У вас пока нет назначенных курсов</p>
                <p className="text-sm mt-2">Обратитесь к администратору организации</p>
              </>
            ) : (
              <p>Курсы не найдены</p>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course, index) => {
            const expired = isExpired(course.assignment.expires_at)
            const progress = course.assignment.progress || 0
            const isFirstCourse = index === 0

            return (
              <Card
                key={course.id}
                padding="md"
                hover
                {...(isFirstCourse ? { 'data-tour': 'employee-course-card' } : {})}
                className={`flex flex-col cursor-pointer ${expired ? 'opacity-60' : ''}`}
                onClick={() => {
                  setSelectedCourseDetail(course)
                  setIsDetailModalOpen(true)
                }}
              >
                <div className="flex-1">
                  <div className="flex items-start justify-between mb-3">
                    {course.category && (
                      <Badge variant="info" size="sm">
                        {course.category}
                      </Badge>
                    )}
                    <Badge
                      variant={expired ? 'error' : 'success'}
                      size="sm"
                    >
                      {expired ? 'Истек' : getExpiresText(course.assignment.expires_at)}
                    </Badge>
                  </div>
                  <h3 className="text-lg font-semibold mb-2 text-gray-900 dark:text-white">
                    {course.title}
                  </h3>
                  {course.description && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-3 line-clamp-2">
                      {course.description}
                    </p>
                  )}

                  <div className="mt-4">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-xs text-gray-600 dark:text-gray-400 min-w-[40px] text-right">
                        {progress}%
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 dark:text-gray-500">
                      <span>{getStatusText(course.assignment.progress)}</span>
                      {course.assignment.created_at && (
                        <span>
                          Назначен: {new Date(course.assignment.created_at).toLocaleDateString('ru-RU')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    {...(isFirstCourse && !expired ? { 'data-tour': 'employee-course-start' } : {})}
                    onClick={() => navigate(`/Employee/courses/${course.id}`)}
                    disabled={expired}
                  >
                    {expired
                      ? 'Доступ закрыт'
                      : progress === 0
                      ? 'Начать'
                      : progress === 100
                      ? 'Повторить'
                      : 'Продолжить'}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Modal с подробной информацией о курсе */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false)
          setSelectedCourseDetail(null)
        }}
        title={selectedCourseDetail?.title || 'Информация о курсе'}
        size="lg"
      >
        {selectedCourseDetail && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {selectedCourseDetail.title}
              </h3>
              <div className="flex flex-wrap gap-2 mb-4">
                {selectedCourseDetail.category && (
                  <Badge variant="info" size="sm">
                    {selectedCourseDetail.category}
                  </Badge>
                )}
                <Badge
                  variant={selectedCourseDetail.status === 'published' ? 'success' : 'warning'}
                  size="sm"
                >
                  {selectedCourseDetail.status === 'published' ? 'Опубликован' : 'Черновик'}
                </Badge>
                {isExpired(selectedCourseDetail.assignment.expires_at) ? (
                  <Badge variant="error" size="sm">
                    Истек
                  </Badge>
                ) : (
                  <Badge variant="success" size="sm">
                    {getExpiresText(selectedCourseDetail.assignment.expires_at)}
                  </Badge>
                )}
              </div>
            </div>

            {selectedCourseDetail.description && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Описание
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                  {selectedCourseDetail.description}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Прогресс
                </h4>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-primary h-2 rounded-full transition-all"
                      style={{ width: `${selectedCourseDetail.assignment.progress || 0}%` }}
                    />
                  </div>
                  <span className="text-sm text-gray-600 dark:text-gray-400 min-w-[40px] text-right">
                    {selectedCourseDetail.assignment.progress || 0}%
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                  {getStatusText(selectedCourseDetail.assignment.progress)}
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Дата создания
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {new Date(selectedCourseDetail.created_at).toLocaleString('ru-RU', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Дата назначения
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {new Date(selectedCourseDetail.assignment.created_at).toLocaleString('ru-RU', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              {selectedCourseDetail.assignment.expires_at && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Срок действия доступа
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {new Date(selectedCourseDetail.assignment.expires_at).toLocaleString('ru-RU', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              )}
            </div>

          </div>
        )}
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsDetailModalOpen(false)
              setSelectedCourseDetail(null)
            }}
          >
            Закрыть
          </Button>
          {selectedCourseDetail && (
            <Button
              onClick={() => {
                setIsDetailModalOpen(false)
                navigate(`/Employee/courses/${selectedCourseDetail.id}`)
              }}
              disabled={isExpired(selectedCourseDetail.assignment.expires_at)}
            >
              {selectedCourseDetail.assignment.progress === 0
                ? 'Начать курс'
                : selectedCourseDetail.assignment.progress === 100
                ? 'Повторить курс'
                : 'Продолжить курс'}
            </Button>
          )}
        </ModalFooter>
      </Modal>
    </div>
  )
}




