import { useState, useEffect } from 'react'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import ConfirmCard from '@/shared/ui/ConfirmCard'
import { authService } from '@/lib/authService'
import { generateCertificate, downloadCertificate, deleteCertificate } from '@/shared/api/marketplaceApi'
import { getProfiles, getCoursesList, getCertificates as getCertificatesApi, getOrgCertificates } from '@/shared/api/backendReads'
import { notify } from '@/lib/notify'
import { handleApiError } from '@/lib/handleNotImplemented'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { useOrganization } from '@/contexts/OrganizationContext'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import {
  isCourseInGroup,
  canIssueCertificateForCourse,
  getCourseKey,
  CERTIFICATE_ISSUE_WHITELIST,
} from '@/config/certificateCourses'

type Employee = {
  id: string
  full_name: string | null
  email: string | null
}

type Course = {
  id: string
  title: string
  category: string | null
}

type Certificate = {
  id: string
  employee_id: string | null
  organization_id: string
  employee_name: string | null
  organization_name: string
  issued_at: string
  pdf_path: string
  created_at: string
  course_id: string | null
  course_title: string | null
  course?: {
    id: string
    title: string
  } | null
}

export default function OrgAdminCertificates() {
  const { email } = useAuthInfo()
  const { currentOrganization, isLoading: orgLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null
  const [selectedTab, setSelectedTab] = useState<'personal' | 'organization'>('personal')
  const [employees, setEmployees] = useState<Employee[]>([])
  const [allCourses, setAllCourses] = useState<Course[]>([]) // Все курсы из БД
  const [certificates, setCertificates] = useState<Certificate[]>([])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('')
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [loadingOrg, setLoadingOrg] = useState(false)
  const [loadingEmployees, setLoadingEmployees] = useState(true)
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [loadingCertificates, setLoadingCertificates] = useState(false) // Не загружаем автоматически
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set())
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean
    certificateId: string | null
    certificateName: string | null
  }>({
    isOpen: false,
    certificateId: null,
    certificateName: null,
  })
  
  // Фильтруем курсы по активной вкладке через новый конфиг
  // Personal вкладка: только курсы из CERTIFICATE_COURSE_GROUPS.personal (5 курсов)
  // Org вкладка: только курсы из CERTIFICATE_COURSE_GROUPS.org (8 курсов)
  const activeTabForFilter = selectedTab === 'personal' ? 'personal' : 'org'
  const filteredCourses = allCourses.filter((course) => {
    return isCourseInGroup(course.title, activeTabForFilter, course.category)
  })
  
  const coursesToShow = filteredCourses
  
  // Получаем выбранный курс для проверки разрешения выдачи
  const selectedCourse = selectedCourseId ? coursesToShow.find(c => c.id === selectedCourseId) : null
  
  // Проверяем, можно ли выдать сертификат для выбранного курса через новый конфиг
  const canIssue = selectedCourse 
    ? canIssueCertificateForCourse(
        selectedCourse.title,
        activeTabForFilter,
        selectedCourse.category
      )
    : false
  
  // Определяем текст и состояние кнопки "Выдать сертификат"
  const getIssueButtonText = (): string => {
    if (selectedTab === 'personal' && loading) return 'Генерация...'
    if (selectedTab === 'organization' && loadingOrg) return 'Генерация...'
    if (!selectedCourseId) return 'Выберите курс'
    if (!canIssue) return 'Сертификат пока недоступен'
    return selectedTab === 'personal' ? 'Выдать сертификат' : 'Выдать сертификат на организацию'
  }
  
  const isIssueButtonDisabled = (): boolean => {
    if (selectedTab === 'personal' && loading) return true
    if (selectedTab === 'organization' && loadingOrg) return true
    if (!selectedCourseId) return true
    if (!canIssue) return true
    if (selectedTab === 'personal' && !selectedEmployeeId) return true
    return false
  }

  const tabs = [
    { id: 'personal', label: 'Именной сертификат' },
    { id: 'organization', label: 'Выдача сертификата на Организацию' },
  ] as const

  // Загрузка списка сотрудников для активной организации
  useEffect(() => {
    async function loadEmployees() {
      if (!email || orgLoading) return

      try {
        setLoadingEmployees(true)
        const user = await authService.getCurrentUser()
        if (!user) return

        if (!organizationId) {
          setEmployees([])
          setLoadingEmployees(false)
          return
        }

        // Загружаем только ответственных лиц организации (тех, у кого назначена область ответственности)
        const profiles = await getProfiles({ organization_id: organizationId })
        const data = profiles
          .filter((p: any) => p.role === 'employee' && p.responsibility_area != null)
          .sort((a: any, b: any) => (a.full_name ?? '').localeCompare(b.full_name ?? '', 'ru'))
        setEmployees(data as Employee[])
      } catch (err) {
        console.error('Error loading employees:', err)
      } finally {
        setLoadingEmployees(false)
      }
    }

    loadEmployees()
  }, [email, orgLoading, organizationId])

  // Загрузка всех курсов (фильтрация по вкладке происходит в filteredCourses)
  useEffect(() => {
    async function loadCourses() {
      try {
        setLoadingCourses(true)
        // Загружаем все опубликованные курсы
        try {
          const all = await getCoursesList({})
          const data = (all ?? [])
            .filter((c: any) => c.status === 'published')
            .map((c: any) => ({ id: c.id, title: c.title, category: c.category ?? null }))
            .sort((a: any, b: any) => (a.title ?? '').localeCompare(b.title ?? '', 'ru'))
          setAllCourses(data)
        } catch (error) {
          console.error('Error loading courses:', error)
          setAllCourses([])
        }
      } catch (err) {
        console.error('Error loading courses:', err)
        setAllCourses([])
      } finally {
        setLoadingCourses(false)
      }
    }

    loadCourses()
  }, [])

  // Сброс выбранного курса при смене вкладки
  useEffect(() => {
    setSelectedCourseId('')
    setSelectedEmployeeId('')
    setCertificates([]) // Очищаем список сертификатов
    setLoadingCertificates(false) // Сбрасываем состояние загрузки
  }, [selectedTab])

  // Обработчик смены курса - сбрасываем состояние таблицы
  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId)
    setCertificates([]) // Сбрасываем список сертификатов при смене курса
    setLoadingCertificates(false) // Сбрасываем состояние загрузки
    // Для personal вкладки также сбрасываем выбор сотрудника при смене курса
    if (selectedTab === 'personal') {
      setSelectedEmployeeId('')
    }
  }

  // Функция загрузки сертификатов (вынесена для переиспользования)
  const loadCertificatesForCourse = async () => {
    // Сбрасываем состояние при отсутствии курса
    if (!selectedCourseId || !organizationId) {
      setCertificates([])
      setLoadingCertificates(false)
      return
    }
    
    // Проверяем, что курс существует
    const selectedCourse = allCourses.find(c => c.id === selectedCourseId)
    if (!selectedCourse) {
      setCertificates([])
      setLoadingCertificates(false)
      return
    }
    
    // Гейт: проверяем разрешение выдачи через whitelist из нового конфига
    const tab = selectedTab === 'personal' ? 'personal' : 'org'
    const canIssueForSelectedCourse = canIssueCertificateForCourse(
      selectedCourse.title,
      tab,
      selectedCourse.category
    )
    
    // Если курс не разрешен для выдачи - не загружаем сертификаты
    if (!canIssueForSelectedCourse) {
      setCertificates([])
      setLoadingCertificates(false)
      return
    }
    
    // Загружаем сертификаты только для разрешенных курсов
    try {
      setLoadingCertificates(true)
      
        const courseTitleMap = new Map<string, string>(
          allCourses.map((c) => [c.id, c.title])
        )

        if (tab === 'personal') {
          // Загружаем именные сертификаты для этой организации
          const personalCerts = await getCertificatesApi({ organization_id: organizationId })

          const personalCertsList = (personalCerts || [])
            .slice()
            .sort(
              (a: any, b: any) =>
                new Date(b.created_at ?? 0).getTime() -
                new Date(a.created_at ?? 0).getTime()
            )
            .map((cert: any) => {
              const joinTitle = cert.course_id ? courseTitleMap.get(cert.course_id) ?? null : null
              const courseName = cert.course_title || joinTitle || null
              return {
                ...cert,
                course_title: courseName,
                course: joinTitle ? { id: cert.course_id, title: joinTitle } : null,
              }
            })

          setCertificates(personalCertsList as Certificate[])
        } else {
          // Загружаем сертификаты на организацию для этой организации
          const orgCerts = await getOrgCertificates({ organization_id: organizationId })

          const orgCertsList = (orgCerts || [])
            .slice()
            .sort(
              (a: any, b: any) =>
                new Date(b.created_at ?? 0).getTime() -
                new Date(a.created_at ?? 0).getTime()
            )
            .map((cert: any) => {
              const joinTitle = cert.course_id ? courseTitleMap.get(cert.course_id) ?? null : null
              const courseName = cert.course_title || joinTitle || null
              return {
                id: cert.id,
                employee_id: null,
                organization_id: cert.organization_id,
                employee_name: null,
                organization_name: cert.organization_name,
                issued_at: cert.issued_at,
                pdf_path: cert.pdf_path,
                created_at: cert.created_at,
                course_id: cert.course_id,
                course_title: courseName,
                course: joinTitle ? { id: cert.course_id, title: joinTitle } : null,
              }
            })

          setCertificates(orgCertsList as Certificate[])
        }
    } catch (err) {
      console.error('Error loading certificates:', err)
      setCertificates([])
    } finally {
      setLoadingCertificates(false)
    }
  }

  // Загрузка списка сертификатов ТОЛЬКО если курс разрешен для выдачи (canIssue === true)
  useEffect(() => {
    loadCertificatesForCourse()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourseId, selectedTab, organizationId, allCourses])

  // Выдача именного сертификата
  const handleIssueCertificate = async () => {
    if (!selectedEmployeeId) {
      notify.warn('Выберите сотрудника')
      return
    }

    if (!selectedCourseId || !selectedCourse) {
      notify.warn('Выберите курс')
      return
    }

    if (!canIssue) {
      notify.warn('Сертификат для этого курса пока недоступен')
      return
    }

    const courseKey = getCourseKey(selectedCourse.title, selectedCourse.category)
    const allowedKeys = CERTIFICATE_ISSUE_WHITELIST.personal
    if (!courseKey || !allowedKeys.has(courseKey)) {
      notify.warn('Сертификат для этого курса пока недоступен')
      return
    }

    setLoading(true)
    try {
      const data = await generateCertificate({
        employee_id: selectedEmployeeId,
        course_id: selectedCourse.id,
        course_title: selectedCourse.title,
        debug: false,
      })

      if (data?.ok && data?.signed_url) {
        // Открываем PDF в новой вкладке
        window.open(data.signed_url, '_blank')
        
        // Очищаем выбор сотрудника
        setSelectedEmployeeId('')
        
        // Перезагружаем список сертификатов для выбранного курса
        await loadCertificatesForCourse()
        
        notify.success('Сертификат успешно выдан!')
      } else {
        notify.error(`Ошибка: ${data?.error || 'Не удалось сгенерировать сертификат'}`)
      }
    } catch (err) {
      handleApiError(err, 'Ошибка генерации сертификата')
    } finally {
      setLoading(false)
    }
  }

  // Выдача сертификата на организацию
  const handleIssueOrgCertificate = async () => {
    if (!selectedCourseId || !selectedCourse) {
      notify.warn('Выберите курс')
      return
    }

    if (!organizationId) {
      notify.warn('Организация не определена')
      return
    }

    if (!canIssue) {
      notify.warn('Сертификат для этого курса пока недоступен')
      return
    }

    const courseKey = getCourseKey(selectedCourse.title, selectedCourse.category)
    const allowedKeys = CERTIFICATE_ISSUE_WHITELIST.org
    if (!courseKey || !allowedKeys.has(courseKey)) {
      notify.warn('Сертификат для этого курса пока недоступен')
      return
    }

    setLoadingOrg(true)
    try {
      const data = await generateCertificate({
        type: 'org_antiterror',
        organization_id: organizationId,
        course_id: selectedCourse.id,
        course_title: selectedCourse.title,
        debug: false,
      })

      if (data?.ok && data?.signed_url) {
        // Открываем PDF в новой вкладке
        window.open(data.signed_url, '_blank')
        
        // Перезагружаем список сертификатов для выбранного курса
        await loadCertificatesForCourse()
        
        notify.success('Сертификат на организацию успешно выдан!')
      } else {
        notify.error(`Ошибка: ${data?.error || 'Не удалось сгенерировать сертификат'}`)
      }
    } catch (err) {
      handleApiError(err, 'Ошибка генерации сертификата')
    } finally {
      setLoadingOrg(false)
    }
  }

  // Скачивание существующего сертификата
  const handleDownloadCertificate = async (certificateId: string) => {
    setDownloadingIds(prev => new Set(prev).add(certificateId))
    
    try {
      const data = await downloadCertificate(certificateId)

      if (data?.ok && data?.signed_url) {
        window.open(data.signed_url, '_blank')
      } else {
        notify.error(`Ошибка: ${data?.error || 'Не удалось получить ссылку для скачивания'}`)
      }
    } catch (err) {
      handleApiError(err, 'Ошибка скачивания сертификата')
    } finally {
      setDownloadingIds(prev => {
        const next = new Set(prev)
        next.delete(certificateId)
        return next
      })
    }
  }


  // Удаление сертификата
  const handleDeleteCertificate = async (certificateId: string) => {
    setDeletingIds(prev => new Set(prev).add(certificateId))
    
    try {
      // Находим сертификат для определения типа
      const certificate = certificates.find(c => c.id === certificateId)
      if (!certificate) {
        notify.error('Сертификат не найден')
        return
      }

      const certificateType = certificate.employee_id === null ? 'org' : 'employee'

      const data = await deleteCertificate(certificateId, certificateType)

      if (!data?.ok) {
        const errorMessage = data?.error || 'Ошибка при удалении сертификата'
        throw new Error(errorMessage)
      }

      // Перезагружаем список сертификатов для выбранного курса
      await loadCertificatesForCourse()
      
      notify.success('Сертификат успешно удален')
    } catch (err) {
      handleApiError(err, 'Ошибка при удалении сертификата')
    } finally {
      setDeletingIds(prev => {
        const next = new Set(prev)
        next.delete(certificateId)
        return next
      })
      setDeleteConfirm({ isOpen: false, certificateId: null, certificateName: null })
    }
  }

  // Открытие подтверждения удаления
  const handleDeleteClick = (certificate: Certificate) => {
    const displayName = certificate.employee_name || certificate.organization_name || 'Сертификат'
    setDeleteConfirm({
      isOpen: true,
      certificateId: certificate.id,
      certificateName: `${displayName} (${formatDate(certificate.issued_at)})`,
    })
  }

  // Форматирование даты
  const formatDate = (dateString: string) => {
    try {
      const date = parseISO(dateString)
      return format(date, 'dd.MM.yyyy', { locale: ru })
    } catch {
      return dateString
    }
  }

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
        Сертификаты
      </h1>

      {/* Вкладки */}
      <Card className="mb-6 p-6">
        <div className="flex flex-wrap gap-2 border-b-2 border-gray-200 dark:border-gray-700 pb-4 mb-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedTab(tab.id)}
              className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                selectedTab === tab.id
                  ? 'bg-primary text-white shadow-md transform scale-105'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 hover:scale-105'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Контент вкладки "Именной сертификат" */}
        {selectedTab === 'personal' && (
          <div className="space-y-6">
            {/* Блок выдачи сертификата */}
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                Выдать сертификат
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Курс
                  </label>
                  {loadingCourses ? (
                    <div className="text-sm text-gray-500">Загрузка...</div>
                  ) : coursesToShow.length === 0 ? (
                    <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                      Нет доступных курсов
                    </div>
                  ) : (
                    <select
                      value={selectedCourseId}
                      onChange={(e) => handleCourseChange(e.target.value)}
                      disabled={loading}
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">-- Выберите курс --</option>
                      {coursesToShow.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.title} {course.category ? `(${course.category})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Поле выбора сотрудника - показываем только если можно выдать сертификат */}
                {canIssue && selectedCourseId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Сотрудник (только ответственные лица)
                    </label>
                    {loadingEmployees ? (
                      <div className="text-sm text-gray-500">Загрузка...</div>
                    ) : employees.length === 0 ? (
                      <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                        Нет ответственных лиц. Назначьте ответственных лиц в разделе "О компании".
                      </div>
                    ) : (
                      <select
                        value={selectedEmployeeId}
                        onChange={(e) => setSelectedEmployeeId(e.target.value)}
                        disabled={loading}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="">-- Выберите сотрудника --</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.full_name || emp.email || emp.id}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {/* Сообщение, если курс выбран, но выдача недоступна */}
                {selectedCourseId && !canIssue && (
                  <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                    Сертификат для этого курса пока недоступен
                  </div>
                )}

                <div className="flex gap-3">
                  <Button
                    onClick={handleIssueCertificate}
                    disabled={isIssueButtonDisabled()}
                    variant="primary"
                  >
                    {getIssueButtonText()}
                  </Button>
                </div>
              </div>
            </div>

            {/* Список сертификатов - показываем только при выбранном разрешенном курсе */}
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                Выданные сертификаты
              </h2>

              {!selectedCourseId ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                  Выберите курс, чтобы увидеть выданные сертификаты
                </div>
              ) : !canIssue ? (
                <div className="text-center py-8 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  Сертификаты для этого курса пока недоступны
                </div>
              ) : loadingCertificates ? (
                <div className="text-center py-8 text-gray-500">Загрузка...</div>
              ) : certificates.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  Сертификатов пока нет
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Дата выдачи
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Курс
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Сотрудник / Тип
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Организация
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Действия
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {certificates.map((cert) => (
                        <tr
                          key={cert.id}
                          className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                        >
                          <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                            {formatDate(cert.issued_at)}
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                            {cert.course_title || (cert.course ? (Array.isArray(cert.course) ? cert.course[0]?.title : cert.course.title) : null) || (
                              <span className="text-gray-500 dark:text-gray-400 italic">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                            <div className="flex items-center gap-2">
                              {cert.employee_name || (
                                <span className="text-gray-500 dark:text-gray-400 italic">На организацию</span>
                              )}
                              <span className="inline-block px-2 py-0.5 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded">
                                Именной
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                            {cert.organization_name}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                onClick={() => handleDownloadCertificate(cert.id)}
                                disabled={downloadingIds.has(cert.id) || deletingIds.has(cert.id)}
                                variant="ghost"
                                size="sm"
                              >
                                {downloadingIds.has(cert.id) ? 'Загрузка...' : 'Скачать'}
                              </Button>
                              <Button
                                onClick={() => handleDeleteClick(cert)}
                                disabled={downloadingIds.has(cert.id) || deletingIds.has(cert.id)}
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                              >
                                {deletingIds.has(cert.id) ? 'Удаление...' : 'Удалить'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Контент вкладки "Выдача сертификата на Организацию" */}
        {selectedTab === 'organization' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                Выдать сертификат на организацию
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Курс
                  </label>
                  {loadingCourses ? (
                    <div className="text-sm text-gray-500">Загрузка...</div>
                  ) : coursesToShow.length === 0 ? (
                    <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                      Нет доступных курсов
                    </div>
                  ) : (
                    <select
                      value={selectedCourseId}
                      onChange={(e) => handleCourseChange(e.target.value)}
                      disabled={loadingOrg}
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">-- Выберите курс --</option>
                      {coursesToShow.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.title} {course.category ? `(${course.category})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Сообщение, если курс выбран, но выдача недоступна */}
                {selectedCourseId && !canIssue && (
                  <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                    Сертификат для этого курса пока недоступен
                  </div>
                )}

                {/* Информационное сообщение - показываем только если можно выдать */}
                {canIssue && selectedCourseId && (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Будет сгенерирован сертификат на организацию без указания сотрудника.
                  </p>
                )}

                <div className="flex gap-3">
                  <Button
                    onClick={handleIssueOrgCertificate}
                    disabled={isIssueButtonDisabled()}
                    variant="primary"
                  >
                    {getIssueButtonText()}
                  </Button>
                </div>
              </div>
            </div>

            {/* Список сертификатов на организацию - показываем только при выбранном разрешенном курсе */}
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                Выданные сертификаты на организацию
              </h2>

              {!selectedCourseId ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                  Выберите курс, чтобы увидеть выданные сертификаты
                </div>
              ) : !canIssue ? (
                <div className="text-center py-8 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  Сертификаты для этого курса пока недоступны
                </div>
              ) : loadingCertificates ? (
                <div className="text-center py-8 text-gray-500">Загрузка...</div>
              ) : certificates.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  Сертификатов на организацию пока нет
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Дата выдачи
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Курс
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Организация
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Действия
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {certificates.map((cert) => (
                        <tr
                          key={cert.id}
                          className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                        >
                          <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                            {formatDate(cert.issued_at)}
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                            {cert.course_title || (cert.course ? (Array.isArray(cert.course) ? cert.course[0]?.title : cert.course.title) : null) || (
                              <span className="text-gray-500 dark:text-gray-400 italic">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                            <div className="flex items-center gap-2">
                              {cert.organization_name}
                              <span className="inline-block px-2 py-0.5 text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 rounded">
                                Организация
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                onClick={() => handleDownloadCertificate(cert.id)}
                                disabled={downloadingIds.has(cert.id) || deletingIds.has(cert.id)}
                                variant="ghost"
                                size="sm"
                              >
                                {downloadingIds.has(cert.id) ? 'Загрузка...' : 'Скачать'}
                              </Button>
                              <Button
                                onClick={() => handleDeleteClick(cert)}
                                disabled={downloadingIds.has(cert.id) || deletingIds.has(cert.id)}
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                              >
                                {deletingIds.has(cert.id) ? 'Удаление...' : 'Удалить'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Модальное окно подтверждения удаления */}
      <ConfirmCard
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, certificateId: null, certificateName: null })}
        onConfirm={() => {
          if (deleteConfirm.certificateId) {
            handleDeleteCertificate(deleteConfirm.certificateId)
          }
        }}
        title="Удалить сертификат?"
        message={`Вы уверены, что хотите удалить сертификат для ${deleteConfirm.certificateName}?\n\nЭто действие нельзя отменить. Сертификат будет удален из базы данных и хранилища.`}
        confirmText="Удалить"
        cancelText="Отмена"
        variant="danger"
      />
    </div>
  )
}
