import { useState, useEffect, useCallback, useRef, KeyboardEvent, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { authService } from '@/lib/authService'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { useOrganization } from '@/contexts/OrganizationContext'
import {
  getProfiles,
  getAssignments,
  getCoursesList,
  getOrganizations,
  getCategoryRecommendations,
  getMarketplaceCategories,
  getRecommendationItems,
  getMarketplaceItemsList,
  getTestResults,
  getVideoProgress,
  getJournalEntries,
  getTrainingEvents,
  getTrainingEventAttendees,
  getBriefingEventsList,
  getIndustryRequiredCategories,
  getCheckUps,
  getTestsList,
} from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import { CoursesTab } from './dashboard/CoursesTab'
import DashboardChecklistSection from './components/DashboardChecklistSection'
import DashboardEmployeesSection from './components/DashboardEmployeesSection'
import DashboardOverviewSection from './components/DashboardOverviewSection'
import DashboardCalendarSection from './components/DashboardCalendarSection'
import DashboardJournalsSection from './components/DashboardJournalsSection'

type EmployeeRecord = {
  id: string
  full_name: string | null
  email: string | null
  hire_date: string | null
  created_at: string | null
}

type AssignmentRow = {
  id: string
  user_id: string
  course_id: string
  status: string | null
  progress: number | null
  updated_at: string | null
  created_at: string | null
  expires_at: string | null
  courses:
    | {
        title: string | null
      }
    | Array<{
        title: string | null
      }>
    | null
  profiles:
    | {
        full_name: string | null
      }
    | Array<{
        full_name: string | null
      }>
    | null
}

type CourseSummary = {
  id: string
  title: string
  assigned: number
  completed: number
  notCompleted: number
  completionPercent: number
}

type EmployeeSummary = {
  id: string
  name: string
  email: string | null
  hireDate: string | null
  assigned: number
  completed: number
  notCompleted: number
  completionPercent: number
}

type SummaryStats = {
  employeesTotal: number
  employeesActive: number
  coursesTotal: number
  assignmentsTotal: number
  completedAssignments: number
  inProgressAssignments: number
  notStartedAssignments: number
  averageProgress: number
  employeesNotCompleted: number // Количество сотрудников, не прошедших обучение
}

type ActivityItem = {
  id: string
  employeeName: string
  courseTitle: string
  progress: number
  status: string
  updatedAt: string | null
  expiresAt: string | null
}

type RiskItem = {
  id: string
  employeeName: string
  courseTitle: string
  progress: number
  status: string
  updatedAt: string | null
  expiresAt: string | null
  severity: number
}

type CategoryRecommendation = {
  id: string
  category_id: string
  message: string
  priority: number
  created_at: string
  valid_from: string | null
  valid_to: string | null
  category: {
    name: string
  } | null
  items?: Array<{
    id: string
    title: string
    price: number
    currency: string
  }>
}

function extractSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? value[0] ?? null : value
}


function formatTimeAgo(dateString: string | null, t: (key: string, options?: any) => string) {
  if (!dateString) return '—'
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return '—'

  const now = new Date()
  const diffMinutes = Math.floor((now.getTime() - date.getTime()) / 60000)
  if (diffMinutes < 1) return t('dashboard.orgAdmin.labels.justNow')
  if (diffMinutes < 60) return t('dashboard.orgAdmin.labels.minutesAgo', { count: diffMinutes })
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return t('dashboard.orgAdmin.labels.hoursAgo', { count: diffHours })
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 7) return t('dashboard.orgAdmin.labels.daysAgo', { count: diffDays })
  return date.toLocaleDateString('ru-RU')
}


function getInitials(name: string) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const second = parts[1]?.[0] ?? ''
  return (first + second).toUpperCase() || name.slice(0, 2).toUpperCase()
}

