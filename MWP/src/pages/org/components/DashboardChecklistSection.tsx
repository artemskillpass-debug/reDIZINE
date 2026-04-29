import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Input from '@/shared/ui/Input'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import BuildingSafetyCalculator from '../BuildingSafetyCalculator'
import {
  OBJECT_TYPE_LABELS,
  OBJECT_TYPE_VALUES,
  JOURNALS_BY_OBJECT_TYPE,
  isObjectType,
} from '@/shared/config/objectType'


export interface DashboardChecklistSectionProps {
  data: CheckUpData | null
  loading: boolean
  error: string | null
  organizationId: string | null
  onRefresh: () => Promise<void>
}

export interface CheckUpData {
  organization: {
    name?: string | null
    description?: string | null
    industry?: string | null
    address?: string | null
    phone?: string | null
    email?: string | null
    website?: string | null
    contact_person?: string | null
    object_type?: string | null
    object_type_updated_at?: string | null
  } | null
  courses: CheckUpCourseItem[]
  organizationInfo: {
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
}

export interface CheckUpCourseItem {
  course_id: string
  course: { title: string; category?: string | null }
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

function ObjectTypeBlock({
  organizationId,
  objectType,
  onSaved,
}: {
  organizationId: string | null
  objectType: string | null
  onSaved: () => Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const value = objectType && isObjectType(objectType) ? objectType : ''

  async function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const newValue = e.target.value
    if (!organizationId) return
    const typedValue = newValue === '' ? null : newValue
    if (typedValue !== null && !isObjectType(typedValue)) return

    setSaving(true)
    setSaveError(null)
    try {
      await apiClient.patch(`/functions/v1/organizations/${organizationId}`, {
        object_type: typedValue,
        object_type_updated_at: new Date().toISOString(),
      })
      await onSaved()
    } catch (err) {
      handleApiError(err, 'Не удалось сохранить тип объекта')
      setSaveError(err instanceof Error ? err.message : 'Не удалось сохранить тип объекта')
    } finally {
      setSaving(false)
    }
  }

  const recommendedJournals = value && isObjectType(value) ? JOURNALS_BY_OBJECT_TYPE[value] : []

  return (
    <Card>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">Тип объекта</h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
        Тип объекта влияет на перечень обязательных журналов и периодичность инструктажей
      </p>
      <div className="max-w-md">
        <label htmlFor="object-type-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Выберите тип объекта
        </label>
        <select
          id="object-type-select"
          value={value}
          onChange={handleChange}
          disabled={saving || !organizationId}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary disabled:opacity-50"
        >
          <option value="">— Не выбрано —</option>
          {OBJECT_TYPE_VALUES.map((key) => (
            <option key={key} value={key}>
              {OBJECT_TYPE_LABELS[key]}
            </option>
          ))}
        </select>
        {saving && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Сохранение...</p>}
        {saveError && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{saveError}</p>}
      </div>
      {recommendedJournals.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Рекомендуемые журналы</h4>
          <ul className="space-y-1.5">
            {recommendedJournals.map((j) => (
              <li key={j.key} className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
                <span className="text-primary">•</span>
                {j.title}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

export default function DashboardChecklistSection({ data, loading, error, organizationId, onRefresh }: DashboardChecklistSectionProps) {
  const [isOrgEditModalOpen, setIsOrgEditModalOpen] = useState(false)
  const [courseFilter, setCourseFilter] = useState<'all' | 'required' | 'available' | 'assigned' | 'completed' | 'in_progress' | 'not_started'>('all')
  const [courseSort, setCourseSort] = useState<'title' | 'priority' | 'deadline' | 'completion'>('priority')
  const [searchQuery, setSearchQuery] = useState('')
  const [saving, setSaving] = useState(false)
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
    if (data?.organization) {
      setOrgFormData({
        name: data.organization.name || '',
        description: data.organization.description || '',
        industry: data.organization.industry || '',
        address: data.organization.address || '',
        phone: data.organization.phone || '',
        email: data.organization.email || '',
        website: data.organization.website || '',
        contact_person: data.organization.contact_person || '',
      })
    }
  }, [data])


  async function handleSaveOrganization() {
    if (!organizationId) return

    setSaving(true)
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

      await onRefresh()
      setIsOrgEditModalOpen(false)
    } catch (err: unknown) {
      handleApiError(err, 'Не удалось сохранить данные организации')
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

  if (loading) {
    return (
      <div className="text-center py-12 text-gray-500 dark:text-gray-400">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
        <p>Загрузка данных...</p>
      </div>
    )
  }

  if (error) {
    return (
      <Card padding="lg">
        <div className="text-red-600 dark:text-red-400">{error}</div>
        <Button onClick={onRefresh} className="mt-4">
          Попробовать снова
        </Button>
      </Card>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-12 text-gray-500 dark:text-gray-400">
        Нет данных для отображения
      </div>
    )
  }

  const { organization, courses, organizationInfo } = data

  const filteredAndSortedCourses = courses
    .filter((course: any) => {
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
    .sort((a: any, b: any) => {
      switch (courseSort) {
        case 'title':
          return a.course.title.localeCompare(b.course.title)
        case 'priority':
          const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2, null: 3 }
          const aPriority = priorityOrder[a.priority || 'null'] ?? 3
          const bPriority = priorityOrder[b.priority || 'null'] ?? 3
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Чек Лист</h2>
          <p className="text-gray-600 dark:text-gray-400">
            Проверка готовности организации к прохождению проверок
          </p>
        </div>
        <Button onClick={() => setIsOrgEditModalOpen(true)}>
          Редактировать организацию
        </Button>
      </div>

      {/* Информация об организации */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Название</div>
            <div className="text-lg font-semibold text-gray-900 dark:text-white">
              {organization?.name || '—'}
            </div>
          </div>
          {organization?.industry && (
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Отрасль</div>
              <div className="text-lg text-gray-900 dark:text-white">
                {organization.industry}
              </div>
            </div>
          )}
          {organization?.contact_person && (
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Контактное лицо</div>
              <div className="text-lg text-gray-900 dark:text-white">
                {organization.contact_person}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Тип объекта */}
      <ObjectTypeBlock
        organizationId={organizationId}
        objectType={organization?.object_type ?? null}
        onSaved={onRefresh}
      />

      {/* Калькулятор безопасности */}
      {organizationId && (
        <BuildingSafetyCalculator organizationId={organizationId} />
      )}

      {/* Предупреждение о готовности */}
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
              <div className="text-sm text-red-700 dark:text-red-300">
                <strong>Готовность:</strong> {organizationInfo.readiness_score}%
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

      {/* Статистика */}
      <div className="grid grid-cols-1 gap-4">
        <Card className={`bg-gradient-to-br ${organizationInfo.is_ready_for_inspection ? 'from-emerald-500 to-emerald-600' : 'from-primary to-primary-dark'}`}>
          <div className="text-sm text-white/80 mb-1">Готовность к проверкам</div>
          <div className="text-3xl font-bold text-white">
            {organizationInfo.readiness_score}%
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
            {(['all', 'required', 'available', 'assigned', 'completed', 'in_progress', 'not_started'] as const).map((filter) => (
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
              onChange={(e) => setCourseSort(e.target.value as 'title' | 'priority' | 'deadline' | 'completion')}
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
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Курс</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Обязательный</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Приоритет</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Срок</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Назначено</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Завершено</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Прогресс</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredAndSortedCourses.map((course: any) => (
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
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Описание</label>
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

