import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import Input from '@/shared/ui/Input'
import { CategoryPills } from '@/shared/ui/CategoryPills'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import type { CourseForTab, EmployeeForTab } from './coursesTypes'

export interface CoursesTabProps {
  courses: CourseForTab[]
  loading: boolean
  employees: EmployeeForTab[]
  onRefresh: () => Promise<void>
}

function getInitials(name: string | null | undefined) {
  if (!name) return '?'
  const parts = String(name).trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return String(name).substring(0, 2).toUpperCase()
}

export function CoursesTab({ courses, loading, employees, onRefresh }: CoursesTabProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false)
  const [isResponsibleModalOpen, setIsResponsibleModalOpen] = useState(false)
  const [selectedCourse, setSelectedCourse] = useState<CourseForTab | null>(null)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([])
  const [selectedResponsibleEmployeeId, setSelectedResponsibleEmployeeId] = useState<string | null>(null)
  const [responsibilityArea, setResponsibilityArea] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [settingResponsible, setSettingResponsible] = useState(false)

  const [isBulkAssignModalOpen, setIsBulkAssignModalOpen] = useState(false)
  const [selectedCourseIds, setSelectedCourseIds] = useState<Set<string>>(new Set())
  const [selectedEmployeeIdsForBulk, setSelectedEmployeeIdsForBulk] = useState<Set<string>>(new Set())
  const [selectAllCourses, setSelectAllCourses] = useState(false)
  const [bulkAssigning, setBulkAssigning] = useState(false)

  function handleOpenAssignModal(course: CourseForTab) {
    setSelectedCourse(course)
    setSelectedEmployeeIds([])
    setIsAssignModalOpen(true)
  }

  function handleOpenResponsibleModal(course: CourseForTab) {
    setSelectedCourse(course)
    setSelectedResponsibleEmployeeId(course.responsible_person_id || null)
    setResponsibilityArea('')
    setIsResponsibleModalOpen(true)
  }

  function toggleEmployeeSelection(id: string) {
    setSelectedEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  function handleSelectAllEmployees() {
    if (selectedEmployeeIds.length === employees.length && employees.length > 0) {
      setSelectedEmployeeIds([])
    } else {
      setSelectedEmployeeIds(employees.map((e) => e.id))
    }
  }

  async function handleAssignCourse() {
    if (!selectedCourse || selectedEmployeeIds.length === 0) return

    setAssigning(true)
    try {
      const assignments = selectedEmployeeIds.map((employeeId) => ({
        user_id: employeeId,
        course_id: selectedCourse.id,
      }))
      await apiClient.post('/functions/v1/assignments/bulk', { assignments })
      notify.success(`Курс назначен ${assignments.length} сотрудник(ам)`)
      setIsAssignModalOpen(false)
      setSelectedCourse(null)
      setSelectedEmployeeIds([])
      await onRefresh()
    } catch (err: unknown) {
      handleApiError(err, 'Ошибка назначения курса')
    } finally {
      setAssigning(false)
    }
  }

  async function handleSetResponsible() {
    if (!selectedCourse || !selectedResponsibleEmployeeId) return

    setSettingResponsible(true)
    try {
      await apiClient.patch(`/functions/v1/courses/${selectedCourse.id}`, {
        responsible_person_id: selectedResponsibleEmployeeId,
      })

      if (responsibilityArea.trim()) {
        try {
          await apiClient.patch(`/functions/v1/profiles/${selectedResponsibleEmployeeId}`, {
            responsibility_area: responsibilityArea.trim(),
          })
        } catch (profileErr) {
          console.warn('Error updating responsibility_area:', profileErr)
        }
      }
      notify.success('Ответственный назначен')

      setIsResponsibleModalOpen(false)
      setSelectedCourse(null)
      setSelectedResponsibleEmployeeId(null)
      setResponsibilityArea('')
      await onRefresh()
      notify.success('Ответственный сотрудник успешно назначен')
    } catch (err: unknown) {
      handleApiError(err, 'Ошибка назначения ответственного')
    } finally {
      setSettingResponsible(false)
    }
  }

  async function handleBulkAssignCourses() {
    const coursesToAssign = selectAllCourses
      ? courses.map((c) => c.id)
      : Array.from(selectedCourseIds)
    const employeeIdsArray = Array.from(selectedEmployeeIdsForBulk)

    if (coursesToAssign.length === 0) {
      notify.warn('Выберите хотя бы один курс')
      return
    }

    if (employeeIdsArray.length === 0) {
      notify.warn('Выберите хотя бы одного сотрудника')
      return
    }

    setBulkAssigning(true)
    try {
      const assignments: Array<{ user_id: string; course_id: string }> = []

      for (const courseId of coursesToAssign) {
        const courseIdString = typeof courseId === 'string' ? courseId : (courseId as { id?: string })?.id
        if (!courseIdString) {
          console.warn('Invalid courseId:', courseId)
          continue
        }
        for (const employeeId of employeeIdsArray) {
          assignments.push({ user_id: employeeId, course_id: courseIdString })
        }
      }

      await apiClient.post('/functions/v1/assignments/bulk', { assignments })
      notify.success(`Назначено: ${assignments.length}`)
      setIsBulkAssignModalOpen(false)
      setSelectedCourseIds(new Set())
      setSelectedEmployeeIdsForBulk(new Set())
      setSelectAllCourses(false)
      await onRefresh()
    } catch (err: unknown) {
      handleApiError(err, 'Ошибка массового назначения курсов')
    } finally {
      setBulkAssigning(false)
    }
  }

  function toggleCourseSelection(courseId: string) {
    setSelectedCourseIds((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(courseId)) newSet.delete(courseId)
      else newSet.add(courseId)
      setSelectAllCourses(false)
      return newSet
    })
  }

  function toggleEmployeeSelectionForBulk(employeeId: string) {
    setSelectedEmployeeIdsForBulk((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(employeeId)) newSet.delete(employeeId)
      else newSet.add(employeeId)
      return newSet
    })
  }

  function handleSelectAllEmployeesForBulk() {
    if (selectedEmployeeIdsForBulk.size === employees.length) {
      setSelectedEmployeeIdsForBulk(new Set())
    } else {
      setSelectedEmployeeIdsForBulk(new Set(employees.map((e) => e.id)))
    }
  }

  function handleSelectAllCoursesChange() {
    if (selectAllCourses) {
      setSelectedCourseIds(new Set())
      setSelectAllCourses(false)
    } else {
      setSelectedCourseIds(new Set(courses.map((c) => c.id)))
      setSelectAllCourses(true)
    }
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Курсы</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Управление курсами и назначение сотрудников
          </p>
        </div>
      </div>

      {!loading && courses.length > 0 && (
        <div className="mb-4">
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

      <div className="mb-4 flex items-center justify-between">
        <div>
          {!loading && (
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Доступно курсов: <span className="font-semibold text-primary">{filteredCourses.length}</span>
              {filteredCourses.length !== courses.length && ` (из ${courses.length})`}
            </p>
          )}
        </div>
        {!loading && courses.length > 0 && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setSelectedCourseIds(new Set())
              setSelectedEmployeeIdsForBulk(new Set())
              setSelectAllCourses(false)
              setIsBulkAssignModalOpen(true)
            }}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Массовое назначение
          </Button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4" />
          <p>Загрузка курсов...</p>
        </div>
      ) : courses.length === 0 ? (
        <Card padding="lg" className="text-center">
          <div className="py-12">
            <svg
              className="w-16 h-16 mx-auto text-gray-400 dark:text-gray-500 mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
              />
            </svg>
            <p className="text-gray-500 dark:text-gray-400 mb-2 text-lg font-medium">
              Нет доступных курсов
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-500">
              Обратитесь к администратору для получения доступа к курсам
            </p>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => (
              <Card
                key={course.id}
                padding="lg"
                className="hover:shadow-xl transition-all hover:scale-[1.02] border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
              >
                <div className="mb-4">
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white mb-2">
                    {course.title}
                  </h3>
                  {course.category && (
                    <Badge variant="info" size="sm" className="mb-2">
                      {course.category}
                    </Badge>
                  )}
                  {course.description && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                      {course.description}
                    </p>
                  )}
                </div>

                {course.responsible_person && (
                  <div className="mb-4 pb-4 border-b border-gray-200 dark:border-gray-700">
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      <span className="font-medium">Ответственный:</span>{' '}
                      {course.responsible_person.full_name || course.responsible_person.email}
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={() => navigate(`/org/courses/${course.id}`)}
                  >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                    Просмотреть курс
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleOpenAssignModal(course)}
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                      Назначить
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenResponsibleModal(course)}
                      className="text-primary hover:text-primary/80"
                      title="Назначить ответственного"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title={`Назначить сотрудников на курс: ${selectedCourse?.title || ''}`}
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Выберите сотрудников, которым нужно назначить этот курс:
          </p>

          {employees.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
              В вашей организации нет сотрудников
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between mb-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSelectAllEmployees}
                  className="text-sm"
                >
                  {selectedEmployeeIds.length === employees.length && employees.length > 0
                    ? 'Снять выбор'
                    : 'Выбрать всех'}
                </Button>
                {selectedEmployeeIds.length > 0 && (
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    Выбрано: {selectedEmployeeIds.length}
                  </span>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2">
                {employees.map((employee) => (
                  <label
                    key={employee.id}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEmployeeIds.includes(employee.id)}
                      onChange={() => toggleEmployeeSelection(employee.id)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 dark:from-primary/30 dark:to-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                      {getInitials(employee.full_name ?? employee.email)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {employee.full_name || 'Без имени'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {employee.email}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={() => setIsAssignModalOpen(false)} disabled={assigning}>
            Отмена
          </Button>
          <Button
            onClick={handleAssignCourse}
            disabled={assigning || selectedEmployeeIds.length === 0}
          >
            {assigning ? 'Назначаем...' : 'Назначить'}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={isBulkAssignModalOpen}
        onClose={() => {
          setIsBulkAssignModalOpen(false)
          setSelectedCourseIds(new Set())
          setSelectedEmployeeIdsForBulk(new Set())
          setSelectAllCourses(false)
        }}
        title="Массовое назначение курсов"
        size="lg"
      >
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                Выберите курсы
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
            <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2">
              {courses.map((course) => (
                <label
                  key={course.id}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedCourseIds.has(course.id) || selectAllCourses}
                    onChange={() => toggleCourseSelection(course.id)}
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {course.title}
                    </p>
                    {course.category && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">{course.category}</p>
                    )}
                  </div>
                </label>
              ))}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Выбрано курсов:{' '}
              <span className="font-semibold">
                {selectAllCourses ? courses.length : selectedCourseIds.size}
              </span>
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                Выберите сотрудников
              </label>
              <button
                type="button"
                onClick={handleSelectAllEmployeesForBulk}
                className="text-sm text-primary hover:text-primary/80"
              >
                {selectedEmployeeIdsForBulk.size === employees.length
                  ? 'Снять выделение'
                  : 'Выбрать всех'}
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2">
              {employees.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                  Нет доступных сотрудников
                </p>
              ) : (
                employees.map((employee) => (
                  <label
                    key={employee.id}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEmployeeIdsForBulk.has(employee.id)}
                      onChange={() => toggleEmployeeSelectionForBulk(employee.id)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 dark:from-primary/30 dark:to-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                      {getInitials(employee.full_name ?? employee.email)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {employee.full_name || 'Без имени'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {employee.email}
                      </p>
                    </div>
                  </label>
                ))
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Выбрано сотрудников:{' '}
              <span className="font-semibold">{selectedEmployeeIdsForBulk.size}</span>
            </p>
          </div>

          {(selectedCourseIds.size > 0 || selectAllCourses) && selectedEmployeeIdsForBulk.size > 0 && (
            <div className="bg-primary/10 dark:bg-primary/20 rounded-lg p-3">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Будет создано:{' '}
                <span className="font-semibold text-primary">
                  {(selectAllCourses ? courses.length : selectedCourseIds.size) *
                    selectedEmployeeIdsForBulk.size}
                </span>{' '}
                назначений
              </p>
            </div>
          )}
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsBulkAssignModalOpen(false)
              setSelectedCourseIds(new Set())
              setSelectedEmployeeIdsForBulk(new Set())
              setSelectAllCourses(false)
            }}
            disabled={bulkAssigning}
          >
            Отмена
          </Button>
          <Button
            onClick={handleBulkAssignCourses}
            disabled={
              bulkAssigning ||
              (selectedCourseIds.size === 0 && !selectAllCourses) ||
              selectedEmployeeIdsForBulk.size === 0
            }
          >
            {bulkAssigning
              ? 'Назначаем...'
              : `Назначить (${(selectAllCourses ? courses.length : selectedCourseIds.size) * selectedEmployeeIdsForBulk.size})`}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={isResponsibleModalOpen}
        onClose={() => setIsResponsibleModalOpen(false)}
        title={`Назначить ответственного за курс: ${selectedCourse?.title || ''}`}
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Выберите сотрудника, который будет ответственным за этот курс:
          </p>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
              Ответственный сотрудник
            </label>
            <select
              value={selectedResponsibleEmployeeId || ''}
              onChange={(e) => setSelectedResponsibleEmployeeId(e.target.value || null)}
              className="w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm"
            >
              <option value="">Не назначен</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name || employee.email || 'Без имени'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
              Область ответственности
            </label>
            <Input
              type="text"
              value={responsibilityArea}
              onChange={(e) => setResponsibilityArea(e.target.value)}
              placeholder="Например: Пожарная безопасность, Охрана труда и т.д."
              className="w-full"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Укажите, за какую часть/категорию отвечает этот сотрудник
            </p>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsResponsibleModalOpen(false)}
            disabled={settingResponsible}
          >
            Отмена
          </Button>
          <Button
            onClick={handleSetResponsible}
            disabled={settingResponsible || !selectedResponsibleEmployeeId}
          >
            {settingResponsible ? 'Сохраняем...' : 'Сохранить'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
