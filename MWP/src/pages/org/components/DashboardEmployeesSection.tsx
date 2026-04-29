import { useState, useEffect, FC } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Input from '@/shared/ui/Input'
import { PasswordStrengthMeter } from '@/shared/ui/PasswordStrengthMeter'
import {
  passwordPolicyHint,
  validatePasswordPolicy,
} from '@/shared/lib/passwordPolicy'
import ConfirmCard from '@/shared/ui/ConfirmCard'
import * as XLSX from 'xlsx'
import {
  adminDeleteUser,
  adminDeleteUsers,
  orgCreateEmployee,
  orgImportEmployees,
} from '@/shared/api/usersApi'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'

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

export type EmployeeItem = {
  id: string
  full_name?: string | null
  email?: string | null
  hire_date?: string | null
  role?: string
}

export type CourseItem = {
  id: string
  title: string
}

export interface DashboardEmployeesSectionProps {
  employees: EmployeeItem[]
  loading: boolean
  onRefresh: () => Promise<void>
  courses: CourseItem[]
}

function getInitials(name: string) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const second = parts[1]?.[0] ?? ''
  return (first + second).toUpperCase() || name.slice(0, 2).toUpperCase()
}

const DashboardEmployeesSection: FC<DashboardEmployeesSectionProps> = ({
  employees,
  loading,
  onRefresh,
  courses,
}) => {
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean
    employeeId: string | null
    onConfirm: (() => void) | null
  }>({
    isOpen: false,
    employeeId: null,
    onConfirm: null,
  })
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState<{
    isOpen: boolean
    count: number
    onConfirm: (() => void) | null
  }>({
    isOpen: false,
    count: 0,
    onConfirm: null,
  })
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [showCreatePassword, setShowCreatePassword] = useState(false)
  const [creating, setCreating] = useState(false)
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null)
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null)
  const [assigning, setAssigning] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([])
  const [deleting, setDeleting] = useState<string | null>(null)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [importRows, setImportRows] = useState<ImportRow[]>([])
  const [importFileName, setImportFileName] = useState('')
  const [importErrors, setImportErrors] = useState<string[]>([])
  const [importSummary, setImportSummary] = useState<{
    total: number
    created: number
    skipped: number
    failed: number
    results: Array<{
      index: number
      email: string
      status: 'created' | 'skipped' | 'failed'
      reason?: string
      intro_event_error?: boolean
    }>
  } | null>(null)
  const [importing, setImporting] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    password: '',
    hire_date: '',
    role: 'employee' as 'employee' | 'org_admin',
    responsibility_area: '',
    birth_year: '' as string | number,
    position: '',
    department: '',
  })

  // Автогенерация пароля при открытии модалки — снижает риск 400 из‑за пустого пароля
  useEffect(() => {
    if (isCreateModalOpen && !formData.password) {
      setFormData((prev) => ({ ...prev, password: generatePassword() }))
    }
  }, [isCreateModalOpen])

  function generatePassword(): string {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz'
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    const digits = '0123456789'
    const special = '!@#$%^&*()_+-=[]{}|;:,.<>?'
    const allChars = lowercase + uppercase + digits + special
    let password = ''
    password += lowercase[Math.floor(Math.random() * lowercase.length)]
    password += uppercase[Math.floor(Math.random() * uppercase.length)]
    password += digits[Math.floor(Math.random() * digits.length)]
    password += special[Math.floor(Math.random() * special.length)]
    for (let i = 0; i < 8; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)]
    }
    return password
      .split('')
      .sort(() => Math.random() - 0.5)
      .join('')
  }

  async function handleCreateEmployee() {
    if (!formData.email || !formData.password) {
      notify.warn('Заполните email и пароль')
      return
    }

    const passwordCheck = validatePasswordPolicy(formData.password)
    if (!passwordCheck.valid) {
      notify.warn(passwordPolicyHint())
      return
    }

    setCreating(true)
    try {
      const fullNameValue = formData.full_name.trim()
      const birthYearVal = formData.birth_year !== '' ? Number(formData.birth_year) : null

      const data = await orgCreateEmployee({
        email: formData.email.trim(),
        password: formData.password.trim(),
        full_name: fullNameValue || null,
        hire_date: formData.hire_date || null,
        birth_year: birthYearVal != null && !Number.isNaN(birthYearVal) ? birthYearVal : null,
        position: formData.position.trim() || null,
        department: formData.department.trim() || null,
      })

      if (!data?.ok) {
        const errorMsg = data?.error || 'Неизвестная ошибка'
        console.error('org-create-employee error:', data?.where, errorMsg)
        notify.error(`Ошибка создания сотрудника: ${errorMsg}`)
        return
      }

      setIsCreateModalOpen(false)
      setShowCreatePassword(false)
      setFormData({
        email: '',
        full_name: '',
        password: '',
        hire_date: '',
        role: 'employee',
        responsibility_area: '',
        birth_year: '',
        position: '',
        department: '',
      })
      await onRefresh()
      if (data.intro_event_error) {
        notify.warn(
          'Сотрудник успешно создан. Данные для входа отправлены на email. Не удалось создать событие «Вводный инструктаж» в календаре — создайте его вручную при необходимости.',
        )
      } else {
        notify.success('Сотрудник успешно создан. Данные для входа отправлены на email сотрудника.')
      }
    } catch (err) {
      handleApiError(err, 'Ошибка создания сотрудника')
    } finally {
      setCreating(false)
    }
  }

  async function handleAssignCourse() {
    if (!selectedEmployeeId || !selectedCourseId) return

    setAssigning(true)
    try {
      await apiClient.post('/functions/v1/assignments', {
        user_id: selectedEmployeeId,
        course_id: selectedCourseId,
      })
      setIsAssignModalOpen(false)
      setSelectedEmployeeId(null)
      setSelectedCourseId(null)
      await onRefresh()
      notify.success('Курс успешно назначен')
    } catch (err) {
      handleApiError(err, 'Ошибка назначения курса')
    } finally {
      setAssigning(false)
    }
  }

  function normalizeKey(key: string) {
    return key.toLowerCase().replace(/[\s\-_]+/g, '')
  }

  function buildCacheRow(row: Record<string, unknown> | null | undefined) {
    const cache = new Map<string, unknown>()
    if (!row || typeof row !== 'object') return cache
    Object.entries(row).forEach(([rawKey, value]) => {
      cache.set(normalizeKey(rawKey), value)
    })
    return cache
  }

  function pickValue(
    row: Record<string, unknown> | null | undefined,
    keys: string[],
    fallback?: Record<string, unknown> | null | undefined,
  ) {
    const rowCache = buildCacheRow(row)
    const fallbackCache = buildCacheRow(fallback)
    for (const key of keys) {
      const normalized = normalizeKey(key)
      if (rowCache.has(normalized)) return rowCache.get(normalized)
      if (fallbackCache.has(normalized)) return fallbackCache.get(normalized)
    }
    return undefined
  }

  function normalizeDateValue(raw: unknown): string {
    if (raw === null || raw === undefined) return ''

    if (typeof raw === 'number' && !Number.isNaN(raw)) {
      const ssf = (XLSX as { SSF?: { parse_date_code: (n: number) => { y: number; m: number; d: number } | null } })?.SSF
      if (ssf?.parse_date_code) {
        const parsed = ssf.parse_date_code(raw)
        if (parsed) {
          const { y, m, d } = parsed
          if (y && m && d) {
            const month = String(m).padStart(2, '0')
            const day = String(d).padStart(2, '0')
            return `${y}-${month}-${day}`
          }
        }
      }
      const excelEpoch = new Date(Date.UTC(1899, 11, 30))
      const parsedDate = new Date(excelEpoch.getTime() + raw * 24 * 60 * 60 * 1000)
      if (!Number.isNaN(parsedDate.getTime())) {
        const month = String(parsedDate.getUTCMonth() + 1).padStart(2, '0')
        const day = String(parsedDate.getUTCDate()).padStart(2, '0')
        return `${parsedDate.getUTCFullYear()}-${month}-${day}`
      }
    }

    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      const month = String(raw.getUTCMonth() + 1).padStart(2, '0')
      const day = String(raw.getUTCDate()).padStart(2, '0')
      return `${raw.getUTCFullYear()}-${month}-${day}`
    }

    const value = String(raw).trim()
    if (!value) return ''

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value

    const dmyMatch = value.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/)
    if (dmyMatch) {
      const [, dayStr, monthStr, yearStr] = dmyMatch
      const day = Number(dayStr)
      const month = Number(monthStr)
      let year = Number(yearStr)
      if (yearStr && yearStr.length === 2) {
        year += year >= 70 ? 1900 : 2000
      }
      if (
        Number.isInteger(day) &&
        Number.isInteger(month) &&
        Number.isInteger(year) &&
        day >= 1 &&
        day <= 31 &&
        month >= 1 &&
        month <= 12 &&
        year >= 1900 &&
        year <= 2100
      ) {
        const formattedMonth = String(month).padStart(2, '0')
        const formattedDay = String(day).padStart(2, '0')
        return `${year}-${formattedMonth}-${formattedDay}`
      }
    }

    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) {
      const month = String(parsed.getUTCMonth() + 1).padStart(2, '0')
      const day = String(parsed.getUTCDate()).padStart(2, '0')
      return `${parsed.getUTCFullYear()}-${month}-${day}`
    }

    return ''
  }

  function formatDateLabel(value?: string | null) {
    if (!value) return '—'
    const parsed = new Date(`${value}T00:00:00Z`)
    if (Number.isNaN(parsed.getTime())) return value
    return parsed.toLocaleDateString('ru-RU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const handleImportFile = async (file: File | null) => {
    setImportSummary(null)
    setImportErrors([])
    setImportRows([])

    if (!file) {
      setImportErrors(['Файл не выбран'])
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: 'array' })
      const firstSheetName = workbook.SheetNames[0]

      if (!firstSheetName) {
        setImportErrors(['В файле нет листов. Добавьте данных и попробуйте снова.'])
        return
      }

      const worksheet = workbook.Sheets[firstSheetName]
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' })

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        setImportErrors(['На первом листе нет данных.'])
        return
      }

      const parsedRows: ImportRow[] = rawRows.map((row, index) => {
        const fullNameValue = String(
          pickValue(row, ['login', 'full_name', 'fullname', 'name', 'username', 'fio', 'логин', 'фио']) ?? '',
        ).trim()
        const emailValue = String(
          pickValue(row, ['email', 'e-mail', 'почта', 'mail', 'emailaddress']) ?? '',
        ).trim()
        const passwordValue = String(
          pickValue(row, ['password', 'pass', 'пароль', 'pwd']) ?? '',
        ).trim()
        const hireDateValue = normalizeDateValue(
          pickValue(row, [
            'hire_date',
            'hireDate',
            'employment_date',
            'employmentDate',
            'start_date',
            'startDate',
            'joined_at',
            'joinedAt',
            'дата',
            'дата приема',
            'дата приёма',
          ]),
        )
        const birthYearRaw = pickValue(row, ['birth_year', 'birthYear', 'год рождения', 'year'])
        let birthYear: number | null = null
        if (birthYearRaw != null && birthYearRaw !== '') {
          const n = typeof birthYearRaw === 'number' ? birthYearRaw : parseInt(String(birthYearRaw).trim(), 10)
          if (!Number.isNaN(n) && n >= 1900 && n <= new Date().getFullYear()) birthYear = n
        }
        const positionValue = String(
          pickValue(row, ['position', 'должность', 'профессия', 'department_position']) ?? '',
        ).trim()
        const departmentValue = String(
          pickValue(row, ['department', 'подразделение', 'место работы', 'division']) ?? '',
        ).trim()

        const issues: string[] = []
        if (!fullNameValue) issues.push('Не указан логин/имя')
        if (!emailValue) issues.push('Не указан email')
        if (!hireDateValue) issues.push('Не указана дата приёма на работу')

        return {
          id: index + 1,
          fullName: fullNameValue,
          email: emailValue,
          password: passwordValue,
          hireDate: hireDateValue,
          birth_year: birthYear,
          position: positionValue,
          department: departmentValue,
          issues,
        }
      })

      const hasValidRows = parsedRows.some((row) => row.issues.length === 0)

      setImportRows(parsedRows)
      setImportFileName(file.name)

      if (!hasValidRows) {
        setImportErrors([
          'Не найдено ни одной корректной строки. Проверьте, что заполнены столбцы login, email и hire_date. Пароль опционален (при отсутствии будет сгенерирован).',
        ])
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('Ошибка чтения файла Excel:', err)
      setImportErrors([`Не удалось прочитать файл: ${message}`])
    }
  }

  const handleImportSubmit = async () => {
    const validRows = importRows.filter((row) => row.issues.length === 0)

    if (validRows.length === 0) {
      setImportErrors([
        'Нет корректных строк для импорта. Исправьте данные в файле и импортируйте повторно.',
      ])
      return
    }

    setImporting(true)
    setImportSummary(null)
    setImportErrors([])

    try {
      const employeesPayload = validRows.map((row) => ({
        login: row.fullName || undefined,
        email: row.email,
        password: row.password?.trim() || undefined,
        hire_date: row.hireDate,
        birth_year: row.birth_year ?? undefined,
        position: row.position || undefined,
        department: row.department || undefined,
      }))

      const data = await orgImportEmployees(employeesPayload)

      if (data?.ok !== true) {
        const reason = data?.error || data?.where || 'Неизвестная ошибка'
        setImportErrors([`Импорт не выполнен: ${reason}`])
        return
      }

      const summary = {
        total: Number(data.total) ?? 0,
        created: Number(data.created) ?? 0,
        skipped: Number(data.skipped) ?? 0,
        failed: Number(data.failed) ?? 0,
        results: Array.isArray(data.results)
          ? data.results.map((r) => ({
              index: Number(r.index) ?? 0,
              email: String(r.email ?? ''),
              status: r.status === 'skipped' || r.status === 'failed' ? r.status : 'created' as const,
              reason: r.reason,
              intro_event_error: Boolean(r.intro_event_error),
            }))
          : [],
      }
      setImportSummary(summary)

      if (summary.created > 0) {
        await onRefresh()
      }

      const introEventFailCount = summary.results.filter((r) => r.intro_event_error).length

      if (summary.failed === 0 && summary.created > 0) {
        const msg =
          summary.skipped > 0
            ? `Импорт завершён. Создано: ${summary.created}, пропущено (уже существуют): ${summary.skipped}. Данные для входа отправлены на email новым сотрудникам.`
            : `Импорт завершён успешно. Создано сотрудников: ${summary.created}. Данные для входа отправлены на email.`
        notify.success(msg)
        if (introEventFailCount > 0) {
          notify.warn(
            `Не удалось создать событие «Вводный инструктаж» в календаре для ${introEventFailCount} сотрудник(ов). Создайте события вручную при необходимости.`,
          )
        }
        if (summary.skipped === 0) {
          setIsImportModalOpen(false)
          setImportRows([])
          setImportFileName('')
        }
      } else if (summary.failed > 0) {
        notify.warn(
          `Импорт завершён с ошибками. Создано: ${summary.created}, пропущено: ${summary.skipped}, ошибок: ${summary.failed}. Детали см. ниже.`,
        )
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Неизвестная ошибка импорта'
      console.error('Ошибка импорта сотрудников:', err)
      setImportErrors([message])
    } finally {
      setImporting(false)
    }
  }

  const handleImportModalClose = () => {
    setIsImportModalOpen(false)
    setImportRows([])
    setImportFileName('')
    setImportErrors([])
    setImportSummary(null)
    setImporting(false)
  }

  const handleDownloadTemplate = () => {
    const headers = ['login', 'email', 'password', 'hire_date', 'birth_year', 'position', 'department']
    const exampleRow = ['Иванов Иван', 'employee@example.com', 'Пароль123', '2026-02-01', 1990, 'Инженер', 'Отдел продаж']
    const ws = XLSX.utils.aoa_to_sheet([headers, exampleRow])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Сотрудники')
    XLSX.writeFile(wb, 'hire_template_filled.xlsx')
  }

  function toggleEmployeeSelection(id: string) {
    setSelectedEmployeeIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id)
      return [...prev, id]
    })
  }

  function handleSelectAll() {
    if (selectedEmployeeIds.length === employees.length && employees.length > 0) {
      setSelectedEmployeeIds([])
    } else {
      setSelectedEmployeeIds(employees.map((emp) => emp.id))
    }
  }

  function handleDeleteEmployee(id: string) {
    if (!id) return
    setDeleteConfirm({
      isOpen: true,
      employeeId: id,
      onConfirm: () => performDeleteEmployee(id),
    })
  }

  async function performDeleteEmployee(id: string) {
    setDeleting(id)
    try {
      const data = await adminDeleteUser(id)

      if (!data?.ok) {
        const errorMsg = data?.error || 'Неизвестная ошибка'
        notify.error(`Ошибка удаления: ${errorMsg}`)
        return
      }

      await onRefresh()
      setSelectedEmployeeIds((prev) => prev.filter((selectedId) => selectedId !== id))
      notify.success('Сотрудник успешно удален')
    } catch (err: unknown) {
      handleApiError(err, 'Ошибка удаления сотрудника')
    } finally {
      setDeleting(null)
    }
  }

  function handleBulkDelete() {
    if (selectedEmployeeIds.length === 0) return
    setBulkDeleteConfirm({
      isOpen: true,
      count: selectedEmployeeIds.length,
      onConfirm: () => performBulkDelete(),
    })
  }

  async function performBulkDelete() {
    setBulkDeleting(true)
    const totalCount = selectedEmployeeIds.length
    const idsToDelete = [...selectedEmployeeIds]

    try {
      // Backend поддерживает batch-режим: один запрос, сводка со статусами по каждому.
      const data = await adminDeleteUsers(idsToDelete)

      const successCount = Number(data?.successCount ?? 0)
      const failureCount = Number(data?.failureCount ?? 0)
      const errors: string[] = Array.isArray(data?.failures)
        ? data.failures.map(
            (f) => `Сотрудник ${f.userId ?? '?'}: ${f.error || 'Неизвестная ошибка'}`,
          )
        : []

      await onRefresh()
      setSelectedEmployeeIds([])

      if (successCount === totalCount && failureCount === 0) {
        notify.success(`Успешно удалено сотрудников: ${successCount}`)
      } else if (successCount > 0) {
        notify.warn(
          `Удалено: ${successCount} из ${totalCount}. Ошибки: ${failureCount}\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? `\n... и еще ${errors.length - 5} ошибок` : ''}`,
        )
      } else {
        notify.error(
          `Не удалось удалить ни одного сотрудника.\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? `\n... и еще ${errors.length - 5} ошибок` : ''}`,
        )
      }
    } catch (err: unknown) {
      handleApiError(err, 'Ошибка при массовом удалении')
    } finally {
      setBulkDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Сотрудники</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Управление сотрудниками и назначение курсов
            {!loading && (
              <span className="ml-2 font-semibold text-primary">
                · Всего сотрудников: {employees.length}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 flex-nowrap">
          {selectedEmployeeIds.length > 0 && (
            <Button
              variant="outline"
              onClick={handleBulkDelete}
              disabled={bulkDeleting}
              className="shadow-md hover:shadow-lg transition-shadow bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 border-red-300 dark:border-red-700"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              {bulkDeleting ? 'Удаление...' : `Удалить (${selectedEmployeeIds.length})`}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleSelectAll}
            disabled={!employees.length}
            className="shadow-md hover:shadow-lg transition-shadow"
          >
            {selectedEmployeeIds.length === employees.length && employees.length > 0
              ? 'Снять выбор'
              : 'Выбрать всех'}
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsImportModalOpen(true)}
            className="shadow-md hover:shadow-lg transition-shadow"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Импорт из Excel
          </Button>
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="shadow-md hover:shadow-lg transition-shadow"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Добавить сотрудника
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      ) : employees.length === 0 ? (
        <Card padding="lg" className="text-center">
          <div className="py-12">
            <p className="text-gray-500 dark:text-gray-400 mb-4">Нет сотрудников</p>
            <Button onClick={() => setIsCreateModalOpen(true)}>Добавить первого сотрудника</Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {employees.map((employee) => (
            <Card
              key={employee.id}
              padding="lg"
              className={`hover:shadow-xl transition-all hover:scale-[1.02] border-2 ${
                selectedEmployeeIds.includes(employee.id)
                  ? 'border-primary bg-primary/5 dark:bg-primary/10'
                  : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
              }`}
            >
              <div className="flex items-start gap-3 mb-4">
                <input
                  type="checkbox"
                  checked={selectedEmployeeIds.includes(employee.id)}
                  onChange={() => toggleEmployeeSelection(employee.id)}
                  className="mt-1 h-5 w-5 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                  aria-label={`Выбрать сотрудника ${employee.full_name || employee.email}`}
                />
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 dark:from-primary/30 dark:to-primary/20 flex items-center justify-center text-primary font-bold text-xl flex-shrink-0">
                  {getInitials(employee.full_name || employee.email || '?')}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-lg text-gray-900 dark:text-white truncate">
                    {employee.full_name || 'Без имени'}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400 truncate">{employee.email}</p>
                  <div className="flex flex-wrap items-center gap-1 mt-2">
                    {employee.role && (
                      <Badge variant="info" size="sm">
                        {employee.role === 'org_admin' ? 'Админ организации' : 'Сотрудник'}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              {employee.hire_date && (
                <div className="mb-4 pb-4 border-b border-gray-200 dark:border-gray-700">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    <span className="font-medium">Дата найма:</span>{' '}
                    {new Date(employee.hire_date).toLocaleDateString('ru-RU')}
                  </p>
                </div>
              )}
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setSelectedEmployeeId(employee.id)
                    setIsAssignModalOpen(true)
                  }}
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Назначить курс
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDeleteEmployee(employee.id)}
                  disabled={deleting === employee.id}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
                >
                  {deleting === employee.id ? (
                    <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  )}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false)
          setShowCreatePassword(false)
        }}
        title="Добавить сотрудника"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email *</label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="employee@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Пароль <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  type={showCreatePassword ? 'text' : 'password'}
                  placeholder="Надёжный пароль"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCreatePassword(!showCreatePassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 focus:outline-none"
                  title={showCreatePassword ? 'Скрыть пароль' : 'Показать пароль'}
                  aria-label={showCreatePassword ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  {showCreatePassword ? (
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
                  setFormData({ ...formData, password: newPassword })
                }}
                className="whitespace-nowrap"
                title="Сгенерировать пароль"
              >
                🔑 Сгенерировать
              </Button>
            </div>
            <PasswordStrengthMeter password={formData.password} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">ФИО</label>
            <Input
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="Иванов Иван Иванович"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Дата найма</label>
            <Input
              type="date"
              value={formData.hire_date}
              onChange={(e) => setFormData({ ...formData, hire_date: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Год рождения</label>
            <Input
              type="number"
              min={1900}
              max={new Date().getFullYear()}
              value={formData.birth_year === '' ? '' : formData.birth_year}
              onChange={(e) =>
                setFormData({ ...formData, birth_year: e.target.value === '' ? '' : e.target.value })
              }
              placeholder="Например, 1990"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Профессия / Должность</label>
            <Input
              value={formData.position}
              onChange={(e) => setFormData({ ...formData, position: e.target.value })}
              placeholder="Например, Инженер"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Место работы / Подразделение</label>
            <Input
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              placeholder="Например, Отдел продаж"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Роль</label>
            <select
              className="w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600"
              value={formData.role}
              onChange={(e) =>
                setFormData({ ...formData, role: e.target.value as 'employee' | 'org_admin' })
              }
            >
              <option value="employee">Сотрудник</option>
              <option value="org_admin">Админ организации</option>
            </select>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsCreateModalOpen(false)
              setShowCreatePassword(false)
            }}
            disabled={creating}
          >
            Отмена
          </Button>
          <Button onClick={handleCreateEmployee} disabled={creating}>
            {creating ? 'Создание...' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => {
          setIsAssignModalOpen(false)
          setSelectedEmployeeId(null)
          setSelectedCourseId(null)
        }}
        title="Назначить курс сотруднику"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Курс</label>
            <select
              className="w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600"
              value={selectedCourseId || ''}
              onChange={(e) => setSelectedCourseId(e.target.value || null)}
            >
              <option value="">Выберите курс</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
            {courses.length === 0 && (
              <p className="text-sm text-amber-600 dark:text-amber-400 mt-1">
                Нет доступных курсов для назначения
              </p>
            )}
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsAssignModalOpen(false)
              setSelectedEmployeeId(null)
              setSelectedCourseId(null)
            }}
            disabled={assigning}
          >
            Отмена
          </Button>
          <Button onClick={handleAssignCourse} disabled={assigning || !selectedCourseId}>
            {assigning ? 'Назначение...' : 'Назначить'}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={isImportModalOpen}
        onClose={handleImportModalClose}
        title="Импорт сотрудников из Excel"
        size="xl"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-gray-600 dark:text-gray-400">
              Подготовьте Excel-файл с колонками: <strong>login</strong>, <strong>email</strong>,{' '}
              <strong>password</strong>, <strong>hire_date</strong> (дата приёма), <strong>birth_year</strong> (год
              рождения), <strong>position</strong> (профессия/должность), <strong>department</strong> (место
              работы/подразделение). Первая строка — заголовки. Колонки birth_year, position, department
              необязательны.
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-500">
              Мы отфильтруем некорректные строки. Импортируем только те, где заполнены login, email и hire_date.
              Пароль опционален — при отсутствии будет сгенерирован и отправлен на email сотрудника.
            </p>
            <Button variant="outline" onClick={handleDownloadTemplate}>
              ⬇️ Скачать пример Excel
            </Button>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
              Выберите файл
            </label>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(event) => handleImportFile(event.target.files?.[0] ?? null)}
              className="block w-full text-sm text-gray-900 dark:text-gray-100 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
            />
            {importFileName && (
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Выбран файл: {importFileName}</p>
            )}
          </div>

          {importErrors.length > 0 && (
            <div className="p-3 rounded-md bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 text-sm">
              {importErrors.map((errMsg, idx) => (
                <p key={idx}>{errMsg}</p>
              ))}
            </div>
          )}

          {importRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-4 text-sm text-gray-600 dark:text-gray-400">
                <span>Всего строк: {importRows.length}</span>
                <span>Готовы к импорту: {importRows.filter((row) => row.issues.length === 0).length}</span>
                <span>Требуют внимания: {importRows.filter((row) => row.issues.length > 0).length}</span>
              </div>
              <div className="max-h-64 overflow-auto border border-gray-200 dark:border-gray-700 rounded-md">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">#</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Имя (login)
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">Email</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">Пароль</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Дата приёма
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Год рожд.
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Должность
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Подразделение
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Статус
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-900">
                    {importRows.slice(0, 50).map((row) => (
                      <tr
                        key={row.id}
                        className={row.issues.length ? 'bg-red-50/60 dark:bg-red-900/20' : ''}
                      >
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">{row.id}</td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">
                          {row.fullName || '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">{row.email || '—'}</td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">
                          {row.password || '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">
                          {row.hireDate ? formatDateLabel(row.hireDate) : '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">
                          {row.birth_year ?? '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">
                          {row.position || '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">
                          {row.department || '—'}
                        </td>
                        <td className="px-3 py-2">
                          {row.issues.length === 0 ? (
                            <Badge variant="success" size="sm">
                              Готово
                            </Badge>
                          ) : (
                            <div className="space-y-1">
                              {row.issues.map((issue, idx) => (
                                <Badge key={idx} variant="error" size="sm">
                                  {issue}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {importRows.length > 50 && (
                      <tr>
                        <td colSpan={9} className="px-3 py-2 text-center text-gray-500 dark:text-gray-400">
                          Показаны первые 50 строк. Остальные тоже будут обработаны.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {importSummary && (
            <div className="p-4 rounded-md bg-blue-50 dark:bg-blue-900/20 text-sm">
              <p className="font-semibold text-blue-900 dark:text-blue-200 mb-2">Результаты импорта:</p>
              <ul className="space-y-1 text-blue-800 dark:text-blue-300">
                <li>Всего обработано: {importSummary.total}</li>
                <li>Создано (письмо с данными входа отправлено): {importSummary.created}</li>
                <li>Пропущено (email уже зарегистрирован): {importSummary.skipped}</li>
                <li>Ошибок: {importSummary.failed}</li>
              </ul>
              {importSummary.results.filter((r) => r.status === 'failed' || r.status === 'skipped').length >
                0 && (
                <div className="mt-3 space-y-2">
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mb-1">Детали по строкам:</p>
                  <ul className="space-y-1 text-sm">
                    {importSummary.results
                      .filter((r) => r.status === 'failed' || r.status === 'skipped')
                      .map((r, idx) => (
                        <li
                          key={idx}
                          className={
                            r.status === 'failed'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          Строка {r.index + 1} ({r.email}):{' '}
                          {r.status === 'skipped' ? 'пропущено — уже существует' : r.reason ?? 'ошибка'}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
        <ModalFooter>
          <Button variant="ghost" onClick={handleImportModalClose} disabled={importing}>
            Отмена
          </Button>
          <Button
            onClick={handleImportSubmit}
            disabled={importing || importRows.filter((row) => row.issues.length === 0).length === 0}
          >
            {importing ? 'Импорт...' : 'Импортировать'}
          </Button>
        </ModalFooter>
      </Modal>

      <ConfirmCard
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, employeeId: null, onConfirm: null })}
        onConfirm={deleteConfirm.onConfirm || (() => {})}
        title="Удаление сотрудника"
        message="Вы уверены, что хотите удалить этого сотрудника? Это действие нельзя отменить."
        confirmText="Удалить"
        cancelText="Отмена"
        variant="danger"
      />

      <ConfirmCard
        isOpen={bulkDeleteConfirm.isOpen}
        onClose={() => setBulkDeleteConfirm({ isOpen: false, count: 0, onConfirm: null })}
        onConfirm={bulkDeleteConfirm.onConfirm || (() => {})}
        title="Массовое удаление"
        message={`Вы уверены, что хотите удалить ${bulkDeleteConfirm.count} сотрудников? Это действие нельзя отменить.`}
        confirmText="Удалить"
        cancelText="Отмена"
        variant="danger"
      />

    </div>
  )
}

export default DashboardEmployeesSection