export default function OrgAdminDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { loading: authLoading } = useAuthInfo()
  const { currentOrganization, isLoading: orgLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [employees, setEmployees] = useState<EmployeeSummary[]>([])
  const [_courseSummaries, setCourseSummaries] = useState<CourseSummary[]>([])
  const [summary, setSummary] = useState<SummaryStats>({
    employeesTotal: 0,
    employeesActive: 0,
    coursesTotal: 0,
    assignmentsTotal: 0,
    completedAssignments: 0,
    inProgressAssignments: 0,
    notStartedAssignments: 0,
    averageProgress: 0,
    employeesNotCompleted: 0,
  })
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [, setRisks] = useState<RiskItem[]>([])
  const [_recommendations, setRecommendations] = useState<CategoryRecommendation[]>([])
  const [selectedTab, setSelectedTab] = useState<'overview' | 'employees' | 'reports' | 'schedule' | 'courses' | 'checkup'>('overview')

  // Состояния для вкладки Сотрудники
  const [employeesList, setEmployeesList] = useState<any[]>([])

  // Состояния для назначения курсов (в вкладке Сотрудники)
  const [myCoursesList, setMyCoursesList] = useState<any[]>([])


  // Состояния для вкладки Отчеты (объединенные результаты/журналы)
  const [reportsSubTab, setReportsSubTab] = useState<'results' | 'journals'>('results')
  const [testResults, setTestResults] = useState<any[]>([])
  const [videoProgress, setVideoProgress] = useState<any[]>([])
  const [employeeStats, setEmployeeStats] = useState<any[]>([])
  const [completedCoursesCount, setCompletedCoursesCount] = useState<number>(0)
  
  // Состояния для подвкладки Журналы (внутри Отчеты)
  const [journalEntries, setJournalEntries] = useState<any[]>([])
  const [journalStatusFilter, setJournalStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')
  const [updatingJournalId, setUpdatingJournalId] = useState<string | null>(null)


  // Состояния для вкладки Календарь
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [calendarEvents, setCalendarEvents] = useState<any[]>([])

  // Состояния для подтверждений
  const [deleteConfirm, setDeleteConfirm] = useState<{isOpen: boolean, employeeId: string | null, onConfirm: (() => void) | null}>({
    isOpen: false,
    employeeId: null,
    onConfirm: null
  })
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState<{isOpen: boolean, count: number, onConfirm: (() => void) | null}>({
    isOpen: false,
    count: 0,
    onConfirm: null
  })
  const [eventDeleteConfirm, setEventDeleteConfirm] = useState<{isOpen: boolean, eventId: string | null, onConfirm: (() => void) | null}>({
    isOpen: false,
    eventId: null,
    onConfirm: null
  })

  // Состояния для вкладки Курсы
  const [courses, setCourses] = useState<any[]>([])
  const [coursesLoading, setCoursesLoading] = useState(false)
  
  // Состояния для массового назначения курсов
  const [isBulkAssignModalOpen, setIsBulkAssignModalOpen] = useState(false)
  const [selectedCourseIds, setSelectedCourseIds] = useState<Set<string>>(new Set())
  const [selectedEmployeeIdsForBulk, setSelectedEmployeeIdsForBulk] = useState<Set<string>>(new Set())
  const [selectAllCourses, setSelectAllCourses] = useState(false)
  const [bulkAssigning, setBulkAssigning] = useState(false)

  // Состояния для вкладки CheckUp
  const [checkUpLoading, setCheckUpLoading] = useState(false)
  const [checkUpError, setCheckUpError] = useState<string | null>(null)
  const [checkUpData, setCheckUpData] = useState<any>(null)

  const tabsCardRef = useRef<HTMLDivElement | null>(null)

  const employeesCount = employees.length

  const loadDashboardData = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const user = await authService.getCurrentUser()

      if (!user) {
        setEmployees([])
        setCourseSummaries([])
        throw new Error(t('dashboard.orgAdmin.errors.notAuthorized'))
      }

      const orgId = organizationId
      if (!orgId) {
        setEmployees([])
        setCourseSummaries([])
        setSummary({
          employeesTotal: 0,
          employeesActive: 0,
          coursesTotal: 0,
          assignmentsTotal: 0,
          completedAssignments: 0,
          inProgressAssignments: 0,
          notStartedAssignments: 0,
          averageProgress: 0,
          employeesNotCompleted: 0,
        })
        setActivities([])
        setRisks([])
        setRecommendations([])
        setError(t('dashboard.orgAdmin.errors.organizationNotFound'))
        setLoading(false)
        return
      }

      // Тянем сотрудников по организации (backend сам ограничивает по role/org)
      let employeesData: any[] = []
      try {
        const profiles = await getProfiles({ organization_id: orgId })
        employeesData = profiles
          .filter((p) => p.role === 'employee' || p.role === 'org_admin')
          .sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? '', 'ru'))
      } catch (e) {
        console.error('Не удалось загрузить сотрудников:', e)
        throw new Error(t('dashboard.orgAdmin.errors.employeesLoadError'))
      }

      const employeeRecords = employeesData as EmployeeRecord[]
      const employeeBase = employeeRecords.map<EmployeeSummary>((employee) => ({
        id: employee.id,
        name: employee.full_name?.trim() || t('dashboard.orgAdmin.labels.noName'),
        email: employee.email,
        hireDate: employee.hire_date || employee.created_at,
        assigned: 0,
        completed: 0,
        notCompleted: 0,
        completionPercent: 0,
      }))
      const employeeMap = new Map(employeeBase.map((employee) => [employee.id, employee]))

      const employeeIds = employeeBase.map((employee) => employee.id)

      const courseStats = new Map<string, CourseSummary>()
      const employeeStats = new Map<string, { assigned: number; completed: number }>()
      const activityList: ActivityItem[] = []
      const riskList: RiskItem[] = []

      let completedAssignments = 0
      let inProgressAssignments = 0
      let notStartedAssignments = 0
      let totalProgress = 0
      const activeEmployees = new Set<string>()
      
      // Собираем все уникальные курсы из назначений сотрудников организации
      const allOrganizationCourses = new Set<string>()

      if (employeeIds.length > 0) {
        // backend не принимает user_id IN (...) — тянем все назначения и фильтруем клиентом.
        // Backend для org_admin сам ограничивает выборку по своей организации.
        let assignmentsRaw: any[] = []
        let assignmentsLoadError: Error | null = null
        try {
          const [assignmentsList, coursesList] = await Promise.all([
            getAssignments(),
            getCoursesList(),
          ])
          const courseTitleMap = new Map(coursesList.map((c) => [c.id, c.title ?? '']))
          const profileNameMap = new Map(
            employeeRecords.map((e) => [e.id, e.full_name ?? '']),
          )
          assignmentsRaw = assignmentsList
            .filter((a) => employeeIds.includes(a.user_id))
            .map((a) => ({
              id: a.id,
              user_id: a.user_id,
              course_id: a.course_id,
              status: a.status,
              progress: a.progress,
              updated_at: a.updated_at,
              created_at: a.created_at,
              expires_at: a.expires_at,
              courses: { title: courseTitleMap.get(a.course_id) ?? null },
              profiles: { full_name: profileNameMap.get(a.user_id) ?? null },
            }))
        } catch (err) {
          assignmentsLoadError = err instanceof Error ? err : new Error(String(err))
        }

        if (assignmentsLoadError) {
          console.error('Ошибка загрузки назначений курсов:', assignmentsLoadError)
          setError(assignmentsLoadError.message || t('dashboard.orgAdmin.errors.assignmentsLoadError'))
        } else {
          const assignments = assignmentsRaw as AssignmentRow[]
          const now = new Date()
          const fourteenDaysAgo = new Date(now)
          fourteenDaysAgo.setDate(now.getDate() - 14)

          assignments.forEach((assignment) => {
            const course = extractSingle(assignment.courses)
            const courseTitle = course?.title?.trim() || t('dashboard.orgAdmin.labels.noTitle')
            const employeeInfo = employeeMap.get(assignment.user_id)
            const fallbackProfile = extractSingle(assignment.profiles)
            const employeeName = employeeInfo?.name ?? fallbackProfile?.full_name ?? t('dashboard.orgAdmin.labels.noName')

            const rawProgress = assignment.progress ?? 0
            const progressSafe = Math.min(100, Math.max(0, Math.round(rawProgress)))
            const status = assignment.status?.toLowerCase() ?? ''
            const isCompleted =
              progressSafe >= 100 ||
              status === 'completed' ||
              status === 'complete' ||
              status === 'done'
            const isInProgress = !isCompleted && progressSafe > 0

            totalProgress += progressSafe
            if (isCompleted) {
              completedAssignments += 1
            } else {
              if (isInProgress) {
                inProgressAssignments += 1
              } else {
                notStartedAssignments += 1
              }
            }

            const updatedAt = assignment.updated_at || assignment.created_at
            if (updatedAt) {
              const updatedDate = new Date(updatedAt)
              if (!Number.isNaN(updatedDate.getTime()) && updatedDate >= fourteenDaysAgo) {
                activeEmployees.add(assignment.user_id)
              }
            }

            const courseBucket = courseStats.get(assignment.course_id) ?? {
              id: assignment.course_id,
              title: courseTitle,
              assigned: 0,
              completed: 0,
              notCompleted: 0,
              completionPercent: 0,
            }
            courseBucket.assigned += 1
            if (isCompleted) {
              courseBucket.completed += 1
            }
            courseStats.set(assignment.course_id, courseBucket)
            
            // Добавляем курс в список курсов организации
            allOrganizationCourses.add(assignment.course_id)

            const employeeBucket = employeeStats.get(assignment.user_id) ?? { assigned: 0, completed: 0 }
            employeeBucket.assigned += 1
            if (isCompleted) {
              employeeBucket.completed += 1
            }
            employeeStats.set(assignment.user_id, employeeBucket)

            activityList.push({
              id: assignment.id,
              employeeName,
              courseTitle,
              progress: progressSafe,
              status: status || (isCompleted ? 'completed' : isInProgress ? 'in_progress' : 'assigned'),
              updatedAt: assignment.updated_at || assignment.created_at,
              expiresAt: assignment.expires_at,
            })

            const nowDate = new Date()
            const expiresDate = assignment.expires_at ? new Date(assignment.expires_at) : null
            const isExpired = Boolean(expiresDate && expiresDate < nowDate)
            const isStagnant = (() => {
              if (isCompleted) return false
              if (!updatedAt) return false
              const updatedDate = new Date(updatedAt)
              if (Number.isNaN(updatedDate.getTime())) return false
              const diffDays = (nowDate.getTime() - updatedDate.getTime()) / 86400000
              return diffDays > 14 && progressSafe < 75
            })()

            if (!isCompleted && (isExpired || isStagnant)) {
              riskList.push({
                id: assignment.id,
                employeeName,
                courseTitle,
                progress: progressSafe,
                status: status || 'assigned',
                updatedAt: assignment.updated_at || assignment.created_at,
                expiresAt: assignment.expires_at,
                severity: isExpired ? 3 : 1,
              })
            }
          })
        }
      }

      const preparedCourses: CourseSummary[] = Array.from(courseStats.values()).map((course) => {
        const notCompleted = Math.max(course.assigned - course.completed, 0)
        const completionPercent =
          course.assigned > 0 ? Math.round((course.completed / course.assigned) * 100) : 0

        return {
          ...course,
          notCompleted,
          completionPercent,
        }
      })

      preparedCourses.sort((a, b) => {
        if (b.assigned !== a.assigned) return b.assigned - a.assigned
        if (b.completionPercent !== a.completionPercent) return b.completionPercent - a.completionPercent
        return a.title.localeCompare(b.title, 'ru')
      })

      const preparedEmployees: EmployeeSummary[] = employeeBase
        .map((employee) => {
          const stats = employeeStats.get(employee.id) ?? { assigned: 0, completed: 0 }
          const notCompleted = Math.max(stats.assigned - stats.completed, 0)
          const completionPercent =
            stats.assigned > 0 ? Math.round((stats.completed / stats.assigned) * 100) : 0

          return {
            ...employee,
            assigned: stats.assigned,
            completed: stats.completed,
            notCompleted,
            completionPercent,
          }
        })
        .sort((a, b) => {
          if (b.assigned !== a.assigned) return b.assigned - a.assigned
          if (b.completionPercent !== a.completionPercent) return b.completionPercent - a.completionPercent
          return a.name.localeCompare(b.name, 'ru')
        })

      const totalAssignments = completedAssignments + inProgressAssignments + notStartedAssignments
      const averageProgress = totalAssignments > 0 ? Math.round(totalProgress / totalAssignments) : 0
      
      // Подсчитываем сотрудников, не прошедших обучение
      // Это сотрудники, у которых есть назначения, но не все завершены
      // Сотрудник прошел обучение, только если ВСЕ его назначения завершены (completed = assigned) 
      const employeesNotCompleted = employeeBase.filter((employee) => {
        const stats = employeeStats.get(employee.id) ?? { assigned: 0, completed: 0 }
        // Сотрудник не прошел обучение, если у него есть назначения, но не все завершены
        return stats.assigned > 0 && stats.completed < stats.assigned
      }).length

      // TODO(backend): GET /functions/v1/organization-courses — отсутствует.
      // Пока считаем уникальные курсы по назначениям организации.
      const totalCoursesCount = allOrganizationCourses.size > 0
        ? allOrganizationCourses.size
        : preparedCourses.length

      setCourseSummaries(preparedCourses)
      setEmployees(preparedEmployees)
      setSummary({
        employeesTotal: employeeBase.length,
        employeesActive: activeEmployees.size,
        coursesTotal: totalCoursesCount, // Используем реальное количество курсов
        assignmentsTotal: totalAssignments,
        completedAssignments,
        inProgressAssignments,
        notStartedAssignments,
        averageProgress,
        employeesNotCompleted,
      })
      setActivities(
        activityList.sort((a, b) => {
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
          const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
          return bTime - aTime
        }),
      )
      setRisks(
        riskList.sort((a, b) => {
          if (b.severity !== a.severity) return b.severity - a.severity
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
          const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
          return bTime - aTime
        }),
      )

      // Загружаем активные рекомендации (фильтрация по valid_from/valid_to делается на бэкенде/клиенте)
      try {
        const [recsRaw, categoriesRaw, recItemsRaw, marketplaceItemsRaw] = await Promise.all([
          getCategoryRecommendations({ status: 'active' }),
          getMarketplaceCategories(),
          getRecommendationItems(),
          getMarketplaceItemsList(),
        ])
        const categoryMap = new Map(categoriesRaw.map((c) => [c.id, c]))
        const itemMap = new Map(marketplaceItemsRaw.map((m) => [m.id, m]))
        const itemsByRec = new Map<string, any[]>()
        recItemsRaw.forEach((ri) => {
          const item = itemMap.get(ri.item_id)
          if (!item) return
          const list = itemsByRec.get(ri.recommendation_id) ?? []
          list.push({
            id: item.id,
            title: item.title ?? '',
            price: item.price ?? 0,
            currency: item.currency ?? 'KZT',
          })
          itemsByRec.set(ri.recommendation_id, list)
        })
        const processedRecommendations = recsRaw
          .slice()
          .sort((a, b) => {
            const priorityDiff = (b.priority ?? 0) - (a.priority ?? 0)
            if (priorityDiff !== 0) return priorityDiff
            const aTime = a.created_at ? new Date(a.created_at).getTime() : 0
            const bTime = b.created_at ? new Date(b.created_at).getTime() : 0
            return bTime - aTime
          })
          .map<CategoryRecommendation>((rec) => ({
            id: rec.id,
            category_id: rec.category_id,
            message: rec.message ?? '',
            priority: rec.priority ?? 0,
            created_at: rec.created_at ?? '',
            valid_from: rec.valid_from ?? null,
            valid_to: rec.valid_to ?? null,
            category: { name: categoryMap.get(rec.category_id)?.name ?? '' },
            items: itemsByRec.get(rec.id) ?? [],
          }))
        setRecommendations(processedRecommendations)
      } catch (recErr) {
        console.warn('Ошибка загрузки рекомендаций:', recErr)
      }
    } catch (err) {
      console.error('Ошибка загрузки панели организации:', err)
      setEmployees([])
      setCourseSummaries([])
      setSummary({
        employeesTotal: 0,
        employeesActive: 0,
        coursesTotal: 0,
        assignmentsTotal: 0,
        completedAssignments: 0,
        inProgressAssignments: 0,
        notStartedAssignments: 0,
        averageProgress: 0,
        employeesNotCompleted: 0,
      })
      setActivities([])
      setRisks([])
      setRecommendations([])
      setError(err instanceof Error ? err.message : t('dashboard.orgAdmin.errors.loadError'))
    } finally {
      setLoading(false)
    }
  }, [organizationId, t])

  useEffect(() => {
    if (!authLoading && !orgLoading) {
      loadDashboardData()
      if (!organizationId) return
      if (selectedTab === 'employees') {
        loadEmployeesData()
        loadMyCoursesForAssignment()
      } else if (selectedTab === 'reports') {
        // Журналы: данные грузит DashboardJournalsSection (OrgJournalsTab)
      } else if (selectedTab === 'schedule') {
        loadScheduleData()
      } else if (selectedTab === 'courses') {
        loadCoursesData()
        loadEmployeesData()
      } else if (selectedTab === 'checkup') {
        loadCheckUpData()
      }
    }
  }, [authLoading, orgLoading, selectedTab, organizationId, loadDashboardData, currentMonth])

  // Открыть вкладку «Журналы» при переходе «Назад» со страницы журнала (state.openJournalsTab)
  useEffect(() => {
    const state = location.state as { openJournalsTab?: boolean } | null
    if (state?.openJournalsTab) {
      setSelectedTab('reports')
      setReportsSubTab('journals')
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [location.state, location.pathname, navigate])

  // Загружаем журналы при переключении на подвкладку журналов
  useEffect(() => {
    if (selectedTab === 'reports' && reportsSubTab === 'journals' && organizationId) {
      loadJournalsData()
    }
  }, [reportsSubTab, selectedTab, organizationId])

  // Функции загрузки данных для разных вкладок
  async function loadEmployeesData() {
    if (!organizationId) return
    try {
      const profiles = await getProfiles({ organization_id: organizationId })
      const filtered = profiles
        .filter((p) => p.role === 'employee' || p.role === 'org_admin')
        .sort((a, b) => {
          const ta = a.created_at ? new Date(a.created_at).getTime() : 0
          const tb = b.created_at ? new Date(b.created_at).getTime() : 0
          return tb - ta
        })
      setEmployeesList(filtered as any[])
    } catch (err) {
      console.error('Error loading employees:', err)
    }
  }

  async function loadMyCoursesForAssignment() {
    if (!organizationId) return
    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      // Загружаем курсы, назначенные org_admin (только активные, не истекшие)
      const [myAssignments, allCourses] = await Promise.all([
        getAssignments({ user_id: user.id }),
        getCoursesList({ status: 'published' }),
      ])
      const courseMap = new Map(allCourses.map((c) => [c.id, c]))
      const now = new Date()
      const courses = myAssignments
        .filter((a) => {
          if (a.expires_at) {
            const expiresDate = new Date(a.expires_at)
            if (expiresDate <= now) return false
          }
          return true
        })
        .map((a) => courseMap.get(a.course_id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c) && c!.status === 'published')
      setMyCoursesList(courses)
    } catch (err) {
      console.error('Error loading courses for assignment:', err)
    }
  }

  async function loadReportsData() {
    try {
      setLoading(true)
      const user = await authService.getCurrentUser()
      if (!user) {
        setLoading(false)
        return
      }

      const orgId = organizationId
      if (!orgId) {
        setLoading(false)
        return
      }

      // Загружаем сотрудников организации
      const profiles = await getProfiles({ organization_id: orgId })
      const employeesData = profiles.filter((p) => p.role === 'employee')

      const employeeIds = employeesData.map((e) => e.id)
      if (employeeIds.length === 0) {
        setTestResults([])
        setVideoProgress([])
        setEmployeeStats([])
        setCompletedCoursesCount(0)
        setLoading(false)
        return
      }

      // Загружаем результаты тестов
      if (reportsSubTab === 'results') {
        // backend не принимает user_id IN (...) — тянем всё, фильтруем клиентом.
        const [testResultsData, allCourses, allTests] = await Promise.all([
          getTestResults(),
          getCoursesList(),
          getTestsList(),
        ])
        const courseMap = new Map(allCourses.map((c) => [c.id, c]))
        const testMap = new Map(allTests.map((tst) => [tst.id, tst]))

        const resultsList = testResultsData
          .filter((r) => employeeIds.includes(r.user_id))
          .sort((a, b) => {
            const ta = a.completed_at ? new Date(a.completed_at).getTime() : 0
            const tb = b.completed_at ? new Date(b.completed_at).getTime() : 0
            return tb - ta
          })
          .map((r) => ({
            ...r,
            course: courseMap.get(r.course_id) ?? null,
            test: testMap.get(r.test_id) ?? null,
            employee: employeesData.find((e) => e.id === r.user_id) ?? null,
          }))
          .filter((r: any) => r.course && r.test && r.employee)
        setTestResults(resultsList)

        // Загружаем прогресс видео
        const videoProgressData = await getVideoProgress()
        // course_videos read-эндпоинта для оборота нет в backendReads — оставляем минимальную нормализацию.
        // TODO(backend): нужен GET /functions/v1/course-videos с фильтром по списку id.
        const progressList = videoProgressData
          .filter((p) => employeeIds.includes(p.user_id))
          .sort((a, b) => {
            const ta = a.last_watched_at ? new Date(a.last_watched_at).getTime() : 0
            const tb = b.last_watched_at ? new Date(b.last_watched_at).getTime() : 0
            return tb - ta
          })
          .map((p) => ({
            ...p,
            course: courseMap.get(p.course_id) ?? null,
            video: { id: p.video_id, title: '', duration_seconds: 0 },
            employee: employeesData.find((e) => e.id === p.user_id) ?? null,
          }))
          .filter((p: any) => p.course && p.employee)
        setVideoProgress(progressList)

        // Загружаем завершенные курсы
        const assignmentsData = (await getAssignments()).filter((a) =>
          employeeIds.includes(a.user_id),
        )

        // Подсчитываем уникальные завершенные курсы
        // Курс считается завершенным, если есть хотя бы одно назначение с progress >= 100 или status = 'completed'
        const completedCoursesSet = new Set<string>()
        assignmentsData.forEach((assignment) => {
          const progress = assignment.progress ?? 0
          const status = assignment.status?.toLowerCase() ?? ''
          const isCompleted = progress >= 100 || status === 'completed' || status === 'complete' || status === 'done'
          if (isCompleted && assignment.course_id) {
            completedCoursesSet.add(assignment.course_id)
          }
        })
        setCompletedCoursesCount(completedCoursesSet.size)
      }

      // Загружаем журналы, если открыта подвкладка журналов
      if (reportsSubTab === 'journals') {
        await loadJournalsData()
      }
    } catch (err) {
      console.error('Error loading reports:', err)
      setError(err instanceof Error ? err.message : 'Ошибка загрузки отчетов')
    } finally {
      setLoading(false)
    }
  }


  async function loadJournalsData() {
    if (!organizationId) return
    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const profiles = await getProfiles({ organization_id: organizationId })
      const employeesData = profiles.filter((p) => p.role === 'employee')

      const employeeIds = employeesData.map((e) => e.id)
      if (employeeIds.length === 0) {
        setJournalEntries([])
        return
      }

      // backend не принимает user_id IN (...) — тянем все журнальные записи и фильтруем клиентом.
      const [entriesAll, allCourses] = await Promise.all([
        getJournalEntries(
          journalStatusFilter !== 'all' ? { status: journalStatusFilter } : undefined,
        ),
        getCoursesList(),
      ])
      const courseTitleMap = new Map(allCourses.map((c) => [c.id, c.title ?? '']))
      const entries = entriesAll
        .filter((e) => employeeIds.includes(e.user_id))
        .filter((e) =>
          journalStatusFilter === 'all' ? true : e.approval_status === journalStatusFilter,
        )
        .sort((a, b) => {
          const ta = a.marked_at ? new Date(a.marked_at).getTime() : 0
          const tb = b.marked_at ? new Date(b.marked_at).getTime() : 0
          return tb - ta
        })

      const entriesList = entries.map((entry) => {
        const employee = employeesData.find((e) => e.id === entry.user_id)
        return {
          ...entry,
          course_title: courseTitleMap.get(entry.course_id) || 'Неизвестный курс',
          employee: employee || { id: entry.user_id, full_name: null, email: null },
        }
      })
      setJournalEntries(entriesList)
    } catch (err) {
      console.error('Error loading journals:', err)
    }
  }

  async function handleJournalApproval(entry: any, status: 'approved' | 'rejected') {
    if (!entry.id || !entry.assignment_id) {
      notify.error('Ошибка: отсутствуют необходимые данные')
      return
    }

    setUpdatingJournalId(entry.id)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        notify.error('Ошибка: пользователь не авторизован')
        return
      }

      if (status === 'approved') {
        await apiClient.patch(`/functions/v1/journal-entries/${entry.id}`, {
          approval_status: 'approved',
          approved_at: new Date().toISOString(),
          approval_decision_by: user.id,
        })
        notify.success('Запись одобрена')
      } else {
        await apiClient.delete(`/functions/v1/journal-entries/${entry.id}`)
        notify.success('Запись отклонена')
      }
    } catch (err) {
      handleApiError(err, 'Ошибка при обновлении статуса')
    } finally {
      setUpdatingJournalId(null)
      // Перезагружаем данные после попытки
      await loadJournalsData()
    }
  }


  async function loadScheduleData() {
    if (!organizationId) return
    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const [eventsRaw, attendeesRaw, allCourses, allProfiles] = await Promise.all([
        getTrainingEvents({ organization_id: organizationId }),
        getTrainingEventAttendees(),
        getCoursesList(),
        getProfiles({ organization_id: organizationId }),
      ])
      const courseMap = new Map(allCourses.map((c) => [c.id, c]))
      const profileMap = new Map(allProfiles.map((p) => [p.id, p]))
      const attendeesByEvent = new Map<string, any[]>()
      attendeesRaw.forEach((att) => {
        const list = attendeesByEvent.get(att.event_id) ?? []
        const prof = profileMap.get(att.user_id)
        list.push({
          user_id: att.user_id,
          profiles: prof
            ? { id: prof.id, full_name: prof.full_name, email: prof.email }
            : { id: att.user_id, full_name: null, email: null },
        })
        attendeesByEvent.set(att.event_id, list)
      })
      const events = eventsRaw
        .slice()
        .sort((a, b) => {
          const ta = a.start_at ? new Date(a.start_at).getTime() : 0
          const tb = b.start_at ? new Date(b.start_at).getTime() : 0
          return ta - tb
        })

      // Нормализуем данные как в CompanyInfo.tsx
      const normalized = events.map((event: any) => {
        const courseInfo = event.course_id ? courseMap.get(event.course_id) : null
        return {
          id: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          start_at: event.start_at,
          end_at: event.end_at,
          repeat_annually: Boolean(event.repeat_annually),
          event_type: event.event_type || null,
          status: event.status || null,
          course_id: event.course_id || null,
          course: courseInfo ? { id: courseInfo.id, title: courseInfo.title } : null,
          attendees: attendeesByEvent.get(event.id) ?? [],
        }
      })

      // События инструктажей — backend сам ограничивает по organization_id для caller'а org_admin'а.
      const briefingEvs = await getBriefingEventsList({ organization_id: organizationId })
      const briefingList = briefingEvs
        .slice()
        .sort((a, b) => {
          const ta = a.scheduled_at ? new Date(a.scheduled_at).getTime() : 0
          const tb = b.scheduled_at ? new Date(b.scheduled_at).getTime() : 0
          return ta - tb
        })
      // Журналы ПБ и АТЗ: учитываем записи intro/primary для gating (как на странице сотрудника)
      const orgId = organizationId
      // TODO(backend): GET /functions/v1/briefing-journal-entries — не реализовано, возвращаем пустые массивы
      const fireBriefings: any[] = []
      const atzBriefings: any[] = []
      void orgId
      const fireJournalIntro = new Set(
        (fireBriefings || []).filter((r: any) => r.briefing_type === 'intro').map((r: any) => r.employee_id).filter(Boolean)
      )
      const fireJournalPrimary = new Set(
        (fireBriefings || []).filter((r: any) => r.briefing_type === 'primary').map((r: any) => r.employee_id).filter(Boolean)
      )
      const atzJournalIntro = new Set(
        (atzBriefings || []).filter((r: any) => r.briefing_type === 'intro').map((r: any) => r.employee_id).filter(Boolean)
      )
      const atzJournalPrimary = new Set(
        (atzBriefings || []).filter((r: any) => r.briefing_type === 'primary').map((r: any) => r.employee_id).filter(Boolean)
      )
      const fireIntroDone = new Set([
        ...briefingList.filter((b: any) => b.briefing_type === 'fire_intro' && (b.status === 'closed' || b.status === 'signed')).map((b: any) => b.employee_id).filter(Boolean),
        ...fireJournalIntro,
      ])
      const firePrimaryDone = new Set([
        ...briefingList.filter((b: any) => b.briefing_type === 'fire_primary' && (b.status === 'closed' || b.status === 'signed')).map((b: any) => b.employee_id).filter(Boolean),
        ...fireJournalPrimary,
      ])
      const atzIntroDone = new Set([
        ...briefingList.filter((b: any) => b.briefing_type === 'atz_intro' && (b.status === 'closed' || b.status === 'signed')).map((b: any) => b.employee_id).filter(Boolean),
        ...atzJournalIntro,
      ])
      const atzPrimaryDone = new Set([
        ...briefingList.filter((b: any) => b.briefing_type === 'atz_primary' && (b.status === 'closed' || b.status === 'signed')).map((b: any) => b.employee_id).filter(Boolean),
        ...atzJournalPrimary,
      ])
      const briefingListFiltered = briefingList.filter((b: any) => {
        if (b.briefing_type === 'fire_primary' && !fireIntroDone.has(b.employee_id)) return false
        if (b.briefing_type === 'fire_repeat' && !firePrimaryDone.has(b.employee_id)) return false
        if (b.briefing_type === 'atz_primary' && !atzIntroDone.has(b.employee_id)) return false
        if (b.briefing_type === 'atz_repeat' && !atzPrimaryDone.has(b.employee_id)) return false
        return true
      })
      const briefingTypeTitles: Record<string, string> = {
        intro: 'Вводный',
        primary: 'Первичный',
        repeat: 'Повторный',
        fire_intro: 'Вводный инструктаж по пожарной безопасности',
        fire_primary: 'Первичный инструктаж по пожарной безопасности',
        fire_repeat: 'Повторный инструктаж по пожарной безопасности',
        fire_unplanned: 'Внеплановый инструктаж по пожарной безопасности',
        fire_targeted: 'Целевой инструктаж по пожарной безопасности',
        labor_unplanned: 'ОТ: Внеплановый инструктаж',
        labor_targeted: 'ОТ: Целевой инструктаж',
        atz_intro: 'Вводный инструктаж по антитеррористической защищённости',
        atz_primary: 'Первичный инструктаж по антитеррористической защищённости',
        atz_repeat: 'Повторный инструктаж по антитеррористической защищённости',
        atz_instruction: 'Инструктаж по антитеррористической защищённости',
      }
      const employeeIds: string[] = briefingListFiltered
        .map((b: any) => b.employee_id)
        .filter((id: string | null) => id != null)
      const uniqueEmployeeIds = [...new Set(employeeIds)]
      const nameMap = new Map<string, string>()
      if (uniqueEmployeeIds.length > 0) {
        // backend не принимает id IN (...) — переиспользуем уже загруженные allProfiles.
        allProfiles
          .filter((p) => uniqueEmployeeIds.includes(p.id))
          .forEach((p) => nameMap.set(p.id, p.full_name || '—'))
      }
      const briefingNormalized = briefingListFiltered.map((b: any) => {
        const start = new Date(b.scheduled_at)
        const end = new Date(start.getTime() + 60 * 60 * 1000)
        const isDeleted = !b.employee_id || b.employee_deleted_snapshot === true
        const empName =
          (nameMap.get(b.employee_id) ?? b.employee_name_snapshot ?? 'Сотрудник') +
          (isDeleted ? ' (Удалён)' : '')
        const typeLabel = briefingTypeTitles[b.briefing_type] ?? 'Инструктаж'
        const isFire = ['fire_intro', 'fire_primary', 'fire_repeat', 'fire_unplanned', 'fire_targeted'].includes(b.briefing_type)
        const isAtz = b.briefing_type === 'atz_intro' || b.briefing_type === 'atz_primary' || b.briefing_type === 'atz_repeat' || b.briefing_type === 'atz_instruction'
        const isLaborExtra = b.briefing_type === 'labor_unplanned' || b.briefing_type === 'labor_targeted'
        const eventTypeKey =
          b.briefing_type === 'intro' ? 'briefing_intro'
          : b.briefing_type === 'primary' ? 'briefing_primary'
          : b.briefing_type === 'repeat' ? 'briefing_repeat'
          : b.briefing_type === 'fire_intro' ? 'fire_briefing_intro'
          : b.briefing_type === 'fire_primary' ? 'fire_briefing_primary'
          : b.briefing_type === 'fire_repeat' ? 'fire_briefing_repeat'
          : b.briefing_type === 'fire_unplanned' ? 'fire_briefing_unplanned'
          : b.briefing_type === 'fire_targeted' ? 'fire_briefing_targeted'
          : b.briefing_type === 'labor_unplanned' ? 'labor_unplanned'
          : b.briefing_type === 'labor_targeted' ? 'labor_targeted'
          : b.briefing_type === 'atz_intro' ? 'atz_briefing_intro'
          : b.briefing_type === 'atz_primary' ? 'atz_briefing_primary'
          : b.briefing_type === 'atz_repeat' ? 'atz_briefing_repeat'
          : b.briefing_type === 'atz_instruction' ? 'atz_briefing_instruction'
          : 'briefing_intro'
        return {
          id: b.id,
          title: (isFire || isAtz || isLaborExtra) ? `${typeLabel} (${empName})` : `${typeLabel} инструктаж (${empName})`,
          description: b.description ?? null,
          location: b.location ?? null,
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          repeat_annually: false,
          event_type: eventTypeKey,
          briefing_type: b.briefing_type,
          status: b.status || null,
          course_id: null,
          course: null,
          employee_id: b.employee_id,
          employee_deleted_snapshot: isDeleted,
          employee_name_snapshot: b.employee_name_snapshot,
          instructor_name_snapshot: b.instructor_name_snapshot,
          attendees: [{ user_id: b.employee_id, profiles: { full_name: empName, email: null } }],
        }
      })

      setCalendarEvents([...normalized, ...briefingNormalized] as any[])
    } catch (err) {
      console.error('Error loading schedule:', err)
    }
  }

  async function loadCheckUpData() {
    if (!organizationId) return
    setCheckUpLoading(true)
    setCheckUpError(null)
    try {
      const orgId = organizationId

      const orgList = await getOrganizations()
      const organization = orgList.find((o) => o.id === orgId) ?? null

      const profiles = await getProfiles({ organization_id: orgId })
      const employeesData = profiles.filter(
        (p) => p.role === 'employee' || p.role === 'org_admin',
      )
      const employeeIds = employeesData.map((e) => e.id)

      const [allCoursesRaw, allResponsibleProfiles] = await Promise.all([
        getCoursesList({ status: 'published' }),
        getProfiles(),
      ])
      const responsibleMap = new Map(allResponsibleProfiles.map((p) => [p.id, p]))
      const publishedCourses = allCoursesRaw
        .slice()
        .sort((a, b) => (a.title ?? '').localeCompare(b.title ?? '', 'ru'))
        .map((course) => {
          const resp = course.responsible_person_id
            ? responsibleMap.get(course.responsible_person_id)
            : null
          return {
            ...course,
            responsible_person: resp
              ? {
                  id: resp.id,
                  full_name: resp.full_name,
                  email: resp.email,
                  responsibility_area: resp.responsibility_area,
                }
              : null,
          }
        })

      const allAssignments = (await getAssignments()).filter((a) =>
        employeeIds.includes(a.user_id),
      )

      const courseMap = new Map()
      publishedCourses.forEach((course: any) => {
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

      allAssignments.forEach((assignment) => {
        const courseId = assignment.course_id
        if (!courseMap.has(courseId)) return

        const courseCheckUp = courseMap.get(courseId)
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

      courseMap.forEach((courseCheckUp: any) => {
        if (courseCheckUp.assigned_count > 0) {
          courseCheckUp.completion_percent = Math.round(
            (courseCheckUp.completed_count / courseCheckUp.assigned_count) * 100
          )
        }
      })

      const orgIndustry = organization?.industry || null
      let requiredCategories: string[] = []
      
      // Список обязательных категорий по умолчанию
      const defaultRequiredCategories = [
        'Пожарная безопасность',
        'Охрана труда',
        'Антитеррор',
        'Антитеррористическая защищенность',
        'СЭЗ',
        'СК',
        'Согласительная комиссия',
        'Буллинг',
        'Инклюзивность',
        'Оснащение для инвалидов ',
        'Кибербезопасность',
        'Парамедика',
        'Гражданская оборона',
        'Антикор',
        'Антикоррупционная система',
        'Промышленная безопасность',
        'Электробезопасность',
        'Электро безопасность',
      ]
      
      // Добавляем категории по умолчанию
      requiredCategories = [...defaultRequiredCategories]
      
      // backend не принимает industry-фильтр у этого ресурса — тянем всё, фильтруем на клиенте.
      const allRequired = await getIndustryRequiredCategories()
      const universalRequired = allRequired.filter((r) => !r.industry)
      universalRequired.forEach((r) => {
        const category = r.required_category?.trim()
        if (category && !requiredCategories.includes(category)) {
          requiredCategories.push(category)
        }
      })

      if (orgIndustry) {
        const specificRequired = allRequired.filter((r) => r.industry === orgIndustry)
        specificRequired.forEach((r) => {
          const category = r.required_category?.trim()
          if (category && !requiredCategories.includes(category)) {
            requiredCategories.push(category)
          }
        })
      }

      // Нормализуем все категории (убираем пробелы, приводим к единому формату)
      const normalizedRequiredCategories = requiredCategories.map(cat => cat.trim().toLowerCase())
      
      // Помечаем курсы как обязательные, если их категория совпадает
      courseMap.forEach((courseCheckUp: any) => {
        if (courseCheckUp.course.category) {
          const courseCategory = courseCheckUp.course.category.trim().toLowerCase()
          // Проверяем точное совпадение
          if (normalizedRequiredCategories.includes(courseCategory)) {
            courseCheckUp.required = true
          } else {
            // Также проверяем частичное совпадение (на случай разных вариантов написания)
            const categoryMatches = normalizedRequiredCategories.some(reqCat => {
              return courseCategory.includes(reqCat) || reqCat.includes(courseCategory)
            })
            if (categoryMatches) {
              courseCheckUp.required = true
            }
          }
        }
      })

      const checkUpsData = await getCheckUps({ organization_id: orgId })

      checkUpsData.forEach((checkUp) => {
        if (courseMap.has(checkUp.course_id)) {
          const courseCheckUp = courseMap.get(checkUp.course_id)
          if (checkUp.required === true) {
            courseCheckUp.required = true
          } else if (checkUp.required === false && !courseCheckUp.required) {
            courseCheckUp.required = false
          }
          courseCheckUp.notes = checkUp.notes
          if (checkUp.priority) {
            courseCheckUp.priority = checkUp.priority
          }
          courseCheckUp.deadline = checkUp.deadline
        }
      })

      const coursesList = Array.from(courseMap.values())

      const totalEmployees = employeeIds.length
      const totalCourses = coursesList.length
      const assignedCourses = coursesList.filter((c: any) => c.assigned_count > 0).length
      const requiredCourses = coursesList.filter((c: any) => c.required).length
      const completedCourses = coursesList.filter((c: any) => c.completed_count > 0 && c.not_started_count === 0 && c.in_progress_count === 0).length
      const inProgressCourses = coursesList.filter((c: any) => c.in_progress_count > 0).length
      const notStartedCourses = coursesList.filter((c: any) => c.not_started_count > 0 && c.in_progress_count === 0 && c.completed_count === 0).length
      
      const totalAssignments = coursesList.reduce((sum: number, c: any) => sum + c.assigned_count, 0)
      const totalCompleted = coursesList.reduce((sum: number, c: any) => sum + c.completed_count, 0)
      const overallCompletion = totalAssignments > 0 
        ? Math.round((totalCompleted / totalAssignments) * 100) 
        : 0

      const requiredCategoriesCompleted = new Set<string>()
      const requiredCategoriesTotal = new Set(requiredCategories)
      
      coursesList.forEach((courseCheckUp: any) => {
        if (courseCheckUp.course.category && requiredCategories.includes(courseCheckUp.course.category)) {
          if (courseCheckUp.completed_count > 0 && courseCheckUp.not_started_count === 0 && courseCheckUp.in_progress_count === 0) {
            requiredCategoriesCompleted.add(courseCheckUp.course.category)
          }
        }
      })
      
      const categoriesCompletionPercent = requiredCategoriesTotal.size > 0
        ? (requiredCategoriesCompleted.size / requiredCategoriesTotal.size) * 100
        : 100
      
      const readinessScore = requiredCategoriesTotal.size > 0
        ? Math.round((categoriesCompletionPercent * 0.7) + (overallCompletion * 0.3))
        : overallCompletion

      const isReadyForInspection = readinessScore >= 100 && requiredCategoriesCompleted.size === requiredCategoriesTotal.size

      setCheckUpData({
        organization,
        courses: coursesList,
        organizationInfo: {
          organization_name: organization?.name || null,
          total_employees: totalEmployees,
          total_courses: totalCourses,
          available_courses: totalCourses,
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
        }
      })
    } catch (err: any) {
      console.error('Ошибка загрузки данных CheckUp:', err)
      setCheckUpError(err.message || 'Не удалось загрузить данные')
    } finally {
      setCheckUpLoading(false)
    }
  }

  async function loadCoursesData() {
    if (!organizationId) {
      console.warn('loadCoursesData: organizationId is not set')
      return
    }
    setCoursesLoading(true)
    try {
      // TODO(backend): GET /functions/v1/organization-courses — отсутствует.
      // Пока показываем все опубликованные курсы.
      const [coursesData, allProfiles] = await Promise.all([
        getCoursesList({ status: 'published' }),
        getProfiles(),
      ])
      const profileMap = new Map(allProfiles.map((p) => [p.id, p]))
      const transformedData = coursesData
        .slice()
        .sort((a, b) => (a.title ?? '').localeCompare(b.title ?? '', 'ru'))
        .map((course) => {
          const resp = course.responsible_person_id
            ? profileMap.get(course.responsible_person_id)
            : null
          return {
            ...course,
            responsible_person: resp
              ? { id: resp.id, full_name: resp.full_name, email: resp.email }
              : null,
          }
        })

      console.log(`Loaded ${transformedData.length} published courses`)
      setCourses(transformedData)
    } catch (err: any) {
      console.error('Error loading courses:', err)
      setCourses([])
      handleApiError(err, 'Ошибка загрузки курсов')
    } finally {
      setCoursesLoading(false)
    }
  }

  function handleScrollTo(ref: React.RefObject<HTMLDivElement>) {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleEmployeesCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault()
      setSelectedTab('employees')
      handleScrollTo(tabsCardRef)
    }
  }


  const tabs = [
    { id: 'overview', label: 'Обзор' },
    { id: 'employees', label: 'Сотрудники' },
    { id: 'courses', label: 'Курсы' },
    { id: 'reports', label: 'Журналы' },
    { id: 'schedule', label: 'Календарь' },
    { id: 'checkup', label: 'Чек Лист' },
  ] as const

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Панель управления</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Управление сотрудниками, курсами, назначениями и отчетностью
        </p>
      </div>

      {error && (
        <Card
          padding="md"
          className="mb-8 border border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300 dark:bg-red-900/10"
        >
          <p className="font-medium">{t('common.error')}: {error}</p>
          <button
            type="button"
            className="mt-3 inline-flex items-center text-sm text-red-600 underline underline-offset-2 dark:text-red-300"
            onClick={loadDashboardData}
          >
            {t('dashboard.orgAdmin.errors.retry')}
          </button>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-1 gap-6 mb-8">
        <Card
          role="button"
          tabIndex={0}
          onClick={() => {
            setSelectedTab('employees')
            handleScrollTo(tabsCardRef)
          }}
          onKeyDown={handleEmployeesCardKeyDown}
          className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 transition-all hover:shadow-xl hover:scale-[1.02] bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 border-2 border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 dark:bg-primary/20 flex items-center justify-center">
              <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
          </div>
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wider">{t('dashboard.orgAdmin.cards.employees.title')}</p>
          {loading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
            </div>
          ) : (
            <>
              <p className="text-5xl font-bold text-gray-900 dark:text-white mb-2">{employeesCount}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Нажмите, чтобы перейти к подробной статистике сотрудников.
              </p>
            </>
          )}
        </Card>

      </div>

      <section ref={tabsCardRef} className="mb-12">
        <Card padding="lg" className="space-y-6 bg-white dark:bg-gray-800 shadow-lg">
          <div className="flex gap-2 overflow-x-auto -mx-2 px-2 sm:flex-wrap sm:mx-0 sm:px-0 border-b-2 border-gray-200 dark:border-gray-700 pb-4 scrollbar-hide">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedTab(tab.id)
                  // Загружаем данные при переключении на вкладку
                  if (tab.id === 'reports') {
                    // Журналы: данные грузит DashboardJournalsSection по organizationId
                  } else if (tab.id === 'checkup') {
                    // Загружаем данные для Check Up
                    loadCheckUpData()
                  }
                }}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all shrink-0 whitespace-nowrap ${
                  selectedTab === tab.id
                    ? 'bg-primary text-white shadow-md transform scale-105'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 hover:scale-105'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <style>{`
            .scrollbar-hide {
              -ms-overflow-style: none;
              scrollbar-width: none;
            }
            .scrollbar-hide::-webkit-scrollbar {
              display: none;
            }
          `}</style>

          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="animate-pulse rounded-lg border border-gray-200/40 dark:border-gray-700/40 p-4 flex flex-col gap-3"
                >
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/5" />
                  <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : selectedTab === 'overview' ? (
            <DashboardOverviewSection summary={summary} t={t} />
          ) : selectedTab === 'employees' ? (
            <DashboardEmployeesSection
              employees={employeesList}
              loading={loading}
              onRefresh={loadEmployeesData}
              courses={myCoursesList}
            />
          ) : selectedTab === 'reports' ? (
            <DashboardJournalsSection organizationId={organizationId} />
          ) : selectedTab === 'schedule' ? (
            <DashboardCalendarSection
              currentMonth={currentMonth}
              setCurrentMonth={setCurrentMonth}
              events={calendarEvents}
              organizationId={organizationId}
              onRefresh={loadScheduleData}
            />
          ) : selectedTab === 'courses' ? (
            <CoursesTab
              courses={courses}
              loading={coursesLoading}
              employees={employeesList}
              onRefresh={loadCoursesData}
            />
          ) : selectedTab === 'checkup' ? (
            <DashboardChecklistSection
              data={checkUpData}
              loading={checkUpLoading}
              error={checkUpError}
              organizationId={organizationId}
              onRefresh={loadCheckUpData}
            />
          ) : activities.length === 0 ? (
            <div className="text-sm text-gray-500 dark:text-gray-400 py-10 text-center">{t('dashboard.orgAdmin.activityTab.noActivity')}</div>
          ) : (
            <div className="grid gap-3">
              {activities.slice(0, 20).map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-slate-900/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                      {getInitials(item.employeeName)}
                    </div>
                    <div>
                      <p className="text-sm text-white">
                        <span className="font-semibold">{item.employeeName}</span>{' '}
                        {item.progress >= 100 ? t('dashboard.orgAdmin.activityTab.completedCourse') : t('dashboard.orgAdmin.activityTab.updatedCourse')} курс «{item.courseTitle}»
                      </p>
                      <p className="text-xs text-slate-400">
                        {t('dashboard.orgAdmin.activityTab.courseProgress', { percent: item.progress })} · {t('dashboard.orgAdmin.activityTab.status', { status: item.status })}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 sm:text-right">{formatTimeAgo(item.updatedAt, t)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  )
}

type ImportRow = {
  id: number
  fullName: string
  email: string
  password: string
  hireDate: string
  birth_year: number | null
  position: string
  department: string
  issues: string[]
}


// Компонент вкладки Отчеты (объединенные результаты/журналы)
function ReportsTab({ reportsSubTab, setReportsSubTab, testResults = [], videoProgress = [], employeeStats = [], journalEntries = [], journalStatusFilter = 'all', setJournalStatusFilter, completedCoursesCount = 0, loading = false, onRefreshJournals, updatingJournalId = null, onJournalApproval }: any) {
  const { currentOrganization } = useOrganization()
  const activeOrgId = currentOrganization?.id ?? null
  const [selectedCourse, setSelectedCourse] = useState<any>(null)
  const [courseEmployees, setCourseEmployees] = useState<any[]>([])
  const [loadingCourseDetails, setLoadingCourseDetails] = useState(false)
  const [showRejectConfirm, setShowRejectConfirm] = useState<{entry: any, courseId: string, courseTitle: string} | null>(null)
  const [processingAll, setProcessingAll] = useState(false)
  const [passingScore, setPassingScore] = useState<number>(70) // Проходной балл по умолчанию

  async function loadCourseDetails(courseId: string, courseTitle: string) {
    console.log('loadCourseDetails вызвана:', { courseId, courseTitle })
    setLoadingCourseDetails(true)
    setSelectedCourse({ id: courseId, title: courseTitle })
    console.log('selectedCourse установлен:', { id: courseId, title: courseTitle })
    try {
      const user = await authService.getCurrentUser()
      if (!user || !activeOrgId) return

      // Загружаем всех сотрудников организации
      const profiles = await getProfiles({ organization_id: activeOrgId })
      const employeesData = profiles.filter((p) => p.role === 'employee')

      const employeeIds = employeesData.map((e) => e.id)
      if (employeeIds.length === 0) {
        setCourseEmployees([])
        setLoadingCourseDetails(false)
        return
      }

      // Тянем по course_id; user_id IN (...) backend не поддерживает — фильтруем клиентом.
      const [journalAll, testResultsAll, assignmentsAll, courseTests] = await Promise.all([
        getJournalEntries({ course_id: courseId }),
        getTestResults({ course_id: courseId }),
        getAssignments({ course_id: courseId }),
        getTestsList({ course_id: courseId }),
      ])
      const journalData = journalAll
        .filter((j) => employeeIds.includes(j.user_id))
        .sort((a, b) => {
          const ta = a.marked_at ? new Date(a.marked_at).getTime() : 0
          const tb = b.marked_at ? new Date(b.marked_at).getTime() : 0
          return tb - ta
        })
      const testResultsData = testResultsAll
        .filter((r) => employeeIds.includes(r.user_id))
        .sort((a, b) => {
          const ta = a.completed_at ? new Date(a.completed_at).getTime() : 0
          const tb = b.completed_at ? new Date(b.completed_at).getTime() : 0
          return tb - ta
        })
      const assignmentsData = assignmentsAll.filter((a) =>
        employeeIds.includes(a.user_id),
      )

      const coursePassingScore = courseTests[0]?.passing_score ?? 70
      setPassingScore(coursePassingScore)

      // Объединяем данные по сотрудникам
      const employeesMap = new Map()

      employeeIds.forEach((empId: string) => {
        const employee = employeesData.find((e) => e.id === empId)
        if (!employee) return

        const journalEntry = journalData.find((j) => j.user_id === empId)
        const testResult = testResultsData.find((tr) => tr.user_id === empId)
        const assignment = assignmentsData.find((a) => a.user_id === empId)

        employeesMap.set(empId, {
          employee,
          journalEntry,
          testResult,
          assignment,
        })
      })

      const employeesList = Array.from(employeesMap.values()).map((item: any) => ({
        ...item,
        hasJournalEntry: !!item.journalEntry,
        hasTestResult: !!item.testResult,
        hasAssignment: !!item.assignment,
      }))

      setCourseEmployees(employeesList)
    } catch (err) {
      console.error('Error loading course details:', err)
    } finally {
      setLoadingCourseDetails(false)
    }
  }

  function closeCourseDetails() {
    setSelectedCourse(null)
    setCourseEmployees([])
  }

  async function handleApproveAllPassed() {
    if (!selectedCourse || !courseEmployees.length) {
      notify.error('Ошибка: нет данных для обработки')
      return
    }

    const confirmMessage = `Вы уверены, что хотите автоматически одобрить всех прошедших тест и отправить на пересдачу всех непрошедших для курса "${selectedCourse.title}"?`
    if (!confirm(confirmMessage)) {
      return
    }

    setProcessingAll(true)
    try {
      const passedEntryIds: string[] = []
      const rejectedEntries: any[] = []
      for (const item of courseEmployees) {
        if (!item.journalEntry?.id) continue
        const score = item.testResult?.score ?? 0
        if (item.testResult?.passed || score >= passingScore) {
          passedEntryIds.push(item.journalEntry.id)
        } else {
          rejectedEntries.push(item.journalEntry)
        }
      }

      if (passedEntryIds.length > 0) {
        await apiClient.post('/functions/v1/journal-entries/bulk-approve', {
          journal_entry_ids: passedEntryIds,
        })
      }

      for (const entry of rejectedEntries) {
        try {
          await apiClient.delete(`/functions/v1/journal-entries/${entry.id}`)
        } catch (delErr) {
          console.warn('Не удалось отклонить запись:', delErr)
        }
      }

      notify.success(`Готово: одобрено ${passedEntryIds.length}, отклонено ${rejectedEntries.length}`)
    } catch (err) {
      handleApiError(err, 'Ошибка при обработке сотрудников')
    } finally {
      setProcessingAll(false)
      // Перезагружаем данные после попытки
      await loadCourseDetails(selectedCourse.id, selectedCourse.title)
      if (onRefreshJournals) {
        await onRefreshJournals()
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Отчеты</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">Результаты, статистика и отчеты по обучению</p>
        </div>
      </div>

      {/* Подвкладки */}
      <div className="flex gap-2 border-b-2 border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setReportsSubTab('results')}
          className={`px-6 py-3 font-semibold border-b-2 transition-all ${
            reportsSubTab === 'results'
              ? 'border-primary text-primary bg-primary/5 dark:bg-primary/10'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          Результаты
        </button>
        <button
          onClick={() => setReportsSubTab('journals')}
          className={`px-6 py-3 font-semibold border-b-2 transition-all ${
            reportsSubTab === 'journals'
              ? 'border-primary text-primary bg-primary/5 dark:bg-primary/10'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          Журналы
        </button>
      </div>

      {/* Контент подвкладок */}
      {reportsSubTab === 'results' && (
        <div className="space-y-4">
          <div className="flex gap-3 mb-6">
            <Card padding="sm" className="flex-1 bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <span className="text-xl">📝</span>
                </div>
                <div>
                  <p className="text-xs text-gray-600 dark:text-gray-400">Тесты прошли</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {testResults.filter((r: any) => r.passed === true).length}
                  </p>
                </div>
              </div>
            </Card>
            <Card padding="sm" className="flex-1 bg-emerald-50 dark:bg-emerald-900/20 border-2 border-emerald-200 dark:border-emerald-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                  <span className="text-xl">✅</span>
                </div>
                <div>
                  <p className="text-xs text-gray-600 dark:text-gray-400">Курсов пройдено</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{completedCoursesCount}</p>
                </div>
              </div>
            </Card>
          </div>
          {loading ? (
            <div className="text-center py-12 text-gray-500">Загрузка...</div>
          ) : testResults.length === 0 ? (
            <Card padding="lg">
              <div className="text-center py-12 text-gray-500">Нет результатов тестов</div>
            </Card>
          ) : (
            <div className="space-y-4">
              {testResults.map((result: any) => (
                <Card key={result.id} padding="lg" className="hover:shadow-lg transition-all border-2 border-gray-200 dark:border-gray-700">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      result.passed ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'
                    }`}>
                      <span className="text-2xl">{result.passed ? '✅' : '❌'}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-3">
                        <h3 className="font-bold text-lg text-gray-900 dark:text-white">{result.test?.title || 'Тест'}</h3>
                        <Badge variant={result.passed ? 'success' : 'error'} size="sm">
                          {result.passed ? 'Пройден' : 'Не пройден'}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-gray-500 dark:text-gray-400">Курс</p>
                          <p className="font-semibold text-gray-900 dark:text-white">{result.course?.title || 'Неизвестный курс'}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 dark:text-gray-400">Сотрудник</p>
                          <p className="font-semibold text-gray-900 dark:text-white">{result.employee?.full_name || result.employee?.email || 'Неизвестный'}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 dark:text-gray-400">Результат</p>
                          <p className="font-semibold text-gray-900 dark:text-white">{result.score}% ({result.correct_answers} из {result.total_questions})</p>
                        </div>
                        {result.completed_at && (
                          <div>
                            <p className="text-gray-500 dark:text-gray-400">Дата</p>
                            <p className="font-semibold text-gray-900 dark:text-white">{new Date(result.completed_at).toLocaleString('ru-RU')}</p>
                          </div>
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

      {reportsSubTab === 'journals' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Журналы обучения</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">Управление записями журналов обучения</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {selectedCourse && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCourse(null)
                    setCourseEmployees([])
                  }}
                >
                  ← Назад к списку
                </Button>
              )}
              {!selectedCourse && ['all', 'pending', 'approved', 'rejected'].map((status) => (
                <Button
                  key={status}
                  variant={journalStatusFilter === status ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setJournalStatusFilter(status)}
                  className={journalStatusFilter === status ? 'shadow-md' : ''}
                >
                  {status === 'all' ? 'Все' : status === 'pending' ? 'Ожидают' : status === 'approved' ? 'Одобрены' : 'Отклонены'}
                </Button>
              ))}
            </div>
          </div>
          {selectedCourse ? (
            /* Детальная карточка курса - отображается на странице, не в модальном окне */
            <Card padding="lg" className="border-4 border-blue-500 dark:border-blue-400 shadow-2xl bg-white dark:bg-gray-900 rounded-xl">
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b-2 border-blue-300 dark:border-blue-600">
                  <div className="flex-1">
                    <div className="flex items-center gap-4 mb-3">
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg">
                        <span className="text-3xl text-white">📚</span>
                      </div>
                      <div>
                        <h3 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                          {selectedCourse.title}
                        </h3>
                        <p className="text-base text-gray-600 dark:text-gray-400">
                          Список всех сотрудников, проходивших этот курс
                        </p>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="md"
                    className="border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
                    onClick={() => {
                      setSelectedCourse(null)
                      setCourseEmployees([])
                    }}
                  >
                    ✕ Закрыть
                  </Button>
                </div>

                {loadingCourseDetails ? (
                  <div className="text-center py-12 text-gray-500">Загрузка данных...</div>
                ) : courseEmployees.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">Нет сотрудников, проходивших этот курс</div>
                ) : (
                  <div className="space-y-4">
                    {/* Кнопка автоматического одобрения */}
                    <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg border-2 border-blue-200 dark:border-blue-800">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                          Автоматическая обработка
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Одобрить всех прошедших тест и отправить на пересдачу всех непрошедших
                        </p>
                        <div className="mt-2 flex gap-4 text-xs text-gray-500 dark:text-gray-400">
                          <span>
                            ✅ Прошедших: {courseEmployees.filter((item: any) => {
                              if (!item.journalEntry || item.journalEntry.approval_status !== 'pending') {
                                return false
                              }
                              if (!item.testResult) {
                                return false
                              }
                              // Проверяем и по флагу passed, и по проходному баллу
                              return item.testResult.passed === true || 
                                     (item.testResult.score !== null && item.testResult.score >= passingScore)
                            }).length}
                          </span>
                          <span>
                            ❌ Непрошедших: {courseEmployees.filter((item: any) => {
                              if (!item.journalEntry || item.journalEntry.approval_status !== 'pending') {
                                return false
                              }
                              // Если нет результата теста - непрошедший
                              if (!item.testResult) {
                                return true
                              }
                              // Если есть результат, проверяем проходной балл
                              return item.testResult.passed === false || 
                                     (item.testResult.score !== null && item.testResult.score < passingScore)
                            }).length}
                          </span>
                          <span className="text-gray-400 dark:text-gray-500">
                            (Проходной балл: {passingScore}%)
                          </span>
                        </div>
                      </div>
                      <Button
                        variant="primary"
                        size="md"
                        onClick={handleApproveAllPassed}
                        disabled={processingAll || courseEmployees.filter((item: any) => 
                          item.journalEntry?.approval_status === 'pending'
                        ).length === 0}
                        className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white shadow-lg"
                      >
                        {processingAll ? (
                          <span className="flex items-center gap-2">
                            <span className="animate-spin">⏳</span>
                            Обработка...
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            ✓ Одобрить всех прошедших
                          </span>
                        )}
                      </Button>
                    </div>

                    <div className="overflow-x-auto rounded-lg border-2 border-gray-300 dark:border-gray-600 shadow-lg">
                    <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-900">
                      <thead className="bg-gradient-to-r from-blue-100 via-blue-50 to-gray-50 dark:from-gray-800 dark:via-gray-800 dark:to-gray-700 sticky top-0 z-10">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Сотрудник
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Результат теста
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Прогресс
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Статус в журнале
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Дата отметки
                          </th>
                          <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Действия
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                        {courseEmployees.map((item: any, index: number) => (
                          <tr 
                            key={item.employee.id || index} 
                            className="hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors"
                          >
                            {/* Сотрудник */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div>
                                <div className="font-semibold text-gray-900 dark:text-white">
                                  {item.employee.full_name || 'Без имени'}
                                </div>
                                {item.employee.email && (
                                  <div className="text-sm text-gray-500 dark:text-gray-400">
                                    {item.employee.email}
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Результат теста */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              {item.testResult ? (
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <Badge variant={item.testResult.passed ? 'success' : 'error'} size="sm">
                                      {item.testResult.passed ? 'Пройден' : 'Не пройден'}
                                    </Badge>
                                    <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                      {item.testResult.score}%
                                    </span>
                                  </div>
                                  <div className="text-xs text-gray-500 dark:text-gray-400">
                                    {item.testResult.correct_answers} из {item.testResult.total_questions}
                                  </div>
                                  {item.testResult.completed_at && (
                                    <div className="text-xs text-gray-500 dark:text-gray-400">
                                      {new Date(item.testResult.completed_at).toLocaleDateString('ru-RU')}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400 dark:text-gray-500">—</span>
                              )}
                            </td>

                            {/* Прогресс */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              {item.assignment ? (
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <Badge 
                                      variant={
                                        item.assignment.status === 'completed' 
                                          ? 'success' 
                                          : item.assignment.status === 'in_progress' 
                                          ? 'warning' 
                                          : 'info'
                                      }
                                      size="sm"
                                    >
                                      {item.assignment.status === 'completed' 
                                        ? 'Завершено' 
                                        : item.assignment.status === 'in_progress' 
                                        ? 'В процессе' 
                                        : 'Назначено'}
                                    </Badge>
                                  </div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-white">
                                    {item.assignment.progress || 0}%
                                  </div>
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400 dark:text-gray-500">—</span>
                              )}
                            </td>

                            {/* Статус в журнале */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              {item.journalEntry ? (
                                <Badge
                                  variant={
                                    item.journalEntry.approval_status === 'approved' 
                                      ? 'success' 
                                      : item.journalEntry.approval_status === 'rejected' 
                                      ? 'error' 
                                      : 'warning'
                                  }
                                  size="sm"
                                >
                                  {item.journalEntry.approval_status === 'approved' 
                                    ? 'Одобрено' 
                                    : item.journalEntry.approval_status === 'rejected' 
                                    ? (
                                        // Проверяем, что это пересдача: 
                                        // Если статус rejected И есть дата одобрения (approved_at) - значит это было обработано автоматически
                                        // И статус назначения in_progress (обновляется при отправке на пересдачу)
                                        // Это означает, что сотрудник был отправлен на пересдачу через автоматическую обработку
                                        // Для новых сотрудников не будет journal_entry с rejected и approved_at, поэтому это безопасно
                                        (item.journalEntry.approved_at && 
                                         item.assignment && 
                                         item.assignment.status === 'in_progress')
                                          ? 'Отправлен на пересдачу' 
                                          : 'На пересдаче'
                                      )
                                    : 'Ожидает'}
                                </Badge>
                              ) : (
                                <span className="text-sm text-gray-400 dark:text-gray-500">Не отмечен</span>
                              )}
                            </td>

                            {/* Дата отметки */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              {item.journalEntry?.marked_at ? (
                                <div className="text-sm text-gray-900 dark:text-white">
                                  {new Date(item.journalEntry.marked_at).toLocaleDateString('ru-RU')}
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400 dark:text-gray-500">—</span>
                              )}
                            </td>

                            {/* Действия */}
                            <td className="px-4 py-4 whitespace-nowrap text-center">
                              {item.journalEntry && item.journalEntry.approval_status !== 'approved' && item.journalEntry.approval_status !== 'rejected' ? (
                                <div className="flex gap-2 justify-center">
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                    onClick={() => {
                                      if (onJournalApproval && item.journalEntry) {
                                        onJournalApproval(item.journalEntry, 'approved')
                                        setTimeout(() => {
                                          loadCourseDetails(selectedCourse.id, selectedCourse.title)
                                        }, 500)
                                      }
                                    }}
                                    disabled={updatingJournalId === item.journalEntry.id}
                                  >
                                    {updatingJournalId === item.journalEntry.id ? '...' : '✓'}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-red-500 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                    onClick={() => {
                                      if (item.journalEntry) {
                                        setShowRejectConfirm({
                                          entry: item.journalEntry,
                                          courseId: selectedCourse.id,
                                          courseTitle: selectedCourse.title
                                        })
                                      }
                                    }}
                                    disabled={updatingJournalId === item.journalEntry.id}
                                  >
                                    {updatingJournalId === item.journalEntry.id ? '...' : '✗'}
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400 dark:text-gray-500">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          ) : loading ? (
            <div className="text-center py-12 text-gray-500">Загрузка...</div>
          ) : journalEntries.length === 0 ? (
            <Card padding="lg" className="text-center border-2 border-gray-200 dark:border-gray-700">
              <div className="py-12">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                  <span className="text-3xl">📋</span>
                </div>
                <p className="text-gray-500 dark:text-gray-400 text-lg">Нет записей в журнале</p>
              </div>
            </Card>
          ) : (
            <div className="grid gap-4">
              {(() => {
                // Группируем записи по курсам
                const coursesMap = new Map<string, any>()
                
                journalEntries.forEach((entry: any) => {
                  const courseKey = entry.course_id
                  if (!coursesMap.has(courseKey)) {
                    coursesMap.set(courseKey, {
                      course_id: entry.course_id,
                      course_title: entry.course_title,
                      entries: [],
                      stats: {
                        total: 0,
                        pending: 0,
                        approved: 0,
                        rejected: 0,
                      }
                    })
                  }
                  
                  const course = coursesMap.get(courseKey)
                  course.entries.push(entry)
                  course.stats.total++
                  
                  if (entry.approval_status === 'pending') {
                    course.stats.pending++
                  } else if (entry.approval_status === 'approved') {
                    course.stats.approved++
                  } else if (entry.approval_status === 'rejected') {
                    course.stats.rejected++
                  }
                })
                
                const courses = Array.from(coursesMap.values())
                
                return courses.map((course: any) => {
                  const isExpanded = selectedCourse?.id === course.course_id
                  
                  return (
                    <Card key={course.course_id} padding="lg" className="hover:shadow-lg transition-all border-2 border-gray-200 dark:border-gray-700">
                      <div className="space-y-4">
                        {/* Заголовок курса */}
                        <div 
                          className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 cursor-pointer"
                          onClick={() => {
                            if (isExpanded) {
                              closeCourseDetails()
                            } else {
                              loadCourseDetails(course.course_id, course.course_title)
                            }
                          }}
                        >
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                            course.stats.pending > 0
                              ? 'bg-yellow-100 dark:bg-yellow-900/30'
                              : course.stats.approved > 0 && course.stats.pending === 0
                              ? 'bg-green-100 dark:bg-green-900/30'
                              : 'bg-gray-100 dark:bg-gray-800'
                          }`}>
                            <span className="text-2xl">
                              {course.stats.pending > 0 ? '⏳' : course.stats.approved > 0 ? '✅' : '📚'}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0 w-full sm:w-auto">
                            <h3 className="font-bold text-lg text-gray-900 dark:text-white mb-2 break-words hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                              {course.course_title}
                            </h3>
                            <div className="flex flex-wrap gap-2 sm:gap-3 text-sm">
                              <Badge variant="info" size="sm">
                                Всего: {course.stats.total}
                              </Badge>
                              {course.stats.pending > 0 && (
                                <Badge variant="warning" size="sm">
                                  Ожидает: {course.stats.pending}
                                </Badge>
                              )}
                              {course.stats.approved > 0 && (
                                <Badge variant="success" size="sm">
                                  Одобрено: {course.stats.approved}
                                </Badge>
                              )}
                              {course.stats.rejected > 0 && (
                                <Badge variant="error" size="sm">
                                  На пересдаче: {course.stats.rejected}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
                              👆 Нажмите для просмотра всех сотрудников
                            </p>
                          </div>
                          <div className="flex-shrink-0 self-end sm:self-auto">
                            <span className="text-2xl text-gray-400 dark:text-gray-500">
                              {isExpanded ? '▼' : '▶'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Card>
                  )
                })
              })()}
            </div>
          )}
        </div>
      )}

      {/* Подтверждение отклонения */}
      {showRejectConfirm && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 flex items-center justify-center p-4">
          <Card padding="lg" className="max-w-md w-full border-2 border-red-200 dark:border-red-800 bg-white dark:bg-gray-900 shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <span className="text-2xl">⚠️</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    Отправить на пересдачу?
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Вы уверены, что хотите отклонить эту запись?
                  </p>
                </div>
              </div>
              <div className="bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-lg border border-yellow-200 dark:border-yellow-800">
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  При отклонении:
                </p>
                <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1 list-disc list-inside">
                  <li>Запись в журнале будет удалена</li>
                  <li>Прогресс курса будет сброшен</li>
                  <li>Результаты тестов будут удалены</li>
                  <li>Сотрудник сможет заново пройти курс</li>
                </ul>
              </div>
              <div className="flex gap-3 pt-2">
                <Button
                  variant="outline"
                  className="flex-1 border-gray-300 dark:border-gray-600"
                  onClick={() => setShowRejectConfirm(null)}
                >
                  Отмена
                </Button>
                <Button
                  variant="primary"
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                  onClick={() => {
                    if (onJournalApproval && showRejectConfirm.entry) {
                      onJournalApproval(showRejectConfirm.entry, 'rejected')
                      setTimeout(() => {
                        if (selectedCourse) {
                          loadCourseDetails(showRejectConfirm.courseId, showRejectConfirm.courseTitle)
                        }
                        setShowRejectConfirm(null)
                      }, 500)
                    }
                  }}
                  disabled={updatingJournalId === showRejectConfirm.entry.id}
                >
                  {updatingJournalId === showRejectConfirm.entry.id ? 'Обработка...' : 'Да, отклонить'}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}


// Компонент вкладки Журналы
function JournalsTab({ entries, statusFilter, setStatusFilter, loading }: any) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Журналы</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">Управление записями журналов обучения</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {['all', 'pending', 'approved', 'rejected'].map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setStatusFilter(status)}
              className={statusFilter === status ? 'shadow-md' : ''}
            >
              {status === 'all' ? 'Все' : status === 'pending' ? 'Ожидают' : status === 'approved' ? 'Одобрены' : 'Отклонены'}
            </Button>
          ))}
        </div>
      </div>
      {loading ? (
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      ) : entries.length === 0 ? (
        <Card padding="lg" className="text-center border-2 border-gray-200 dark:border-gray-700">
          <div className="py-12">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
              <span className="text-3xl">📋</span>
            </div>
            <p className="text-gray-500 dark:text-gray-400 text-lg">Нет записей в журнале</p>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4">
          {entries.map((entry: any) => (
            <Card key={entry.id} padding="lg" className="hover:shadow-lg transition-all border-2 border-gray-200 dark:border-gray-700">
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  entry.approval_status === 'approved' 
                    ? 'bg-green-100 dark:bg-green-900/30' 
                    : entry.approval_status === 'rejected'
                    ? 'bg-red-100 dark:bg-red-900/30'
                    : 'bg-yellow-100 dark:bg-yellow-900/30'
                }`}>
                  <span className="text-2xl">
                    {entry.approval_status === 'approved' ? '✅' : entry.approval_status === 'rejected' ? '❌' : '⏳'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex-1">
                      <h3 className="font-bold text-lg text-gray-900 dark:text-white mb-1">{entry.course_title}</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {entry.employee?.full_name || entry.employee?.email || 'Неизвестный сотрудник'}
                      </p>
                    </div>
                    {entry.approval_status && (
                      <Badge
                        variant={entry.approval_status === 'approved' ? 'success' : entry.approval_status === 'rejected' ? 'error' : 'warning'}
                        size="sm"
                      >
                        {entry.approval_status === 'approved' ? 'Одобрено' : entry.approval_status === 'rejected' ? 'На пересдаче' : 'Ожидает'}
                      </Badge>
                    )}
                  </div>
                  {entry.marked_at && (
                    <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        <span className="font-medium">Дата:</span> {new Date(entry.marked_at).toLocaleString('ru-RU')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

