import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import { CategoryPills } from '@/shared/ui/CategoryPills'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { saFetchMyUsers, type UserProfile } from '@/shared/api/users'
import {
  getCoursesList,
  getOrganizations,
  getProfiles,
  getAssignments,
} from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'

type Course = {
  id: string
  title: string
  category: string | null
  industry: string | null
  description: string | null
  status: 'published' | 'draft'
  created_at: string
  lessons_count?: number
  duration_minutes?: number
  responsible_person_id?: string | null
  responsible_person?: {
    id: string
    full_name: string | null
    email: string | null
    responsibility_area: string | null
  } | null
}

export default function SuperAdminCourses() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false)
  const [selectedCourseForAssign, setSelectedCourseForAssign] = useState<Course | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [selectedCourseDetail, setSelectedCourseDetail] = useState<Course | null>(null)
  const [users, setUsers] = useState<UserProfile[]>([])
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set())
  const [assigning, setAssigning] = useState(false)
  const [usersLoading, setUsersLoading] = useState(false)
  const [expiresAt, setExpiresAt] = useState<string>('')
  const [isExpiresEnabled, setIsExpiresEnabled] = useState(false)
  
  // Состояние для группового назначения (пользователь на выбранные курсы)
  const [isBulkAssignModalOpen, setIsBulkAssignModalOpen] = useState(false)
  const [selectedUserForBulkAssign, setSelectedUserForBulkAssign] = useState<string | null>(null)
  const [selectedCourseIdsForBulk, setSelectedCourseIdsForBulk] = useState<Set<string>>(new Set())
  const [selectAllCourses, setSelectAllCourses] = useState(false)
  const [bulkAssigning, setBulkAssigning] = useState(false)
  const [bulkExpiresAt, setBulkExpiresAt] = useState<string>('')
  const [isBulkExpiresEnabled, setIsBulkExpiresEnabled] = useState(false)
  
  // Состояние для улучшенного модального окна
  const [organizations, setOrganizations] = useState<Array<{
    id: string
    name: string
    email: string | null
    bin: string | null
    status: string | null
    created_at: string
  }>>([])
  const [selectedOrganization, setSelectedOrganization] = useState<{
    id: string
    name: string
    email: string | null
    bin: string | null
    status: string | null
    created_at: string
  } | null>(null)
  const [organizationEmployees, setOrganizationEmployees] = useState<UserProfile[]>([])
  const [loadingOrganizations, setLoadingOrganizations] = useState(false)
  const [loadingEmployees, setLoadingEmployees] = useState(false)
  const [organizationSearchQuery, setOrganizationSearchQuery] = useState('')
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('')
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Set<string>>(new Set())
  
  // Форма создания курса
  const [formData, setFormData] = useState({
    title: '',
    category: '',
    customCategory: '',
    industry: '',
    customIndustry: '',
    description: '',
    status: 'draft' as 'published' | 'draft',
  })
  const [creating, setCreating] = useState(false)

  // Стандартные категории курсов для проверок
  const inspectionCategories = [
    'Пожарная безопасность',
    'Охрана труда',
    'Санитарно-эпидемиологическая защищенность',
    'Антитеррор',
    'Оснащение для инвалидов ',
  ]

  // Список отраслей
  const industries = [
    'Образование',
    'Строительство',
    'IT',
    'Медицина',
    'Производство',
    'Торговля',
    'Транспорт',
    'Энергетика',
    'Другое',
  ]

  // Загрузка курсов из базы
  useEffect(() => {
    loadCourses()
    loadUsers()
  }, [])

  // Загрузка пользователей
  async function loadUsers() {
    setUsersLoading(true)
    try {
      const usersData = await saFetchMyUsers()
      setUsers(usersData)
    } catch (err) {
      console.error('Error loading users:', err)
      setUsers([])
    } finally {
      setUsersLoading(false)
    }
  }

  // Загрузка организаций для группового назначения
  async function loadOrganizationsForBulkAssign() {
    setLoadingOrganizations(true)
    try {
      const items = await getOrganizations({ type: 'client' })
      const sorted = [...items].sort((a, b) =>
        (a.name ?? '').localeCompare(b.name ?? '', 'ru'),
      )
      setOrganizations(
        sorted.map((o) => ({
          id: o.id,
          name: o.name ?? '',
          email: o.email ?? null,
          bin: null,
          status: o.status ?? null,
          created_at: o.created_at ?? '',
        })),
      )
    } catch (err: any) {
      console.error('Error loading organizations:', err)
      setOrganizations([])
    } finally {
      setLoadingOrganizations(false)
    }
  }

  // Загрузка сотрудников организации
  async function loadOrganizationEmployees(organizationId: string) {
    setLoadingEmployees(true)
    try {
      const [employees, admins] = await Promise.all([
        getProfiles({ organization_id: organizationId, role: 'employee' }),
        getProfiles({ organization_id: organizationId, role: 'org_admin' }),
      ])
      const merged = [...(employees ?? []), ...(admins ?? [])].sort((a: any, b: any) =>
        (a.full_name ?? '').localeCompare(b.full_name ?? '', 'ru'),
      )
      setOrganizationEmployees(merged as any[])
    } catch (err: any) {
      console.error('Error loading employees:', err)
      setOrganizationEmployees([])
    } finally {
      setLoadingEmployees(false)
    }
  }

  // Обработка выбора организации
  function handleSelectOrganization(org: typeof organizations[0]) {
    setSelectedOrganization(org)
    setSelectedEmployeeIds(new Set())
    setSelectedUserForBulkAssign(null)
    loadOrganizationEmployees(org.id)
  }

  // Обработка выбора сотрудника
  function handleSelectEmployee(employeeId: string) {
    const newSelected = new Set(selectedEmployeeIds)
    if (newSelected.has(employeeId)) {
      newSelected.delete(employeeId)
      if (selectedUserForBulkAssign === employeeId) {
        setSelectedUserForBulkAssign(null)
      }
    } else {
      newSelected.add(employeeId)
    }
    setSelectedEmployeeIds(newSelected)
  }

  // Выбор всех сотрудников (с учетом фильтрации поиска)
  function handleSelectAllEmployees() {
    const filteredEmployees = organizationEmployees.filter(emp => {
      if (!employeeSearchQuery.trim()) return true
      const query = employeeSearchQuery.toLowerCase()
      return (
        (emp.full_name || '').toLowerCase().includes(query) ||
        (emp.email || '').toLowerCase().includes(query)
      )
    })
    
    const filteredIds = new Set(filteredEmployees.map(emp => emp.id))
    const allFilteredSelected = filteredIds.size > 0 && 
      Array.from(filteredIds).every(id => selectedEmployeeIds.has(id))
    
    if (allFilteredSelected) {
      // Снимаем выделение с отфильтрованных сотрудников
      const newSelected = new Set(selectedEmployeeIds)
      filteredIds.forEach(id => newSelected.delete(id))
      setSelectedEmployeeIds(newSelected)
      setSelectedUserForBulkAssign(null)
    } else {
      // Выбираем всех отфильтрованных сотрудников
      const newSelected = new Set(selectedEmployeeIds)
      filteredIds.forEach(id => newSelected.add(id))
      setSelectedEmployeeIds(newSelected)
    }
  }

  async function loadCourses() {
    setLoading(true)
    setError(null)
    try {
      const data = await getCoursesList()
      const transformed = (data || []).map((course: any) => ({
        id: course.id,
        title: course.title ?? '',
        category: course.category ?? null,
        industry: course.industry ?? null,
        description: course.description ?? null,
        status: (course.status as Course['status']) ?? 'draft',
        created_at: course.created_at ?? '',
        lessons_count: course.lessons_count,
        duration_minutes: course.duration_minutes,
        responsible_person_id: course.responsible_person_id ?? null,
        responsible_person: Array.isArray(course.responsible_person)
          ? course.responsible_person[0] || null
          : course.responsible_person || null,
      })) as Course[]
      transformed.sort((a, b) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0
        return tb - ta
      })
      setCourses(transformed)
    } catch (err: any) {
      console.error('Error loading courses:', err)
      setError(err?.message || 'Ошибка загрузки курсов')
      setCourses([])
    } finally {
      setLoading(false)
    }
  }

  // Создание курса
  async function handleCreateCourse() {
    if (!formData.title.trim()) {
      notify.warn('Введите название курса')
      return
    }

    setCreating(true)
    try {
      const category = formData.category === 'custom'
        ? formData.customCategory.trim()
        : formData.category.trim()
      const industry = formData.industry === 'custom'
        ? formData.customIndustry.trim()
        : formData.industry.trim()

      await apiClient.post('/functions/v1/courses', {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        status: formData.status,
        category: category || null,
        industry: industry || null,
      })
      notify.success('Курс создан')
      setIsCreateModalOpen(false)
      setFormData({
        title: '',
        category: '',
        customCategory: '',
        industry: '',
        customIndustry: '',
        description: '',
        status: 'draft',
      })
      await loadCourses()
    } catch (err: any) {
      handleApiError(err, 'Ошибка создания курса')
    } finally {
      setCreating(false)
    }
  }

  // Удаление курса
  async function handleDeleteCourse(id: string, title: string) {
    if (!confirm(`Вы уверены, что хотите удалить курс "${title}"?`)) {
      return
    }

    try {
      await apiClient.delete(`/functions/v1/courses/${id}`)
      notify.success(`Курс "${title}" удалён`)
      await loadCourses()
    } catch (err: any) {
      handleApiError(err, 'Ошибка удаления курса')
    }
  }


  // Открытие модального окна для назначения курса
  async function handleOpenAssignModal(course: Course) {
    setSelectedCourseForAssign(course)
    setSelectedUserIds(new Set())

    try {
      const assignments = await getAssignments({ course_id: course.id })
      const assignedUserIds = new Set(
        (assignments ?? []).map((a: any) => a.user_id).filter(Boolean),
      )
      setSelectedUserIds(assignedUserIds)
    } catch (err) {
      console.error('Error loading assignments:', err)
    }

    setIsAssignModalOpen(true)
  }

  // Переключение выбора пользователя
  function toggleUserSelection(userId: string) {
    setSelectedUserIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(userId)) {
        newSet.delete(userId)
      } else {
        newSet.add(userId)
      }
      return newSet
    })
  }

  // Переключение выбора курса
  function toggleCourseSelectionForBulk(courseId: string) {
    setSelectedCourseIdsForBulk((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(courseId)) {
        newSet.delete(courseId)
      } else {
        newSet.add(courseId)
      }
      setSelectAllCourses(false)
      return newSet
    })
  }

  // Обработка выбора всех курсов
  function handleSelectAllCoursesChange() {
    if (selectAllCourses) {
      setSelectedCourseIdsForBulk(new Set())
      setSelectAllCourses(false)
    } else {
      const publishedCourses = courses.filter(c => c.status === 'published')
      setSelectedCourseIdsForBulk(new Set(publishedCourses.map(c => c.id)))
      setSelectAllCourses(true)
    }
  }

  // Групповое назначение пользователя на выбранные курсы
  async function handleBulkAssignToAllCourses() {
    // Если выбраны несколько сотрудников, назначаем курсы всем
    const employeesToAssign = selectedEmployeeIds.size > 0 
      ? Array.from(selectedEmployeeIds)
      : selectedUserForBulkAssign 
        ? [selectedUserForBulkAssign]
        : []

    if (employeesToAssign.length === 0) {
      notify.warn('Выберите хотя бы одного сотрудника')
      return
    }

    if (selectedCourseIdsForBulk.size === 0 && !selectAllCourses) {
      notify.warn('Выберите хотя бы один курс')
      return
    }

    setBulkAssigning(true)
    try {
      const coursesToAssign = selectAllCourses
        ? courses.filter((c) => c.status === 'published').map((c) => c.id)
        : Array.from(selectedCourseIdsForBulk)

      const expires = isBulkExpiresEnabled && bulkExpiresAt ? bulkExpiresAt : null
      const assignments = employeesToAssign.flatMap((userId) =>
        coursesToAssign.map((courseId) => ({
          user_id: userId,
          course_id: courseId,
          ...(expires ? { expires_at: expires } : {}),
        })),
      )

      const result = await apiClient.post<{ ok?: boolean; affected?: number }>(
        '/functions/v1/assignments/bulk',
        { assignments },
      )
      const affected = result.affected ?? assignments.length
      notify.success(`Назначения созданы: ${affected}`)
      setIsBulkAssignModalOpen(false)
      setSelectedCourseIdsForBulk(new Set())
      setSelectedEmployeeIds(new Set())
      setSelectedUserForBulkAssign(null)
      setSelectAllCourses(false)
    } catch (err: any) {
      console.error('Error bulk assigning courses:', err)
      handleApiError(err, 'Ошибка группового назначения')
    } finally {
      setBulkAssigning(false)
    }
  }

  // Назначение курса выбранным пользователям
  async function handleAssignCourse() {
    if (!selectedCourseForAssign) return

    setAssigning(true)
    try {
      const existingAssignments = await getAssignments({
        course_id: selectedCourseForAssign.id,
      })
      const existingByUser = new Map<string, string>()
      ;(existingAssignments ?? []).forEach((a: any) => {
        if (a.user_id && a.id) existingByUser.set(a.user_id, a.id)
      })

      const userIdsToAdd: string[] = []
      const assignmentIdsToRemove: string[] = []

      selectedUserIds.forEach((userId) => {
        if (!existingByUser.has(userId)) userIdsToAdd.push(userId)
      })
      existingByUser.forEach((assignmentId, userId) => {
        if (!selectedUserIds.has(userId)) assignmentIdsToRemove.push(assignmentId)
      })

      if (userIdsToAdd.length === 0 && assignmentIdsToRemove.length === 0) {
        setIsAssignModalOpen(false)
        return
      }

      const expires = isExpiresEnabled && expiresAt ? expiresAt : null

      if (userIdsToAdd.length > 0) {
        await apiClient.post('/functions/v1/assignments/bulk', {
          assignments: userIdsToAdd.map((userId) => ({
            user_id: userId,
            course_id: selectedCourseForAssign.id,
            ...(expires ? { expires_at: expires } : {}),
          })),
        })
      }

      for (const assignmentId of assignmentIdsToRemove) {
        await apiClient.delete(`/functions/v1/assignments/${assignmentId}`)
      }

      notify.success(
        `Готово: добавлено ${userIdsToAdd.length}, снято ${assignmentIdsToRemove.length}`,
      )
      setIsAssignModalOpen(false)
    } catch (err: any) {
      console.error('Error assigning course:', err)
      handleApiError(err, 'Ошибка назначения курса')
    } finally {
      setAssigning(false)
    }
  }

  // Категории из курсов (уникальные, по алфавиту)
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

  // Фильтрация курсов по поиску и категории
  const filteredCourses = courses.filter((course) => {
    const matchesSearch = course.title.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = selectedCategory === 'all' || course.category === selectedCategory
    return matchesSearch && matchesCategory
  })

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="h2 mb-2">Курсы</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Библиотека всех курсов на платформе
          </p>
        </div>
        <div className="flex gap-2">
          {!loading && courses.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                setSelectedUserForBulkAssign(null)
                setSelectedEmployeeIds(new Set())
                setSelectedCourseIdsForBulk(new Set())
                setSelectAllCourses(false)
                setBulkExpiresAt('')
                setIsBulkExpiresEnabled(false)
                setSelectedOrganization(null)
                setOrganizationEmployees([])
                setOrganizationSearchQuery('')
                setEmployeeSearchQuery('')
                loadOrganizationsForBulkAssign().then(() => {
                  setIsBulkAssignModalOpen(true)
                })
              }}
            >
              Групповое назначение
            </Button>
          )}
          <Button onClick={() => setIsCreateModalOpen(true)}>+ Создать курс</Button>
        </div>
      </div>

      {/* Search + Categories */}
      <div className="mb-6">
        <Input
          placeholder="Поиск по названию курса..."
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

      {/* Courses Grid */}
      {loading ? (
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      ) : error ? (
        <div className="text-center py-12 text-red-500">{error}</div>
      ) : filteredCourses.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          {searchQuery || selectedCategory !== 'all' ? 'Курсы не найдены' : 'Курсов пока нет'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              onDelete={handleDeleteCourse}
              onOpenAssignModal={handleOpenAssignModal}
              onViewDetail={(courseId) => navigate(`/sa/courses/${courseId}`)}
              onShowDetail={(course) => {
                setSelectedCourseDetail(course)
                setIsDetailModalOpen(true)
              }}
            />
          ))}
        </div>
      )}

      {/* Create Course Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false)
          setFormData({ title: '', category: '', customCategory: '', industry: '', customIndustry: '', description: '', status: 'draft' })
        }}
        title="Создать курс"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название курса"
            placeholder="Введите название..."
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Отрасль
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.industry}
              onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
            >
              <option value="">Выберите отрасль...</option>
              {industries.map((industry) => (
                <option key={industry} value={industry === 'Другое' ? 'custom' : industry}>
                  {industry}
                </option>
              ))}
            </select>
          </div>
          {formData.industry === 'custom' && (
            <Input
              label="Введите отрасль"
              placeholder="Введите название отрасли..."
              value={formData.customIndustry}
              onChange={(e) => setFormData({ ...formData, customIndustry: e.target.value })}
            />
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Категория курса
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              <option value="">Выберите категорию...</option>
              {inspectionCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
              <option value="custom">Другая категория</option>
            </select>
          </div>
          {formData.category === 'custom' && (
            <Input
              label="Введите категорию"
              placeholder="Введите название категории..."
              value={formData.customCategory}
              onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
            />
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Описание
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Введите описание курса..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Статус
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as 'published' | 'draft' })}
            >
              <option value="draft">Черновик</option>
              <option value="published">Опубликован</option>
            </select>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsCreateModalOpen(false)
              setFormData({ title: '', category: '', customCategory: '', industry: '', customIndustry: '', description: '', status: 'draft' })
            }}
            disabled={creating}
          >
            Отмена
          </Button>
          <Button onClick={handleCreateCourse} disabled={creating}>
            {creating ? 'Создание...' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Modal для назначения курса пользователям */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => {
          setIsAssignModalOpen(false)
          setSelectedCourseForAssign(null)
          setSelectedUserIds(new Set())
          setExpiresAt('')
          setIsExpiresEnabled(false)
        }}
        title={`Назначить курс: ${selectedCourseForAssign?.title || ''}`}
        size="lg"
      >
        {selectedCourseForAssign && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Выберите пользователей, которым нужно назначить этот курс:
            </p>

            {usersLoading ? (
              <div className="text-center py-8 text-gray-500">Загрузка пользователей...</div>
            ) : users.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Нет доступных пользователей
              </div>
            ) : (
              <div className="max-h-[400px] overflow-y-auto space-y-2 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedUserIds.has(user.id)
                        ? 'bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-500'
                        : 'bg-gray-50 dark:bg-gray-800 border-2 border-transparent hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                    onClick={() => toggleUserSelection(user.id)}
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {user.full_name || 'Без имени'}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {user.email}
                      </p>
                      {user.organization_id && (
                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                          Организация ID: {user.organization_id}
                        </p>
                      )}
                    </div>
                    <div className="ml-4">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.has(user.id)}
                        onChange={() => toggleUserSelection(user.id)}
                        className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="text-sm text-gray-600 dark:text-gray-400 pt-2">
              Выбрано: <strong>{selectedUserIds.size}</strong> из {users.length} пользователей
            </div>

            {/* Настройка времени истечения доступа */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
              <div className="flex items-center gap-3 mb-3">
                <input
                  type="checkbox"
                  id="enableExpires"
                  checked={isExpiresEnabled}
                  onChange={(e) => setIsExpiresEnabled(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="enableExpires" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Ограничить время доступа
                </label>
              </div>
              {isExpiresEnabled && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Дата и время истечения доступа
                  </label>
                  <input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    min={new Date().toISOString().slice(0, 16)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    После указанной даты доступ к курсу будет закрыт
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
              setIsAssignModalOpen(false)
              setSelectedCourseForAssign(null)
              setSelectedUserIds(new Set())
            }}
            disabled={assigning}
          >
            Отмена
          </Button>
          <Button
            onClick={handleAssignCourse}
            disabled={assigning || !selectedCourseForAssign}
          >
            {assigning ? 'Назначение...' : 'Назначить курс'}
          </Button>
        </ModalFooter>
      </Modal>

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
              {selectedCourseDetail.lessons_count !== undefined && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Количество уроков
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {selectedCourseDetail.lessons_count}
                  </p>
                </div>
              )}
              {selectedCourseDetail.duration_minutes !== undefined && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Длительность
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {selectedCourseDetail.duration_minutes} минут
                  </p>
                </div>
              )}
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
                navigate(`/sa/courses/${selectedCourseDetail.id}`)
              }}
            >
              Открыть курс
            </Button>
          )}
        </ModalFooter>
      </Modal>

      {/* Modal для группового назначения пользователя на выбранные курсы */}
      <Modal
        isOpen={isBulkAssignModalOpen}
        onClose={() => {
          setIsBulkAssignModalOpen(false)
          setSelectedUserForBulkAssign(null)
          setSelectedEmployeeIds(new Set())
          setSelectedCourseIdsForBulk(new Set())
          setSelectAllCourses(false)
          setBulkExpiresAt('')
          setIsBulkExpiresEnabled(false)
          setSelectedOrganization(null)
          setOrganizationEmployees([])
          setOrganizationSearchQuery('')
          setEmployeeSearchQuery('')
        }}
        title="Групповое назначение курсов"
        size="xl"
      >
        <div className="space-y-6">
          {/* Если организация не выбрана - показываем список компаний */}
          {!selectedOrganization ? (
            <div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
                  Выберите компанию
                </label>
                <Input
                  placeholder="Поиск по названию компании..."
                  value={organizationSearchQuery}
                  onChange={(e) => setOrganizationSearchQuery(e.target.value)}
                  className="mb-3"
                />
              </div>
              {loadingOrganizations ? (
                <div className="text-center py-8 text-gray-500">Загрузка компаний...</div>
              ) : organizations.filter(org => 
                org.name.toLowerCase().includes(organizationSearchQuery.toLowerCase()) ||
                (org.email && org.email.toLowerCase().includes(organizationSearchQuery.toLowerCase()))
              ).length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  {organizationSearchQuery ? 'Компании не найдены' : 'Нет доступных компаний'}
                </div>
              ) : (
                <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                  <div className="max-h-96 overflow-y-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Название
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Email
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            ИНН/БИН
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Статус
                          </th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Действие
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                        {organizations
                          .filter(org => 
                            org.name.toLowerCase().includes(organizationSearchQuery.toLowerCase()) ||
                            (org.email && org.email.toLowerCase().includes(organizationSearchQuery.toLowerCase()))
                          )
                          .map((org) => (
                            <tr
                              key={org.id}
                              className={`cursor-pointer transition-colors ${
                                selectedOrganization?.id === org.id
                                  ? 'bg-primary/10 dark:bg-primary/20'
                                  : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                              }`}
                              onClick={() => {
                                loadOrganizationsForBulkAssign()
                                handleSelectOrganization(org)
                              }}
                            >
                              <td className="px-4 py-3 whitespace-nowrap">
                                <p className="text-sm font-medium text-gray-900 dark:text-white">
                                  {org.name}
                                </p>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                  {org.email || '—'}
                                </p>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                  {org.bin || '—'}
                                </p>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <Badge
                                  variant={org.status === 'active' ? 'success' : 'warning'}
                                  size="sm"
                                >
                                  {org.status === 'active' ? 'Активна' : 'Приостановлена'}
                                </Badge>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">
                                <svg
                                  className="w-5 h-5 text-gray-400 inline-block"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 5l7 7-7 7"
                                  />
                                </svg>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Кнопка "Назад" */}
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedOrganization(null)
                    setOrganizationEmployees([])
                    setSelectedEmployeeIds(new Set())
                    setEmployeeSearchQuery('')
                  }}
                >
                  ← Назад к списку компаний
                </Button>
              </div>

              {/* Информация о компании */}
              <Card padding="md" className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                      {selectedOrganization.name}
                    </h3>
                    {selectedOrganization.email && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                        📧 {selectedOrganization.email}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <Badge
                      variant={selectedOrganization.status === 'active' ? 'success' : 'warning'}
                      size="md"
                    >
                      {selectedOrganization.status === 'active' ? 'Активна' : 'Приостановлена'}
                    </Badge>
                    {selectedOrganization.bin && (
                      <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                        ИНН/БИН: {selectedOrganization.bin}
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Выбор сотрудников */}
              <div>
                <div className="mb-3">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                    Выберите сотрудников ({organizationEmployees.length})
                  </label>
                </div>
                <Input
                  placeholder="Поиск сотрудника по имени или email..."
                  value={employeeSearchQuery}
                  onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                  className="mb-3"
                />
                {loadingEmployees ? (
                  <div className="text-center py-8 text-gray-500">Загрузка сотрудников...</div>
                ) : organizationEmployees.filter(emp => {
                  if (!employeeSearchQuery.trim()) return true
                  const query = employeeSearchQuery.toLowerCase()
                  return (
                    (emp.full_name || '').toLowerCase().includes(query) ||
                    (emp.email || '').toLowerCase().includes(query)
                  )
                }).length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    {employeeSearchQuery ? 'Сотрудники не найдены' : 'В этой компании пока нет сотрудников'}
                  </div>
                ) : (
                  <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                    <div className="max-h-64 overflow-y-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0">
                          <tr>
                            <th className="px-4 py-2 w-12">
                              <input
                                type="checkbox"
                                checked={selectedEmployeeIds.size === organizationEmployees.filter(emp => {
                                  if (!employeeSearchQuery.trim()) return true
                                  const query = employeeSearchQuery.toLowerCase()
                                  return (
                                    (emp.full_name || '').toLowerCase().includes(query) ||
                                    (emp.email || '').toLowerCase().includes(query)
                                  )
                                }).length && organizationEmployees.filter(emp => {
                                  if (!employeeSearchQuery.trim()) return true
                                  const query = employeeSearchQuery.toLowerCase()
                                  return (
                                    (emp.full_name || '').toLowerCase().includes(query) ||
                                    (emp.email || '').toLowerCase().includes(query)
                                  )
                                }).length > 0}
                                onChange={handleSelectAllEmployees}
                                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                              />
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Имя
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Email
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Роль
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Дата приёма
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                          {organizationEmployees
                            .filter(emp => {
                              if (!employeeSearchQuery.trim()) return true
                              const query = employeeSearchQuery.toLowerCase()
                              return (
                                (emp.full_name || '').toLowerCase().includes(query) ||
                                (emp.email || '').toLowerCase().includes(query)
                              )
                            })
                            .map((employee) => (
                              <tr
                                key={employee.id}
                                className={`cursor-pointer transition-colors ${
                                  selectedEmployeeIds.has(employee.id)
                                    ? 'bg-primary/10 dark:bg-primary/20'
                                    : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                                }`}
                                onClick={() => handleSelectEmployee(employee.id)}
                              >
                                <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={selectedEmployeeIds.has(employee.id)}
                                    onChange={() => handleSelectEmployee(employee.id)}
                                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                                    {employee.full_name || 'Без имени'}
                                  </p>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <p className="text-sm text-gray-600 dark:text-gray-400">
                                    {employee.email || '—'}
                                  </p>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <Badge
                                    variant={employee.role === 'org_admin' ? 'info' : 'neutral'}
                                    size="sm"
                                  >
                                    {employee.role === 'org_admin' ? 'Админ организации' : 'Сотрудник'}
                                  </Badge>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <p className="text-sm text-gray-600 dark:text-gray-400">
                                    {employee.hire_date
                                      ? new Date(employee.hire_date).toLocaleDateString('ru-RU')
                                      : '—'}
                                  </p>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {selectedEmployeeIds.size > 0 && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    Выбрано сотрудников: <span className="font-semibold">{selectedEmployeeIds.size}</span>
                  </p>
                )}
              </div>
            </>
          )}

          {/* Выбор курсов - показываем только если выбрана организация */}
          {selectedOrganization && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <div className="flex items-center justify-between mb-3">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                  Выберите курсы для назначения
                </label>
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectAllCourses}
                    onChange={handleSelectAllCoursesChange}
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary mr-2"
                  />
                  <span className="text-sm text-gray-600 dark:text-gray-400">Выбрать все</span>
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-96 overflow-y-auto">
                {courses.filter(c => c.status === 'published').map((course) => (
                  <Card
                    key={course.id}
                    padding="sm"
                    className={`cursor-pointer transition-all ${
                      selectedCourseIdsForBulk.has(course.id) || selectAllCourses
                        ? 'ring-2 ring-primary bg-primary/5'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-800 hover:shadow-md'
                    }`}
                  >
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCourseIdsForBulk.has(course.id) || selectAllCourses}
                        onChange={() => toggleCourseSelectionForBulk(course.id)}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary flex-shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1 line-clamp-2">
                          {course.title}
                        </p>
                        {course.category && (
                          <Badge variant="info" size="sm" className="mb-1">
                            {course.category}
                          </Badge>
                        )}
                        {course.industry && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            🏭 {course.industry}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2 text-xs text-gray-500 dark:text-gray-400">
                          {course.lessons_count !== undefined && (
                            <span>📚 {course.lessons_count} уроков</span>
                          )}
                          {course.duration_minutes !== undefined && (
                            <span>⏱️ {course.duration_minutes} мин</span>
                          )}
                        </div>
                      </div>
                    </label>
                  </Card>
                ))}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
                Выбрано курсов:{' '}
                <span className="font-semibold text-primary">
                  {selectAllCourses 
                    ? courses.filter(c => c.status === 'published').length 
                    : selectedCourseIdsForBulk.size}
                </span>
                {' '}из {courses.filter(c => c.status === 'published').length}
              </p>
            </div>
          )}

          {/* Информация о предварительном просмотре */}
          {selectedOrganization && (selectedEmployeeIds.size > 0 || selectedUserForBulkAssign) && (selectedCourseIdsForBulk.size > 0 || selectAllCourses) && (
            <div className="bg-primary/10 dark:bg-primary/20 rounded-lg p-4 border-l-4 border-primary">
              <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                📊 Предварительный просмотр назначения:
              </p>
              <div className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
                <p>
                  • Сотрудников: <span className="font-semibold text-primary">
                    {selectedEmployeeIds.size || (selectedUserForBulkAssign ? 1 : 0)}
                  </span>
                </p>
                <p>
                  • Курсов: <span className="font-semibold text-primary">
                    {selectAllCourses 
                      ? courses.filter(c => c.status === 'published').length 
                      : selectedCourseIdsForBulk.size}
                  </span>
                </p>
                <p>
                  • Всего назначений будет создано: <span className="font-semibold text-primary">
                    {(selectedEmployeeIds.size || (selectedUserForBulkAssign ? 1 : 0)) * 
                     (selectAllCourses 
                       ? courses.filter(c => c.status === 'published').length 
                       : selectedCourseIdsForBulk.size)}
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* Настройка времени истечения доступа */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <div className="flex items-center gap-3 mb-3">
              <input
                type="checkbox"
                id="enableBulkExpires"
                checked={isBulkExpiresEnabled}
                onChange={(e) => setIsBulkExpiresEnabled(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <label htmlFor="enableBulkExpires" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Ограничить время доступа
              </label>
            </div>
            {isBulkExpiresEnabled && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Дата и время истечения доступа
                </label>
                <input
                  type="datetime-local"
                  value={bulkExpiresAt}
                  onChange={(e) => setBulkExpiresAt(e.target.value)}
                  min={new Date().toISOString().slice(0, 16)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  После указанной даты доступ к курсам будет закрыт
                </p>
              </div>
            )}
          </div>
        </div>

        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsBulkAssignModalOpen(false)
              setSelectedUserForBulkAssign(null)
              setSelectedCourseIdsForBulk(new Set())
              setSelectAllCourses(false)
              setBulkExpiresAt('')
              setIsBulkExpiresEnabled(false)
            }}
            disabled={bulkAssigning}
          >
            Отмена
          </Button>
          <Button
            onClick={handleBulkAssignToAllCourses}
            disabled={
              bulkAssigning || 
              (!selectedOrganization) ||
              (selectedEmployeeIds.size === 0 && !selectedUserForBulkAssign) ||
              (selectedCourseIdsForBulk.size === 0 && !selectAllCourses)
            }
          >
            {bulkAssigning ? 'Назначение...' : 'Назначить курсы'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}

// Компонент карточки курса
function CourseCard({
  course,
  onDelete,
  onOpenAssignModal,
  onViewDetail,
  onShowDetail,
}: {
  course: Course
  onDelete: (id: string, title: string) => void
  onOpenAssignModal: (course: Course) => void
  onViewDetail: (courseId: string) => void
  onShowDetail: (course: Course) => void
}) {
  const [studentCount, setStudentCount] = useState<number | null>(null)

  useEffect(() => {
    async function loadStudentCount() {
      try {
        const assignments = await getAssignments({ course_id: course.id })
        setStudentCount(assignments?.length ?? 0)
      } catch {
        setStudentCount(0)
      }
    }
    loadStudentCount()
  }, [course.id])

  return (
    <Card padding="md" hover className="flex flex-col cursor-pointer" onClick={() => onShowDetail(course)}>
      <div className="flex-1">
        <div className="flex items-start justify-between mb-3">
          {course.category && (
            <Badge variant="info" size="sm">
              {course.category}
            </Badge>
          )}
          <Badge
            variant={course.status === 'published' ? 'success' : 'warning'}
            size="sm"
          >
            {course.status === 'published' ? 'Опубликован' : 'Черновик'}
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
        <div className="space-y-2 mb-4 text-sm text-gray-600 dark:text-gray-400">
          {course.lessons_count !== undefined && (
            <p>📚 {course.lessons_count} уроков</p>
          )}
          {course.duration_minutes !== undefined && (
            <p>⏱️ {course.duration_minutes} мин</p>
          )}
          <p>👥 {studentCount !== null ? studentCount : '...'} студентов</p>
        </div>
      </div>
      <div className="flex space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700" onClick={(e) => e.stopPropagation()}>
        <Button
          variant="primary"
          size="sm"
          className="flex-1"
          onClick={(e) => {
            e.stopPropagation()
            onViewDetail(course.id)
          }}
        >
          📖 Открыть
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()
            onOpenAssignModal(course)
          }}
        >
          👥 Назначить
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(course.id, course.title)
          }}
        >
          Удалить
        </Button>
      </div>
    </Card>
  )
}


