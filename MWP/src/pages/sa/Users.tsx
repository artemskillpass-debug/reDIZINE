import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { PasswordStrengthMeter } from '@/shared/ui/PasswordStrengthMeter'
import {
  passwordPolicyHint,
  validatePasswordPolicy,
} from '@/shared/lib/passwordPolicy'
import { saFetchMyUsers, saDeleteUser, type UserProfile } from '@/shared/api/users'
import { adminCreateUserWithCourses } from '@/shared/api/usersApi'
import { getCompanies, getCoursesList } from '@/shared/api/backendReads'

type Company = { id: string; name: string }

export default function SuperAdminUsers() {
  const [searchQuery, setSearchQuery] = useState('')
  const [users, setUsers] = useState<UserProfile[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [createUserStep, setCreateUserStep] = useState<1 | 2>(1)
  const [publishedCourses, setPublishedCourses] = useState<Array<{ id: string; title: string }>>([])
  const [courseSearchQuery, setCourseSearchQuery] = useState('')
  const [selectedCourseIds, setSelectedCourseIds] = useState<Set<string>>(new Set())
  const [isLimitAccessEnabled, setIsLimitAccessEnabled] = useState(false)
  const [limitAccessUntil, setLimitAccessUntil] = useState('')
  const [coursesLoading, setCoursesLoading] = useState(false)
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [userFormData, setUserFormData] = useState({
    email: '',
    full_name: '',
    password: '',
  })

  // Загрузка пользователей и компаний
  useEffect(() => {
    loadData()
  }, [])

  // Загрузка опубликованных курсов при открытии шага 2 мастера создания пользователя
  useEffect(() => {
    if (!isCreateModalOpen || createUserStep !== 2) return
    setCoursesLoading(true)
    getCoursesList({ status: 'published' })
      .then((items) => {
        const sorted = [...items].sort((a, b) =>
          (a.title ?? '').localeCompare(b.title ?? '', 'ru'),
        )
        setPublishedCourses(
          sorted.map((c) => ({ id: c.id, title: c.title ?? '' })),
        )
      })
      .catch((err) => {
        console.error('[SA/Users] getCoursesList error:', err)
        setPublishedCourses([])
      })
      .finally(() => setCoursesLoading(false))
  }, [isCreateModalOpen, createUserStep])

  const loadData = async () => {
    setLoading(true)
    try {
      const [usersData, companiesData] = await Promise.all([
        saFetchMyUsers(),
        getCompanies(),
      ])

      setUsers(usersData)
      const sortedCompanies = [...companiesData].sort((a, b) =>
        (a.name ?? '').localeCompare(b.name ?? '', 'ru'),
      )
      setCompanies(
        sortedCompanies.map<Company>((c) => ({ id: c.id, name: c.name ?? '' })),
      )
    } catch (error) {
      console.error('[SuperAdminUsers] loadData error:', error)
    } finally {
      setLoading(false)
    }
  }

  const getCompanyName = (companyId: string | null): string => {
    if (!companyId) return '—'
    const company = companies.find(c => c.id === companyId)
    return company?.name || companyId
  }

  const filteredUsers = users.filter(user => {
    const searchLower = searchQuery.toLowerCase()
    const name = (user.full_name || '').toLowerCase()
    const email = (user.email || '').toLowerCase()
    const company = getCompanyName(user.organization_id).toLowerCase()
    
    return name.includes(searchLower) || 
           email.includes(searchLower) || 
           company.includes(searchLower)
  })

  const onDelete = async (user: UserProfile) => {
    setDeletingId(user.id)
    try {
      await saDeleteUser(user.id)
      await loadData() // Перезагрузить список
    } catch (e: any) {
      alert(e.message ?? 'Ошибка удаления')
    } finally {
      setDeletingId(null)
    }
  }

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) => {
      if (prev.includes(userId)) {
        return prev.filter((id) => id !== userId)
      }
      return [...prev, userId]
    })
  }

  const handleSelectAll = () => {
    if (selectedUserIds.length === filteredUsers.length && filteredUsers.length > 0) {
      setSelectedUserIds([])
    } else {
      setSelectedUserIds(filteredUsers.map((user) => user.id))
    }
  }

  const handleBulkDelete = async () => {
    if (selectedUserIds.length === 0) return

    setBulkDeleting(true)
    const totalCount = selectedUserIds.length
    let successCount = 0
    let failureCount = 0
    const errors: string[] = []

    try {
      for (const id of selectedUserIds) {
        try {
          await saDeleteUser(id)
          successCount++
        } catch (err: any) {
          console.error(`Error deleting user ${id}:`, err)
          failureCount++
          const user = users.find((u) => u.id === id)
          const userName = user?.full_name || user?.email || id
          errors.push(`${userName}: ${err?.message || 'Неизвестная ошибка'}`)
        }
      }

      await loadData()
      setSelectedUserIds([])
      setIsBulkDeleteModalOpen(false)

      if (successCount === totalCount) {
        alert(`Успешно удалено пользователей: ${successCount}`)
      } else if (successCount > 0) {
        alert(
          `Удалено: ${successCount} из ${totalCount}. Ошибки: ${failureCount}\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? `\n... и еще ${errors.length - 5} ошибок` : ''}`
        )
      } else {
        alert(
          `Не удалось удалить ни одного пользователя.\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? `\n... и еще ${errors.length - 5} ошибок` : ''}`
        )
      }
    } catch (err: any) {
      console.error('Error in bulk delete:', err)
      alert(`Ошибка при массовом удалении: ${err?.message || 'Неизвестная ошибка'}`)
    } finally {
      setBulkDeleting(false)
    }
  }

  const getRoleBadge = (role: string | null) => {
    switch (role) {
      case 'super_admin':
        return <Badge variant="error" size="sm">Super Admin</Badge>
      case 'org_admin':
        return <Badge variant="info" size="sm">Org Admin</Badge>
      case 'employee':
        return <Badge variant="neutral" size="sm">Employee</Badge>
      default:
        return <Badge variant="warning" size="sm">Pending</Badge>
    }
  }

  // Генерация пароля (12 символов: буквы верхнего/нижнего регистра + специальные символы)
  function generatePassword(): string {
    const lowercase = "abcdefghijklmnopqrstuvwxyz"
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const special = "!@#$%^&*()_+-=[]{}|;:,.<>?"
    const allChars = lowercase + uppercase + special
    
    let password = ""
    
    // Гарантируем наличие хотя бы одного символа каждого типа
    password += lowercase[Math.floor(Math.random() * lowercase.length)]
    password += uppercase[Math.floor(Math.random() * uppercase.length)]
    password += special[Math.floor(Math.random() * special.length)]
    
    // Заполняем остальные 9 символов случайными символами из всех наборов
    for (let i = 0; i < 9; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)]
    }
    
    // Перемешиваем символы для случайного порядка
    return password
      .split("")
      .sort(() => Math.random() - 0.5)
      .join("")
  }

  // Шаг 1: переход к шагу 2 (назначение курсов)
  function handleCreateUserNext() {
    if (!userFormData.email.trim() || !userFormData.password.trim()) {
      alert("Введите email и пароль")
      return
    }
    const passwordCheck = validatePasswordPolicy(userFormData.password)
    if (!passwordCheck.valid) {
      alert(passwordPolicyHint())
      return
    }
    setCreateUserStep(2)
  }

  // Шаг 2: создание пользователя с курсами через Edge Function
  async function handleCreateUser() {
    if (!userFormData.email.trim() || !userFormData.password.trim()) {
      alert("Введите email и пароль")
      return
    }
    const passwordCheck = validatePasswordPolicy(userFormData.password)
    if (!passwordCheck.valid) {
      alert(passwordPolicyHint())
      return
    }
    if (isLimitAccessEnabled && !limitAccessUntil.trim()) {
      alert("Укажите дату и время истечения доступа")
      return
    }

    setCreating(true)
    try {
      const data = await adminCreateUserWithCourses({
        email: userFormData.email.trim(),
        full_name: userFormData.full_name.trim() || null,
        password: userFormData.password.trim(),
        course_ids: Array.from(selectedCourseIds),
        limit_access: isLimitAccessEnabled,
        access_until:
          isLimitAccessEnabled && limitAccessUntil
            ? new Date(limitAccessUntil).toISOString()
            : null,
      })

      if (data && data.ok === false) {
        const errorMsg = data.error || "Неизвестная ошибка"
        alert(`Ошибка создания пользователя: ${errorMsg}`)
        return
      }

      if (data?.ok) {
        setIsCreateModalOpen(false)
        setCreateUserStep(1)
        setUserFormData({ email: "", full_name: "", password: "" })
        setShowPassword(false)
        setSelectedCourseIds(new Set())
        setCourseSearchQuery("")
        setIsLimitAccessEnabled(false)
        setLimitAccessUntil("")
        await loadData()
        alert("Пользователь успешно создан")
      } else {
        alert("Неизвестный ответ от сервера")
      }
    } catch (err: any) {
      console.error("Error creating user:", err)
      alert(`Ошибка создания пользователя: ${err?.message || "Неизвестная ошибка"}`)
    } finally {
      setCreating(false)
    }
  }

  function resetCreateModal() {
    setIsCreateModalOpen(false)
    setCreateUserStep(1)
    setUserFormData({ email: "", full_name: "", password: "" })
    setShowPassword(false)
    setSelectedCourseIds(new Set())
    setCourseSearchQuery("")
    setIsLimitAccessEnabled(false)
    setLimitAccessUntil("")
  }

  const filteredCreateCourses = publishedCourses.filter(
    (c) =>
      !courseSearchQuery.trim() ||
      c.title.toLowerCase().includes(courseSearchQuery.trim().toLowerCase())
  )

  const toggleCourseSelection = (courseId: string) => {
    setSelectedCourseIds((prev) => {
      const next = new Set(prev)
      if (next.has(courseId)) next.delete(courseId)
      else next.add(courseId)
      return next
    })
  }

  return (
    <div className="w-full max-w-full p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="h2 mb-2">Пользователи</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Управление пользователями, созданными вами
          </p>
        </div>
        <div className="flex gap-2">
          {selectedUserIds.length > 0 && (
            <Button
              variant="outline"
              onClick={() => setIsBulkDeleteModalOpen(true)}
              disabled={bulkDeleting}
              className="bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 border-red-300 dark:border-red-700"
            >
              {bulkDeleting ? 'Удаление...' : `Удалить выбранные (${selectedUserIds.length})`}
            </Button>
          )}
          <Button onClick={() => setIsCreateModalOpen(true)}>
            + Создать пользователя
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6">
        <Input
          placeholder="Поиск по имени, email или организации..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value)
            // Сбрасываем выбор при изменении поиска
            setSelectedUserIds([])
          }}
        />
      </div>

      {/* Users Table */}
      <Card padding="none" className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-600 dark:text-gray-400">
            Загрузка...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-gray-600 dark:text-gray-400">
            {searchQuery ? 'Ничего не найдено' : 'Вы ещё не создали ни одного пользователя'}
          </div>
        ) : (
          <div className="min-w-0">
            <table className="w-full table-fixed">
              <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="w-[4%] min-w-[48px] px-4 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    <input
                      type="checkbox"
                      checked={selectedUserIds.length === filteredUsers.length && filteredUsers.length > 0}
                      onChange={handleSelectAll}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                      aria-label="Выбрать всех"
                    />
                  </th>
                  <th className="w-[16%] min-w-0 px-2 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Имя
                  </th>
                  <th className="w-[20%] min-w-0 px-2 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="w-[18%] min-w-0 px-2 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Организация
                  </th>
                  <th className="w-[11%] px-2 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Роль
                  </th>
                  <th className="w-[10%] px-2 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Создан
                  </th>
                  <th className="w-[14%] px-4 py-4 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredUsers.map((user) => (
                  <tr 
                    key={user.id} 
                    className={`hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                      selectedUserIds.includes(user.id)
                        ? 'bg-primary/5 dark:bg-primary/10'
                        : ''
                    }`}
                  >
                    <td className="px-4 py-4">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(user.id)}
                        onChange={() => toggleUserSelection(user.id)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                        aria-label={`Выбрать пользователя ${user.full_name || user.email}`}
                      />
                    </td>
                    <td className="min-w-0 px-2 py-4">
                      <p className="truncate text-sm font-medium text-gray-900 dark:text-white" title={user.full_name || '—'}>
                        {user.full_name || '—'}
                      </p>
                    </td>
                    <td className="min-w-0 px-2 py-4">
                      <p className="truncate text-sm text-gray-600 dark:text-gray-400 max-w-[220px]" title={user.email || '—'}>
                        {user.email || '—'}
                      </p>
                    </td>
                    <td className="min-w-0 px-2 py-4">
                      <p className="truncate text-sm text-gray-600 dark:text-gray-400" title={getCompanyName(user.organization_id)}>
                        {getCompanyName(user.organization_id)}
                      </p>
                    </td>
                    <td className="px-2 py-4">
                      {getRoleBadge(user.role)}
                    </td>
                    <td className="px-2 py-4">
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {user.created_at 
                          ? new Date(user.created_at).toLocaleDateString('ru-RU')
                          : '—'}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => onDelete(user)}
                          disabled={deletingId === user.id}
                        >
                          {deletingId === user.id ? 'Удаление...' : 'Удалить'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create User Modal — 2-шаговый wizard */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={resetCreateModal}
        title="Создать пользователя"
        size={createUserStep === 2 ? "lg" : "md"}
      >
        {createUserStep === 1 ? (
          <>
            <div className="space-y-4">
              <Input
                label="Email"
                type="email"
                placeholder="user@example.com"
                value={userFormData.email}
                onChange={(e) =>
                  setUserFormData({ ...userFormData, email: e.target.value })
                }
                required
              />
              <Input
                label="Имя"
                placeholder="Иван Иванов"
                value={userFormData.full_name}
                onChange={(e) =>
                  setUserFormData({ ...userFormData, full_name: e.target.value })
                }
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Пароль <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="Надёжный пароль"
                      value={userFormData.password}
                      onChange={(e) =>
                        setUserFormData({ ...userFormData, password: e.target.value })
                      }
                      required
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 focus:outline-none"
                      title={showPassword ? "Скрыть пароль" : "Показать пароль"}
                    >
                      {showPassword ? (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                        </svg>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const newPassword = generatePassword()
                      setUserFormData({ ...userFormData, password: newPassword })
                    }}
                    className="whitespace-nowrap"
                    title="Сгенерировать пароль"
                  >
                    🔑 Сгенерировать
                  </Button>
                </div>
                <PasswordStrengthMeter password={userFormData.password} />
              </div>
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  ℹ️ Пользователь будет создан с ролью <strong>Сотрудник</strong> без привязки к организации.
                  На следующем шаге можно назначить курсы и ограничить время доступа.
                </p>
              </div>
            </div>
            <ModalFooter>
              <Button variant="ghost" onClick={resetCreateModal}>
                Отмена
              </Button>
              <Button onClick={handleCreateUserNext}>
                Далее
              </Button>
            </ModalFooter>
          </>
        ) : (
          <>
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Назначьте курсы пользователю <strong>{userFormData.email}</strong>. Можно не выбирать ни одного — курсы можно назначить позже.
              </p>
              <Input
                placeholder="Поиск по названию курса..."
                value={courseSearchQuery}
                onChange={(e) => setCourseSearchQuery(e.target.value)}
              />
              <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-md p-2 space-y-1">
                {coursesLoading ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 py-2">Загрузка курсов...</p>
                ) : filteredCreateCourses.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 py-2">
                    {publishedCourses.length === 0 ? "Нет опубликованных курсов" : "Нет курсов по запросу"}
                  </p>
                ) : (
                  filteredCreateCourses.map((course) => (
                    <label
                      key={course.id}
                      className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedCourseIds.has(course.id)}
                        onChange={() => toggleCourseSelection(course.id)}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-900 dark:text-white">{course.title}</span>
                    </label>
                  ))
                )}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Выбрано: <strong>{selectedCourseIds.size}</strong> из {publishedCourses.length} курсов
              </div>
              <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
                <div className="flex items-center gap-3 mb-3">
                  <input
                    type="checkbox"
                    id="createUserLimitAccess"
                    checked={isLimitAccessEnabled}
                    onChange={(e) => setIsLimitAccessEnabled(e.target.checked)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="createUserLimitAccess" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Ограничить время доступа
                  </label>
                </div>
                {isLimitAccessEnabled && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Дата и время истечения доступа
                    </label>
                    <input
                      type="datetime-local"
                      value={limitAccessUntil}
                      onChange={(e) => setLimitAccessUntil(e.target.value)}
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
                onClick={() => setCreateUserStep(1)}
                disabled={creating}
              >
                Назад
              </Button>
              <Button onClick={handleCreateUser} disabled={creating}>
                {creating ? "Создание..." : "Создать пользователя"}
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>

      {/* Bulk Delete Confirmation Modal */}
      <Modal
        isOpen={isBulkDeleteModalOpen}
        onClose={() => setIsBulkDeleteModalOpen(false)}
        title="Подтверждение удаления"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-gray-700 dark:text-gray-300">
            Вы уверены, что хотите удалить <strong>{selectedUserIds.length}</strong> пользователей?
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Это действие нельзя отменить. Все выбранные пользователи будут удалены безвозвратно.
          </p>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsBulkDeleteModalOpen(false)}
            disabled={bulkDeleting}
          >
            Отмена
          </Button>
          <Button
            onClick={handleBulkDelete}
            disabled={bulkDeleting}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {bulkDeleting ? 'Удаление...' : 'Удалить'}
          </Button>
        </ModalFooter>
      </Modal>

    </div>
  )
}


