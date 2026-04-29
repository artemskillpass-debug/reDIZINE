import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { authService } from '@/lib/authService'
import {
  getOrganizations,
  getProfiles,
  getCoursesList,
  getAssignments,
  getIndustryRequiredCategories,
  getCheckUps,
} from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { useOrganization } from '@/contexts/OrganizationContext'

type Course = {
  id: string
  title: string
  category: string | null
  description: string | null
  status: 'published' | 'draft'
  lessons_count?: number | null
  duration_minutes?: number | null
  responsible_person_id?: string | null
  responsible_person?: {
    id: string
    full_name: string | null
    email: string | null
    responsibility_area: string | null
  } | null
}

type CourseCheckUp = {
  course_id: string
  course: Course
  required: boolean
  notes: string | null
  priority: 'high' | 'medium' | 'low' | null
  deadline: string | null
  assigned_count: number
  completed_count: number
  in_progress_count: number
  not_started_count: number
  completion_percent: number
}

type OrganizationData = {
  id: string
  name: string | null
  description: string | null
  industry: string | null
  address: string | null
  phone: string | null
  email: string | null
  website: string | null
  contact_person: string | null
  compliance_info: Record<string, any> | null
  custom_fields: Record<string, any> | null
}

type OrganizationInfo = {
  organization_name: string | null
  total_employees: number
  total_courses: number
  available_courses: number
  assigned_courses: number
  required_courses_count: number
  completed_courses_count: number
  in_progress_courses_count: number
  not_started_courses_count: number
  overall_completion_percent: number
  readiness_score: number
  required_categories_count: number
  completed_categories_count: number
  is_ready_for_inspection: boolean
}

type CourseFilter = 'all' | 'required' | 'available' | 'assigned' | 'completed' | 'in_progress' | 'not_started'
type CourseSort = 'title' | 'priority' | 'deadline' | 'completion'

