/**
 * Секция генерации сертификатов (именных и на организацию).
 * Встраивается в Storage → категория "Сертификаты".
 */
import { useState, useEffect } from 'react'
import Button from '@/shared/ui/Button'
import ConfirmCard from '@/shared/ui/ConfirmCard'
import { authService } from '@/lib/authService'
import { generateCertificate, downloadCertificate, deleteCertificate } from '@/shared/api/marketplaceApi'
import { getProfiles, getCoursesList, getCertificates as getCertificatesApi, getOrgCertificates } from '@/shared/api/backendReads'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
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

type Employee = { id: string; full_name: string | null; email: string | null }
type Course   = { id: string; title: string; category: string | null }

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
  course?: { id: string; title: string } | null
}

export function CertificateGeneratorSection() {
  const { email } = useAuthInfo()
  const { currentOrganization, isLoading: orgLoading } = useOrganization()
  const organizationIdFromCtx = currentOrganization?.id ?? null
  const [selectedTab, setSelectedTab] = useState<'personal' | 'organization'>('personal')
  const [employees, setEmployees] = useState<Employee[]>([])
  const [allCourses, setAllCourses] = useState<Course[]>([])
  const [certificates, setCertificates] = useState<Certificate[]>([])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const organizationId = organizationIdFromCtx
  const [loading, setLoading] = useState(false)
  const [loadingOrg, setLoadingOrg] = useState(false)
  const [loadingEmployees, setLoadingEmployees] = useState(true)
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [loadingCertificates, setLoadingCertificates] = useState(false)
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set())
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean; certificateId: string | null; certificateName: string | null
  }>({ isOpen: false, certificateId: null, certificateName: null })

  const activeTabForFilter = selectedTab === 'personal' ? 'personal' : 'org'
  const filteredCourses = allCourses.filter(c => isCourseInGroup(c.title, activeTabForFilter, c.category))
  const selectedCourse = selectedCourseId ? filteredCourses.find(c => c.id === selectedCourseId) : null
  const canIssue = selectedCourse
    ? canIssueCertificateForCourse(selectedCourse.title, activeTabForFilter, selectedCourse.category)
    : false

  const getIssueButtonText = () => {
    if (selectedTab === 'personal' && loading) return 'Генерация...'
    if (selectedTab === 'organization' && loadingOrg) return 'Генерация...'
    if (!selectedCourseId) return 'Выберите курс'
    if (!canIssue) return 'Сертификат пока недоступен'
    return selectedTab === 'personal' ? 'Выдать сертификат' : 'Выдать сертификат на организацию'
  }

  const isIssueButtonDisabled = () => {
    if ((selectedTab === 'personal' && loading) || (selectedTab === 'organization' && loadingOrg)) return true
    if (!selectedCourseId || !canIssue) return true
    if (selectedTab === 'personal' && !selectedEmployeeId) return true
    return false
  }

  const formatDate = (d: string) => {
    try { return format(parseISO(d), 'dd.MM.yyyy', { locale: ru }) } catch { return d }
  }

  // Загрузка сотрудников для активной организации
  useEffect(() => {
    if (!email || orgLoading) return
    let mounted = true
    ;(async () => {
      setLoadingEmployees(true)
      const user = await authService.getCurrentUser()
      if (!user || !mounted) return
      if (!organizationId || !mounted) {
        setEmployees([])
        setLoadingEmployees(false)
        return
      }
      try {
        const profiles = await getProfiles({ organization_id: organizationId })
        const list = (profiles ?? [])
          .filter((p: any) => p.role === 'employee' && p.responsibility_area != null)
          .map((p: any) => ({ id: p.id, full_name: p.full_name, email: p.email }))
          .sort((a: any, b: any) => (a.full_name ?? '').localeCompare(b.full_name ?? ''))
        if (mounted) { setEmployees(list as Employee[]); setLoadingEmployees(false) }
      } catch (err) {
        console.warn('[CertificateGeneratorSection] profiles read failed:', err)
        if (mounted) { setEmployees([]); setLoadingEmployees(false) }
      }
    })()
    return () => { mounted = false }
  }, [email, orgLoading, organizationId])

  // Загрузка курсов
  useEffect(() => {
    let mounted = true
    ;(async () => {
      setLoadingCourses(true)
      try {
        const data = await getCoursesList({})
        const published = (data ?? [])
          .filter((c: any) => c.status === 'published')
          .map((c: any) => ({ id: c.id, title: c.title, category: c.category ?? null }))
          .sort((a: Course, b: Course) => a.title.localeCompare(b.title))
        if (mounted) { setAllCourses(published); setLoadingCourses(false) }
      } catch (err) {
        console.warn('[CertificateGeneratorSection] courses read failed:', err)
        if (mounted) { setAllCourses([]); setLoadingCourses(false) }
      }
    })()
    return () => { mounted = false }
  }, [])

  // Сброс при смене вкладки
  useEffect(() => {
    setSelectedCourseId('')
    setSelectedEmployeeId('')
    setCertificates([])
  }, [selectedTab])

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId)
    setCertificates([])
    if (selectedTab === 'personal') setSelectedEmployeeId('')
  }

  // Загрузка выданных сертификатов
  const loadCertificatesForCourse = async () => {
    if (!selectedCourseId || !organizationId) { setCertificates([]); return }
    const course = allCourses.find(c => c.id === selectedCourseId)
    if (!course) { setCertificates([]); return }
    const tab = selectedTab === 'personal' ? 'personal' : 'org'
    if (!canIssueCertificateForCourse(course.title, tab, course.category)) { setCertificates([]); return }

    setLoadingCertificates(true)
    try {
      if (selectedTab === 'personal') {
        const data = await getCertificatesApi({ organization_id: organizationId, course_id: selectedCourseId })
        const list = (data ?? []).map((c: any) => ({
          id: c.id,
          employee_id: c.employee_id ?? null,
          organization_id: c.organization_id,
          employee_name: c.employee_name ?? null,
          organization_name: c.organization_name ?? '',
          issued_at: c.issued_at,
          pdf_path: c.pdf_path ?? '',
          created_at: c.created_at ?? c.issued_at,
          course_id: c.course_id ?? null,
          course_title: c.course_title ?? null,
          course: c.course ?? null,
        })) as Certificate[]
        setCertificates(list)
      } else {
        const data = await getOrgCertificates({ organization_id: organizationId, course_id: selectedCourseId })
        const list = (data ?? []).map((c: any) => ({
          id: c.id,
          employee_id: null,
          organization_id: c.organization_id,
          employee_name: null,
          organization_name: c.organization_name ?? '',
          issued_at: c.issued_at,
          pdf_path: c.pdf_path ?? '',
          created_at: c.created_at ?? c.issued_at,
          course_id: c.course_id ?? null,
          course_title: c.course_title ?? null,
          course: c.course ?? null,
        })) as Certificate[]
        setCertificates(list)
      }
    } catch (err) {
      console.error(err); setCertificates([])
    } finally {
      setLoadingCertificates(false)
    }
  }

  useEffect(() => { loadCertificatesForCourse() }, [selectedCourseId, selectedTab, organizationId, allCourses])

  // Выдача именного сертификата
  const handleIssueCertificate = async () => {
    if (!selectedEmployeeId || !selectedCourse || !canIssue) return
    const courseKey = getCourseKey(selectedCourse.title, selectedCourse.category)
    if (!courseKey || !CERTIFICATE_ISSUE_WHITELIST.personal.has(courseKey)) { notify.warn('Сертификат для этого курса пока недоступен'); return }
    setLoading(true)
    try {
      const data = await generateCertificate({ employee_id: selectedEmployeeId, course_id: selectedCourse.id, course_title: selectedCourse.title, debug: false })
      if (data?.ok && data?.signed_url) {
        window.open(data.signed_url, '_blank')
        setSelectedEmployeeId('')
        await loadCertificatesForCourse()
        notify.success('Сертификат успешно выдан!')
      } else { notify.error(`Ошибка: ${data?.error || 'Не удалось сгенерировать сертификат'}`) }
    } catch (err) { handleApiError(err, 'Не удалось сгенерировать сертификат') }
    finally { setLoading(false) }
  }

  // Выдача сертификата на организацию
  const handleIssueOrgCertificate = async () => {
    if (!selectedCourse || !organizationId || !canIssue) return
    const courseKey = getCourseKey(selectedCourse.title, selectedCourse.category)
    if (!courseKey || !CERTIFICATE_ISSUE_WHITELIST.org.has(courseKey)) { notify.warn('Сертификат для этого курса пока недоступен'); return }
    setLoadingOrg(true)
    try {
      const data = await generateCertificate({ type: 'org_antiterror', organization_id: organizationId, course_id: selectedCourse.id, course_title: selectedCourse.title, debug: false })
      if (data?.ok && data?.signed_url) {
        window.open(data.signed_url, '_blank')
        await loadCertificatesForCourse()
        notify.success('Сертификат на организацию успешно выдан!')
      } else { notify.error(`Ошибка: ${data?.error || 'Не удалось сгенерировать'}`) }
    } catch (err) { handleApiError(err, 'Не удалось сгенерировать сертификат') }
    finally { setLoadingOrg(false) }
  }

  // Скачать
  const handleDownloadCertificate = async (id: string) => {
    setDownloadingIds(p => new Set(p).add(id))
    try {
      const data = await downloadCertificate(id)
      if (!data?.ok) { notify.error(`Ошибка: ${data?.error || 'Ошибка загрузки'}`); return }
      window.open(data.signed_url, '_blank')
    } catch (err) { handleApiError(err, 'Не удалось скачать сертификат') }
    finally { setDownloadingIds(p => { const n = new Set(p); n.delete(id); return n }) }
  }

  // Удалить
  const handleDeleteCertificate = async (id: string) => {
    const cert = certificates.find(c => c.id === id)
    if (!cert) return
    setDeletingIds(p => new Set(p).add(id))
    try {
      const data = await deleteCertificate(id, cert.employee_id === null ? 'org' : 'employee')
      if (!data?.ok) throw new Error(data?.error || 'Ошибка')
      await loadCertificatesForCourse()
      notify.success('Сертификат успешно удалён')
    } catch (err) { handleApiError(err, 'Не удалось удалить сертификат') }
    finally {
      setDeletingIds(p => { const n = new Set(p); n.delete(id); return n })
      setDeleteConfirm({ isOpen: false, certificateId: null, certificateName: null })
    }
  }

  const handleDeleteClick = (cert: Certificate) => {
    const name = cert.employee_name || cert.organization_name || 'Сертификат'
    setDeleteConfirm({ isOpen: true, certificateId: cert.id, certificateName: `${name} (${formatDate(cert.issued_at)})` })
  }

  const tabs = [
    { id: 'personal', label: 'Именной сертификат' },
    { id: 'organization', label: 'На организацию' },
  ] as const

  return (
    <div className="space-y-6">
      {/* Подвкладки именной / на организацию */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700 pb-3">
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelectedTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              selectedTab === tab.id
                ? 'bg-primary text-white shadow-md'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Форма выдачи */}
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">
          {selectedTab === 'personal' ? 'Выдать именной сертификат' : 'Выдать сертификат на организацию'}
        </h3>

        {/* Выбор курса */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Курс</label>
          {loadingCourses ? (
            <p className="text-sm text-gray-500">Загрузка...</p>
          ) : filteredCourses.length === 0 ? (
            <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
              Нет доступных курсов
            </div>
          ) : (
            <select
              value={selectedCourseId}
              onChange={e => handleCourseChange(e.target.value)}
              disabled={loading || loadingOrg}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white disabled:opacity-50"
            >
              <option value="">-- Выберите курс --</option>
              {filteredCourses.map(c => (
                <option key={c.id} value={c.id}>{c.title}{c.category ? ` (${c.category})` : ''}</option>
              ))}
            </select>
          )}
        </div>

        {/* Выбор сотрудника (только для personal + canIssue) */}
        {selectedTab === 'personal' && canIssue && selectedCourseId && (
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Сотрудник (только ответственные лица)
            </label>
            {loadingEmployees ? (
              <p className="text-sm text-gray-500">Загрузка...</p>
            ) : employees.length === 0 ? (
              <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                Нет ответственных лиц. Назначьте их в разделе «О компании».
              </div>
            ) : (
              <select
                value={selectedEmployeeId}
                onChange={e => setSelectedEmployeeId(e.target.value)}
                disabled={loading}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white disabled:opacity-50"
              >
                <option value="">-- Выберите сотрудника --</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.full_name || emp.email || emp.id}</option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Предупреждение о недоступности */}
        {selectedCourseId && !canIssue && (
          <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
            Сертификат для этого курса пока недоступен
          </div>
        )}

        {/* Подсказка для org */}
        {selectedTab === 'organization' && canIssue && selectedCourseId && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Будет сгенерирован сертификат на организацию без указания сотрудника.
          </p>
        )}

        <Button
          onClick={selectedTab === 'personal' ? handleIssueCertificate : handleIssueOrgCertificate}
          disabled={isIssueButtonDisabled()}
          variant="primary"
        >
          {getIssueButtonText()}
        </Button>
      </div>

      {/* Список выданных сертификатов */}
      <div>
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
          {selectedTab === 'personal' ? 'Выданные именные сертификаты' : 'Выданные сертификаты на организацию'}
        </h3>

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
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">Сертификатов пока нет</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Дата</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Курс</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                    {selectedTab === 'personal' ? 'Сотрудник' : 'Организация'}
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Действия</th>
                </tr>
              </thead>
              <tbody>
                {certificates.map(cert => (
                  <tr key={cert.id} className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800">
                    <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">{formatDate(cert.issued_at)}</td>
                    <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                      {cert.course_title || (cert.course ? (Array.isArray(cert.course) ? cert.course[0]?.title : cert.course.title) : null) || (
                        <span className="text-gray-400 italic">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <span>{selectedTab === 'personal' ? (cert.employee_name || '—') : cert.organization_name}</span>
                        <span className={`px-2 py-0.5 text-xs font-medium rounded ${
                          selectedTab === 'personal'
                            ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300'
                            : 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300'
                        }`}>
                          {selectedTab === 'personal' ? 'Именной' : 'Организация'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button onClick={() => handleDownloadCertificate(cert.id)} disabled={downloadingIds.has(cert.id) || deletingIds.has(cert.id)} variant="ghost" size="sm">
                          {downloadingIds.has(cert.id) ? 'Загрузка...' : 'Скачать'}
                        </Button>
                        <Button onClick={() => handleDeleteClick(cert)} disabled={downloadingIds.has(cert.id) || deletingIds.has(cert.id)} variant="ghost" size="sm" className="text-red-600 hover:text-red-700 dark:text-red-400">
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

      <ConfirmCard
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, certificateId: null, certificateName: null })}
        onConfirm={() => { if (deleteConfirm.certificateId) handleDeleteCertificate(deleteConfirm.certificateId) }}
        title="Удалить сертификат?"
        message={`Вы уверены, что хотите удалить сертификат для ${deleteConfirm.certificateName}?\n\nЭто действие нельзя отменить.`}
        confirmText="Удалить"
        cancelText="Отмена"
        variant="danger"
      />
    </div>
  )
}