export default function OrgAdminCheckUp() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { loading: authLoading } = useAuthInfo()
  const { currentOrganization, isLoading: orgLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [organizationData, setOrganizationData] = useState<OrganizationData | null>(null)
  const [courses, setCourses] = useState<CourseCheckUp[]>([])
  const [organizationInfo, setOrganizationInfo] = useState<OrganizationInfo>({
    organization_name: null,
    total_employees: 0,
    total_courses: 0,
    available_courses: 0,
    assigned_courses: 0,
    required_courses_count: 0,
    completed_courses_count: 0,
    in_progress_courses_count: 0,
    not_started_courses_count: 0,
    overall_completion_percent: 0,
    readiness_score: 0,
    required_categories_count: 0,
    completed_categories_count: 0,
    is_ready_for_inspection: false,
  })
  const [isOrgEditModalOpen, setIsOrgEditModalOpen] = useState(false)
  const [courseFilter, setCourseFilter] = useState<CourseFilter>('all')
  const [courseSort, setCourseSort] = useState<CourseSort>('priority')
  const [searchQuery, setSearchQuery] = useState('')
  const [orgFormData, setOrgFormData] = useState({
    name: '',
    description: '',
    industry: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    contact_person: '',
  })

  useEffect(() => {
    if (!authLoading && !orgLoading) {
      loadData()
    }
  }, [authLoading, orgLoading, organizationId])

  async function loadData() {
    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError('Пользователь не авторизован')
        setLoading(false)
        return
      }

      if (!organizationId) {
        setError('Организация не найдена')
        setLoading(false)
        return
      }

      // Получаем полную информацию об организации
      const orgs = await getOrganizations({})
      const organization = (orgs.find((o: any) => o.id === organizationId) as any) ?? null

      if (organization) {
        setOrganizationData(organization)
        setOrgFormData({
          name: organization.name || '',
          description: organization.description || '',
          industry: organization.industry || '',
          address: organization.address || '',
          phone: organization.phone || '',
          email: organization.email || '',
          website: organization.website || '',
          contact_person: organization.contact_person || '',
        })
      }

      // Получаем сотрудников и курсы параллельно
      const [profilesData, allCoursesRaw, allAssignmentsRaw] = await Promise.all([
        getProfiles({ organization_id: organizationId }),
        getCoursesList({}),
        getAssignments({}),
      ])

      const employeesData = profilesData.filter(
        (p: any) => p.role === 'employee' || p.role === 'org_admin'
      )
      const employeeIds = employeesData.map((e: any) => e.id)
      const employeeIdSet = new Set(employeeIds)

      // Карта профилей для подстановки responsible_person по responsible_person_id
      const profileById = new Map<string, any>(profilesData.map((p: any) => [p.id, p]))

      const publishedCourses = (allCoursesRaw ?? [])
        .filter((c: any) => c.status === 'published')
        .sort((a: any, b: any) => (a.title ?? '').localeCompare(b.title ?? '', 'ru'))
        .map((course: any) => ({
          ...course,
          responsible_person: course.responsible_person_id
            ? profileById.get(course.responsible_person_id) ?? null
            : null,
        })) as Course[]

      // Назначения только для сотрудников организации
      const allAssignments = (allAssignmentsRaw ?? []).filter((a: any) =>
        employeeIdSet.has(a.user_id)
      )

      // Создаем мапу всех курсов (доступных)
      const courseMap = new Map<string, CourseCheckUp>()

      // Инициализируем все опубликованные курсы
      publishedCourses.forEach((course) => {
        courseMap.set(course.id, {
          course_id: course.id,
          course: course,
          required: false,
          notes: null,
          priority: null,
          deadline: null,
          assigned_count: 0,
          completed_count: 0,
          in_progress_count: 0,
          not_started_count: 0,
          completion_percent: 0,
        })
      })

      // Подсчитываем статистику по назначениям
      ;(allAssignments || []).forEach((assignment: any) => {
        const courseId = assignment.course_id
        if (!courseMap.has(courseId)) return

        const courseCheckUp = courseMap.get(courseId)!
        courseCheckUp.assigned_count++

        const status = assignment.status?.toLowerCase() || ''
        const progress = assignment.progress || 0

        if (status === 'completed' || progress >= 100) {
          courseCheckUp.completed_count++
        } else if (status === 'in_progress' || progress > 0) {
          courseCheckUp.in_progress_count++
        } else {
          courseCheckUp.not_started_count++
        }
      })

      // Вычисляем процент завершения для каждого курса
      courseMap.forEach((courseCheckUp) => {
        if (courseCheckUp.assigned_count > 0) {
          courseCheckUp.completion_percent = Math.round(
            (courseCheckUp.completed_count / courseCheckUp.assigned_count) * 100
          )
        }
      })

      // Загружаем обязательные категории для отрасли организации
      // Сначала загружаем универсальные (для всех отраслей), потом специфичные для отрасли
      const orgIndustry = organization?.industry || null
      let requiredCategories: string[] = []
      let industryRequired: any[] = []
      
      // Загружаем универсальные обязательные категории (industry = NULL)
      const allIndustryRequired = await getIndustryRequiredCategories({})
      const universalRequired = (allIndustryRequired ?? []).filter(
        (r: any) => r.industry == null
      )

      if (universalRequired.length > 0) {
        industryRequired = [...universalRequired]
        requiredCategories = universalRequired.map((r: any) => r.required_category)
        
        if (import.meta.env.DEV) {
          console.log('[CHECKUP] Загружены универсальные обязательные категории:', requiredCategories)
        }
      }

      // Если есть отрасль, загружаем также специфичные категории для этой отрасли
      if (orgIndustry) {
        const specificRequired = (allIndustryRequired ?? []).filter(
          (r: any) => r.industry === orgIndustry
        )

        if (specificRequired.length > 0) {
          industryRequired = [...industryRequired, ...specificRequired]
          // Добавляем категории, которых еще нет в списке
          specificRequired.forEach((r: any) => {
            if (!requiredCategories.includes(r.required_category)) {
              requiredCategories.push(r.required_category)
            }
          })
          
          if (import.meta.env.DEV) {
            console.log('[CHECKUP] Загружены специфичные категории для отрасли', orgIndustry + ':', specificRequired.map((r: any) => r.required_category))
          }
        }
      }
      
      if (import.meta.env.DEV) {
        console.log('[CHECKUP] Все обязательные категории:', requiredCategories)
        console.log('[CHECKUP] Отрасль организации:', orgIndustry)
      }

      // Автоматически помечаем курсы как обязательные, если их категория в списке обязательных
      // Нормализуем категории (trim и точное сравнение)
      const normalizedRequiredCategories = requiredCategories.map(cat => cat.trim())
      
      if (import.meta.env.DEV) {
        console.log('[CHECKUP] Нормализованные обязательные категории:', normalizedRequiredCategories)
      }
      
      if (normalizedRequiredCategories.length > 0) {
        let markedAsRequired = 0
        courseMap.forEach((courseCheckUp) => {
          if (courseCheckUp.course.category) {
            const courseCategory = courseCheckUp.course.category.trim()
            
            if (import.meta.env.DEV && courseCheckUp.course.category) {
              console.log('[CHECKUP] Проверяю курс:', {
                title: courseCheckUp.course.title,
                category: courseCategory,
                isInRequired: normalizedRequiredCategories.includes(courseCategory),
              })
            }
            
            // Проверяем, является ли категория курса обязательной
            if (normalizedRequiredCategories.includes(courseCategory)) {
              // Находим приоритет для этой категории (сначала ищем специфичный для отрасли, потом универсальный)
              const categoryInfo = orgIndustry
                ? industryRequired.find((r: any) => r.required_category?.trim() === courseCategory && r.industry === orgIndustry)
                || industryRequired.find((r: any) => r.required_category?.trim() === courseCategory && (r.industry === null || r.industry === undefined))
                : industryRequired.find((r: any) => r.required_category?.trim() === courseCategory)
              
              // Автоматически помечаем как обязательный
              courseCheckUp.required = true
              markedAsRequired++
              
              // Устанавливаем приоритет, если он не был задан ранее
              if (!courseCheckUp.priority && categoryInfo?.priority) {
                courseCheckUp.priority = categoryInfo.priority
              }
              
              if (import.meta.env.DEV) {
                console.log('[CHECKUP] ✅ Автоматически помечен как обязательный:', {
                  course: courseCheckUp.course.title,
                  category: courseCategory,
                  priority: categoryInfo?.priority || courseCheckUp.priority,
                  categoryInfo,
                })
              }
            }
          }
        })
        
        if (import.meta.env.DEV) {
          console.log('[CHECKUP] Всего курсов помечено как обязательные:', markedAsRequired)
        }
      } else {
        if (import.meta.env.DEV) {
          console.warn('[CHECKUP] ⚠️ Нет обязательных категорий для организации!')
        }
      }

      // Загружаем сохраненные данные Check UP из таблицы check_ups
      const checkUpsData = await getCheckUps({ organization_id: organizationId })

      // Объединяем данные из check_ups с данными о курсах
      // Важно: автоматическая обязательность (из industry) имеет приоритет над false из check_ups
      // Но если в check_ups явно установлено required = true - используем его
      ;(checkUpsData || []).forEach((checkUp: any) => {
        if (courseMap.has(checkUp.course_id)) {
          const courseCheckUp = courseMap.get(checkUp.course_id)!
          
          // Если в check_ups установлено required = true, используем его
          // Если required = false, но курс автоматически обязательный - сохраняем true
          // Если required = false и курс не обязательный - сохраняем false
          if (checkUp.required === true) {
            courseCheckUp.required = true
          } else if (checkUp.required === false && !courseCheckUp.required) {
            // Только если курс НЕ обязательный автоматически - можно установить false
            courseCheckUp.required = false
          }
          // Если checkUp.required = false, но courseCheckUp.required = true (автоматически) - оставляем true
          
          courseCheckUp.notes = checkUp.notes
          // Приоритет из check_ups имеет более высокий приоритет, чем автоматический
          if (checkUp.priority) {
            courseCheckUp.priority = checkUp.priority
          }
          courseCheckUp.deadline = checkUp.deadline
        }
      })

      const coursesList = Array.from(courseMap.values())

      // Обновляем статистику организации
      const totalEmployees = employeeIds.length
      const totalCourses = coursesList.length
      const availableCourses = coursesList.length
      const assignedCourses = coursesList.filter(c => c.assigned_count > 0).length
      const requiredCourses = coursesList.filter(c => c.required).length
      const completedCourses = coursesList.filter(c => c.completed_count > 0 && c.not_started_count === 0 && c.in_progress_count === 0).length
      const inProgressCourses = coursesList.filter(c => c.in_progress_count > 0).length
      const notStartedCourses = coursesList.filter(c => c.not_started_count > 0 && c.in_progress_count === 0 && c.completed_count === 0).length
      
      // Общий процент завершения (по всем назначениям)
      const totalAssignments = coursesList.reduce((sum, c) => sum + c.assigned_count, 0)
      const totalCompleted = coursesList.reduce((sum, c) => sum + c.completed_count, 0)
      const overallCompletion = totalAssignments > 0 
        ? Math.round((totalCompleted / totalAssignments) * 100) 
        : 0

      // Оценка готовности к проверкам на основе обязательных категорий
      // Для каждой обязательной категории проверяем, есть ли хотя бы один завершенный курс
      const requiredCategoriesCompleted = new Set<string>()
      const requiredCategoriesTotal = new Set(requiredCategories)
      
      coursesList.forEach((courseCheckUp) => {
        if (courseCheckUp.course.category && requiredCategories.includes(courseCheckUp.course.category)) {
          // Проверяем, завершен ли хотя бы один курс этой категории
          if (courseCheckUp.completed_count > 0 && courseCheckUp.not_started_count === 0 && courseCheckUp.in_progress_count === 0) {
            requiredCategoriesCompleted.add(courseCheckUp.course.category)
          }
        }
      })
      
      // Готовность = процент завершенных обязательных категорий (70%) + общий прогресс (30%)
      const categoriesCompletionPercent = requiredCategoriesTotal.size > 0
        ? (requiredCategoriesCompleted.size / requiredCategoriesTotal.size) * 100
        : 100
      
      const readinessScore = requiredCategoriesTotal.size > 0
        ? Math.round((categoriesCompletionPercent * 0.7) + (overallCompletion * 0.3))
        : overallCompletion

      const isReadyForInspection = readinessScore >= 100 && requiredCategoriesCompleted.size === requiredCategoriesTotal.size

      setOrganizationInfo({
        organization_name: organization?.name || null,
        total_employees: totalEmployees,
        total_courses: totalCourses,
        available_courses: availableCourses,
        assigned_courses: assignedCourses,
        required_courses_count: requiredCourses,
        completed_courses_count: completedCourses,
        in_progress_courses_count: inProgressCourses,
        not_started_courses_count: notStartedCourses,
        overall_completion_percent: overallCompletion,
        readiness_score: readinessScore,
        required_categories_count: requiredCategoriesTotal.size,
        completed_categories_count: requiredCategoriesCompleted.size,
        is_ready_for_inspection: isReadyForInspection,
      })

      setCourses(coursesList)
      setLoading(false)
    } catch (err: any) {
      console.error('Ошибка загрузки данных:', err)
      setError(err.message || 'Не удалось загрузить данные')
      setLoading(false)
    }
  }

  async function handleSaveOrganization() {
    if (!organizationId) return

    setSaving(true)
    setError(null)

    try {
      await apiClient.patch(`/functions/v1/organizations/${organizationId}`, {
        name: orgFormData.name.trim() || null,
        description: orgFormData.description.trim() || null,
        industry: orgFormData.industry.trim() || null,
        address: orgFormData.address.trim() || null,
        phone: orgFormData.phone.trim() || null,
        email: orgFormData.email.trim() || null,
        website: orgFormData.website.trim() || null,
        contact_person: orgFormData.contact_person.trim() || null,
      })

      await loadData()
      setIsOrgEditModalOpen(false)
    } catch (err: any) {
      handleApiError(err, 'Не удалось сохранить данные организации')
      setError(err?.message || 'Не удалось сохранить данные организации')
    } finally {
      setSaving(false)
    }
  }


  function getPriorityBadgeVariant(priority: 'high' | 'medium' | 'low' | null) {
    switch (priority) {
      case 'high':
        return 'error'
      case 'medium':
        return 'warning'
      case 'low':
        return 'info'
      default:
        return 'neutral'
    }
  }

  function formatDate(dateString: string | null) {
    if (!dateString) return '—'
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleDateString('ru-RU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  // Фильтрация и сортировка курсов
  const filteredAndSortedCourses = courses
    .filter((course) => {
      // Фильтр по поисковому запросу
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        if (
          !course.course.title.toLowerCase().includes(query) &&
          !course.course.category?.toLowerCase().includes(query) &&
          !course.notes?.toLowerCase().includes(query)
        ) {
          return false
        }
      }

      // Фильтр по типу
      switch (courseFilter) {
        case 'required':
          return course.required
        case 'available':
          return !course.required && course.assigned_count === 0
        case 'assigned':
          return course.assigned_count > 0
        case 'completed':
          return course.completed_count > 0 && course.not_started_count === 0 && course.in_progress_count === 0
        case 'in_progress':
          return course.in_progress_count > 0
        case 'not_started':
          return course.not_started_count > 0 && course.in_progress_count === 0 && course.completed_count === 0
        default:
          return true
      }
    })
    .sort((a, b) => {
      switch (courseSort) {
        case 'title':
          return a.course.title.localeCompare(b.course.title)
        case 'priority':
          const priorityOrder = { high: 0, medium: 1, low: 2, null: 3 }
          const aPriority = priorityOrder[a.priority || 'null']
          const bPriority = priorityOrder[b.priority || 'null']
          if (aPriority !== bPriority) return aPriority - bPriority
          return a.course.title.localeCompare(b.course.title)
        case 'deadline':
          if (!a.deadline && !b.deadline) return 0
          if (!a.deadline) return 1
          if (!b.deadline) return -1
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
        case 'completion':
          return b.completion_percent - a.completion_percent
        default:
          return 0
      }
    })

  if (loading || authLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500 dark:text-gray-400">Загрузка...</div>
        </div>
      </div>
    )
  }

  if (error && !organizationId) {
    return (
      <div className="p-6">
        <Card>
          <div className="text-red-600 dark:text-red-400">{error}</div>
          <Button onClick={loadData} className="mt-4">
            Попробовать снова
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Заголовок */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            {t('checkUp.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {t('checkUp.subtitle')}
          </p>
        </div>
        <div className="flex gap-3">
          <Button 
            variant="outline" 
            onClick={() => navigate('/org/dashboard')}
          >
            Панель управления
          </Button>
          <Button onClick={() => setIsOrgEditModalOpen(true)}>
            {t('checkUp.editOrganization')}
          </Button>
        </div>
      </div>

      {/* Информация об организации */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Название</div>
            <div className="text-lg font-semibold text-gray-900 dark:text-white">
              {organizationData?.name || '—'}
            </div>
          </div>
          {organizationData?.industry && (
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Отрасль</div>
              <div className="text-lg text-gray-900 dark:text-white">
                {organizationData.industry}
              </div>
            </div>
          )}
          {organizationData?.contact_person && (
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Контактное лицо</div>
              <div className="text-lg text-gray-900 dark:text-white">
                {organizationData.contact_person}
              </div>
            </div>
          )}
          {organizationData?.email && (
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Email</div>
              <div className="text-lg text-gray-900 dark:text-white">
                {organizationData.email}
              </div>
            </div>
          )}
          {organizationData?.phone && (
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Телефон</div>
              <div className="text-lg text-gray-900 dark:text-white">
                {organizationData.phone}
              </div>
            </div>
          )}
          {organizationData?.address && (
            <div className="md:col-span-2 lg:col-span-3">
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Адрес</div>
              <div className="text-lg text-gray-900 dark:text-white">
                {organizationData.address}
              </div>
            </div>
          )}
          {organizationData?.description && (
            <div className="md:col-span-2 lg:col-span-3">
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Описание</div>
              <div className="text-gray-900 dark:text-white">
                {organizationData.description}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Предупреждение о готовности к проверкам */}
      {!organizationInfo.is_ready_for_inspection && organizationInfo.required_categories_count > 0 && (
        <Card className="border-2 border-red-500 bg-red-50 dark:bg-red-900/20">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 mt-1">
              <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-red-900 dark:text-red-100 mb-2">
                ⚠️ Вы не готовы к проверкам
              </h3>
              <p className="text-red-800 dark:text-red-200 mb-3">
                Для прохождения проверок необходимо завершить обучение по всем обязательным категориям курсов.
              </p>
              <div className="space-y-2">
                <div className="text-sm text-red-700 dark:text-red-300">
                  <strong>Обязательных категорий:</strong> {organizationInfo.required_categories_count}
                </div>
                <div className="text-sm text-red-700 dark:text-red-300">
                  <strong>Завершено категорий:</strong> {organizationInfo.completed_categories_count} из {organizationInfo.required_categories_count}
                </div>
                <div className="mt-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-red-700 dark:text-red-300">Прогресс готовности:</span>
                    <span className="text-sm font-bold text-red-900 dark:text-red-100">
                      {organizationInfo.readiness_score}%
                    </span>
                  </div>
                  <div className="w-full bg-red-200 dark:bg-red-800 rounded-full h-3">
                    <div
                      className="bg-red-600 dark:bg-red-400 h-3 rounded-full transition-all"
                      style={{ width: `${organizationInfo.readiness_score}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Успешное сообщение о готовности */}
      {organizationInfo.is_ready_for_inspection && organizationInfo.required_categories_count > 0 && (
        <Card className="border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 mt-1">
              <svg className="w-8 h-8 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-emerald-900 dark:text-emerald-100 mb-2">
                ✅ Вы готовы к проверкам
              </h3>
              <p className="text-emerald-800 dark:text-emerald-200">
                Все обязательные категории курсов завершены. Организация готова к прохождению проверок.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Статистика организации */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
            Сотрудников
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {organizationInfo.total_employees}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
            Доступно курсов
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {organizationInfo.available_courses}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
            Назначено курсов
          </div>
          <div className="text-2xl font-bold text-primary">
            {organizationInfo.assigned_courses}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
            Обязательных курсов
          </div>
          <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
            {organizationInfo.required_courses_count}
          </div>
        </Card>
      </div>

      {/* Статистика готовности к проверкам */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
            Завершено курсов
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {organizationInfo.completed_courses_count}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
            В процессе
          </div>
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
            {organizationInfo.in_progress_courses_count}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
            Не начато
          </div>
          <div className="text-2xl font-bold text-red-600 dark:text-red-400">
            {organizationInfo.not_started_courses_count}
          </div>
        </Card>
        <Card className={`bg-gradient-to-br ${organizationInfo.is_ready_for_inspection ? 'from-emerald-500 to-emerald-600' : 'from-primary to-primary-dark'}`}>
          <div className="text-sm text-white/80 mb-1">
            Готовность к проверкам
          </div>
          <div className="text-3xl font-bold text-white">
            {organizationInfo.readiness_score}%
          </div>
          <div className="mt-2 text-xs text-white/70">
            {organizationInfo.required_categories_count > 0 && (
              <div>Категорий: {organizationInfo.completed_categories_count}/{organizationInfo.required_categories_count}</div>
            )}
            <div>Общий прогресс: {organizationInfo.overall_completion_percent}%</div>
          </div>
        </Card>
      </div>

      {/* Фильтры и поиск */}
      <Card>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Поиск по названию, категории или примечаниям..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {(['all', 'required', 'available', 'assigned', 'completed', 'in_progress', 'not_started'] as CourseFilter[]).map((filter) => (
              <Button
                key={filter}
                variant={courseFilter === filter ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setCourseFilter(filter)}
              >
                {filter === 'all' ? 'Все' :
                 filter === 'required' ? 'Обязательные' :
                 filter === 'available' ? 'Доступные' :
                 filter === 'assigned' ? 'Назначенные' :
                 filter === 'completed' ? 'Завершенные' :
                 filter === 'in_progress' ? 'В процессе' :
                 'Не начатые'}
              </Button>
            ))}
          </div>
          <div>
            <select
              value={courseSort}
              onChange={(e) => setCourseSort(e.target.value as CourseSort)}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="priority">По приоритету</option>
              <option value="title">По названию</option>
              <option value="deadline">По сроку</option>
              <option value="completion">По завершению</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Таблица курсов */}
      <Card padding="none">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Курсы организации
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Всего: {filteredAndSortedCourses.length} из {courses.length}
          </p>
        </div>

        {filteredAndSortedCourses.length === 0 ? (
          <div className="p-6 text-center text-gray-500 dark:text-gray-400">
            Нет курсов, соответствующих фильтру
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Курс
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Обязательный
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Приоритет
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Срок
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Назначено
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Завершено
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    В процессе
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Прогресс
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredAndSortedCourses.map((course) => (
                  <tr key={course.course_id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {course.course.title}
                      </div>
                      {course.course.category && (
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {course.course.category}
                        </div>
                      )}
                      {course.notes && (
                        <div className="text-xs text-gray-400 dark:text-gray-500 mt-1 italic">
                          {course.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {course.required ? (
                        <Badge variant="error">Обязательный</Badge>
                      ) : (
                        <Badge variant="neutral">Не обязательный</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {course.priority ? (
                        <Badge variant={getPriorityBadgeVariant(course.priority)}>
                          {course.priority === 'high' ? 'Высокий' : 
                           course.priority === 'medium' ? 'Средний' : 'Низкий'}
                        </Badge>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(course.deadline)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {course.assigned_count}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                        {course.completed_count}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                        {course.in_progress_count}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2 min-w-[60px]">
                          <div
                            className="bg-primary h-2 rounded-full transition-all"
                            style={{ width: `${course.completion_percent}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-600 dark:text-gray-400 min-w-[40px]">
                          {course.completion_percent}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Модальное окно редактирования организации */}
      <Modal
        isOpen={isOrgEditModalOpen}
        onClose={() => setIsOrgEditModalOpen(false)}
        title="Редактировать информацию об организации"
        size="lg"
      >
        <div className="space-y-4 pb-4">
          <Input
            label="Название организации"
            value={orgFormData.name}
            onChange={(e) => setOrgFormData({ ...orgFormData, name: e.target.value })}
            required
          />
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Описание
            </label>
            <textarea
              value={orgFormData.description}
              onChange={(e) => setOrgFormData({ ...orgFormData, description: e.target.value })}
              rows={4}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-white dark:bg-gray-800 text-gray-900 dark:text-white resize-none"
              placeholder="Описание организации..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Отрасль"
              value={orgFormData.industry}
              onChange={(e) => setOrgFormData({ ...orgFormData, industry: e.target.value })}
              placeholder="Например: Строительство, IT, Медицина..."
            />
            <Input
              label="Контактное лицо"
              value={orgFormData.contact_person}
              onChange={(e) => setOrgFormData({ ...orgFormData, contact_person: e.target.value })}
              placeholder="ФИО контактного лица"
            />
          </div>

          <Input
            label="Адрес"
            value={orgFormData.address}
            onChange={(e) => setOrgFormData({ ...orgFormData, address: e.target.value })}
            placeholder="Полный адрес организации"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Телефон"
              type="tel"
              value={orgFormData.phone}
              onChange={(e) => setOrgFormData({ ...orgFormData, phone: e.target.value })}
              placeholder="+7 (XXX) XXX-XX-XX"
            />
            <Input
              label="Email"
              type="email"
              value={orgFormData.email}
              onChange={(e) => setOrgFormData({ ...orgFormData, email: e.target.value })}
              placeholder="email@example.com"
            />
          </div>

          <Input
            label="Веб-сайт"
            type="url"
            value={orgFormData.website}
            onChange={(e) => setOrgFormData({ ...orgFormData, website: e.target.value })}
            placeholder="https://example.com"
          />
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => setIsOrgEditModalOpen(false)} disabled={saving}>
            Отмена
          </Button>
          <Button onClick={handleSaveOrganization} disabled={saving}>
            {saving ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </ModalFooter>
      </Modal>

    </div>
  )
}
