import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { authService } from '@/lib/authService'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import {
  approveAccessRequest,
  approveCoursePurchase,
} from '@/shared/api/requestsApi'
import { generateCertificate, downloadCertificate } from '@/shared/api/marketplaceApi'
import {
  getAccessRequests as fetchAccessRequests,
  getCoursePurchaseRequests as fetchCoursePurchaseRequests,
  getJournalRequests as fetchJournalRequests,
  getIntegrationRequests as fetchIntegrationRequests,
} from '@/shared/api/backendReads'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import type { InvoiceData, InvoiceItem } from '@/entities/invoice/types'
import { InvoicePreview } from '@/entities/invoice/ui/InvoicePreview'
import { generateInvoiceDocx } from '@/entities/invoice/lib/generateInvoiceDocx'
import { generateInvoiceNumber, formatInvoiceDate } from '@/entities/invoice/utils'
import {
  getCertificateTemplateKeyByCourse,
  isPersonalCertificateTemplate,
  isOrganizationCertificateTemplate,
  CertificateTemplateType,
} from '@/config/courseCertificateConfig'
import type { JournalRequest as ApiJournalRequest, JournalRequestPayload } from '@/shared/api/journalRequests'

type AccessRequest = {
  id: string
  email: string
  phone: string | null
  company_name: string | null
  target_company_id: string | null
  message: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  type?: 'access_request'
}

type CertificateDraftEmployee = {
  fullName: string
  position: string
}

type CertificateIssuedEmployee = {
  fullName: string
  position: string
  certificate_id?: string
  issued_at?: string
  pdf_path?: string
}

type OrganizationCertificate = {
  required: boolean
  status?: 'pending' | 'issued'
  certificate_id?: string
  issued_at?: string
  pdf_path?: string
}

type CoursePurchaseRequest = {
  id: string
  course_title: string
  course_category: string | null
  company_name: string
  bin: string
  legal_address?: string | null
  iban?: string | null
  bank_name?: string | null
  bic: string | null
  employees_count: number
  contact_person: string
  contact_position?: string | null
  contact_email: string
  contact_phone: string
  comment: string | null
  invoice_data?: any | null  // JSON данные счета
  courses_data?: any[] | null  // JSON массив всех курсов
  certificates_draft?: Record<string, CertificateDraftEmployee[]> | null  // Данные сотрудников для сертификатов: { [courseTitle]: [{ fullName, position }] }
  certificates_issued?: Record<string, CertificateIssuedEmployee[]> | null  // Выданные сертификаты: { [courseTitle]: [{ fullName, position, certificate_id?, issued_at?, pdf_path? }] }
  organization_certificates_draft?: Record<string, OrganizationCertificate> | null  // Сертификаты на организацию: { [courseTitle]: { required, status?, certificate_id?, issued_at?, pdf_path? } }
  status: 'pending' | 'in_progress' | 'approved' | 'rejected' | 'completed'
  created_at: string
  type?: 'course_purchase'
}

type JournalRequest = ApiJournalRequest & { type?: 'journal_request' }

type IntegrationRequest = {
  id: string
  org_id: string
  org_name: string
  contact_name: string
  contact_phone: string
  comment: string | null
  status: 'new' | 'in_progress' | 'done'
  created_at: string
  type?: 'integration_request'
}

type CombinedRequest = AccessRequest | CoursePurchaseRequest | JournalRequest | IntegrationRequest

export default function SuperAdminAccessRequests() {
  useAuthInfo()
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([])
  const [coursePurchaseRequests, setCoursePurchaseRequests] = useState<CoursePurchaseRequest[]>([])
  const [journalRequests, setJournalRequests] = useState<JournalRequest[]>([])
  const [integrationRequests, setIntegrationRequests] = useState<IntegrationRequest[]>([])
  const [requestTypeFilter, setRequestTypeFilter] = useState<'all' | 'access' | 'course_purchase' | 'journal_request' | 'integration_request'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<CombinedRequest | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [showInvoice, setShowInvoice] = useState(false)
  const [selectedRequestIds, setSelectedRequestIds] = useState<Set<string>>(new Set())
  const [issuingCertificate, setIssuingCertificate] = useState<{ requestId: string; courseTitle: string; index: number } | null>(null)
  const [issuingOrgCertificate, setIssuingOrgCertificate] = useState<{ requestId: string; courseTitle: string } | null>(null)
  const [downloadingCertificate, setDownloadingCertificate] = useState<string | null>(null)
  const [downloadingOrgCertificate, setDownloadingOrgCertificate] = useState<string | null>(null)
  const [approvingRequestId, setApprovingRequestId] = useState<string | null>(null)

  // Функция для скачивания файла по URL
  const downloadFile = async (url: string, filename: string) => {
    try {
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error('Ошибка загрузки файла')
      }
      const blob = await response.blob()
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(blobUrl)
    } catch (err) {
      console.error('Error downloading file:', err)
      throw err
    }
  }

  // Загрузка заявок из базы данных
  useEffect(() => {
    loadRequests()
  }, [])

  async function loadRequests() {
    setLoading(true)
    setError(null)
    try {
      const [accessRaw, purchasesRaw, journalsRaw, integrationsRaw] = await Promise.all([
        fetchAccessRequests(),
        fetchCoursePurchaseRequests(),
        fetchJournalRequests(),
        fetchIntegrationRequests(),
      ])

      setAccessRequests(
        accessRaw.map<AccessRequest>((r) => ({
          id: r.id,
          email: r.email ?? '',
          phone: null,
          company_name: r.company_name ?? null,
          target_company_id: r.target_company_id ?? null,
          message: null,
          status: ((r.status as AccessRequest['status']) ?? 'pending'),
          created_at: r.created_at ?? '',
          type: 'access_request',
        })),
      )

      setCoursePurchaseRequests(
        purchasesRaw.map<CoursePurchaseRequest>((r) => ({
          id: r.id,
          course_title: r.course_title ?? '',
          course_category: r.course_category,
          company_name: r.company_name ?? '',
          bin: r.bin ?? '',
          legal_address: r.legal_address,
          iban: r.iban,
          bank_name: r.bank_name,
          bic: r.bic,
          employees_count: r.employees_count ?? 0,
          contact_person: r.contact_person ?? '',
          contact_position: r.contact_position,
          contact_email: r.contact_email ?? '',
          contact_phone: r.contact_phone ?? '',
          comment: r.comment,
          invoice_data: (r.invoice_data as CoursePurchaseRequest['invoice_data']) ?? null,
          courses_data: (r.courses_data as CoursePurchaseRequest['courses_data']) ?? null,
          certificates_draft:
            (r.certificates_draft as CoursePurchaseRequest['certificates_draft']) ?? null,
          certificates_issued:
            (r.certificates_issued as CoursePurchaseRequest['certificates_issued']) ?? null,
          organization_certificates_draft:
            (r.organization_certificates_draft as CoursePurchaseRequest['organization_certificates_draft']) ?? null,
          status: ((r.status as CoursePurchaseRequest['status']) ?? 'pending'),
          created_at: r.created_at ?? '',
          type: 'course_purchase',
        })),
      )

      setJournalRequests(
        journalsRaw.map<JournalRequest>((r) => ({
          id: r.id,
          org_id: r.org_id ?? '',
          org_name: r.org_name ?? null,
          created_by_user_id: r.created_by_user_id ?? null,
          created_by_name: r.created_by_name ?? null,
          created_by_position: r.created_by_position ?? null,
          payload: { journal_title: '', journal_type: '', legal_basis: '' },
          status: ((r.status as JournalRequest['status']) ?? 'pending'),
          created_at: r.created_at ?? '',
          type: 'journal_request',
        })),
      )

      setIntegrationRequests(
        integrationsRaw.map<IntegrationRequest>((r) => ({
          id: r.id,
          org_id: r.org_id ?? '',
          org_name: r.org_name ?? '',
          contact_name: r.contact_name ?? '',
          contact_phone: r.contact_phone ?? '',
          comment: r.comment,
          status: ((r.status as IntegrationRequest['status']) ?? 'new'),
          created_at: r.created_at ?? '',
          type: 'integration_request',
        })),
      )
    } catch (err) {
      console.error('Error loading requests:', err)
      setError('Ошибка загрузки заявок')
    } finally {
      setLoading(false)
    }
  }

  // Объединенный список заявок
  const allRequests: CombinedRequest[] = [
    ...accessRequests,
    ...coursePurchaseRequests,
    ...journalRequests,
    ...integrationRequests,
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  // Фильтрация по типу
  const filteredRequests = requestTypeFilter === 'all'
    ? allRequests
    : requestTypeFilter === 'access'
    ? allRequests.filter(r => r.type === 'access_request')
    : requestTypeFilter === 'course_purchase'
    ? allRequests.filter(r => r.type === 'course_purchase')
    : requestTypeFilter === 'journal_request'
    ? allRequests.filter(r => r.type === 'journal_request')
    : allRequests.filter(r => r.type === 'integration_request')

  async function handleUpdateCoursePurchaseStatus(id: string, newStatus: CoursePurchaseRequest['status']) {
    if (newStatus === 'approved') {
      await handleApproveCoursePurchase(id);
      return;
    }
    try {
      await apiClient.patch(`/functions/v1/course-purchase-requests/${id}/status`, {
        status: newStatus,
      });
      notify.success('Статус заявки обновлён');
      await loadRequests();
    } catch (err) {
      handleApiError(err, 'Не удалось сменить статус заявки');
    }
  }

  async function handleApproveCoursePurchase(id: string) {
    setApprovingRequestId(id);
    try {
      const data = await approveCoursePurchase(id);

      if (data.ok === false) {
        const errorMsg = data.error || data.where || 'Неизвестная ошибка';
        notify.error(`Ошибка одобрения заявки: ${errorMsg}`);
        return;
      }

      const coursesList = data.courses_granted && data.courses_granted.length > 0
        ? data.courses_granted.join(', ')
        : 'курсам';

      if (data.email_sent) {
        notify.success(
          `Заявка одобрена. ${data.user_created ? 'Создан новый аккаунт' : 'Использован существующий аккаунт'}. Доступ к курсам: ${coursesList}. Письмо отправлено.`,
        );
      } else {
        notify.warn(
          `Заявка одобрена, доступ к курсам выдан (${coursesList}), но письмо не отправлено. ${data.email_error ? `Ошибка: ${data.email_error}` : ''}`,
        );
      }
      await loadRequests();
    } catch (err) {
      console.error('Error approving course purchase request:', err);
      handleApiError(err, 'Не удалось одобрить заявку на покупку курса');
    } finally {
      setApprovingRequestId(null);
    }
  }

  async function handleApprove(id: string, type?: string) {
    if (type === 'course_purchase') {
      await handleApproveCoursePurchase(id)
      return
    }

    setApprovingRequestId(id)
    try {
      const data = await approveAccessRequest(id)

      if (data.ok === false) {
        const errorMsg = data.error || data.where || 'Неизвестная ошибка'
        notify.error(`Ошибка одобрения заявки: ${errorMsg}`)
        return
      }

      if (data.warning) {
        notify.warn(
          `Заявка одобрена, аккаунт создан, но письмо не отправлено. Ошибка: ${data.email_error || 'Неизвестная ошибка'}. Пользователь: ${data.email || id}`,
        )
      } else {
        notify.success(`Заявка одобрена. Аккаунт создан для ${data.email || 'пользователя'}.`)
      }
      await loadRequests()
    } catch (err) {
      console.error('Error approving request:', err)
      handleApiError(err, 'Не удалось одобрить заявку на доступ')
    } finally {
      setApprovingRequestId(null)
    }
  }

  // Отклонение заявки. Backend endpoint reject пока не реализован для access/journal.
  async function handleReject(id: string, type?: string) {
    if (type === 'course_purchase') {
      await handleUpdateCoursePurchaseStatus(id, 'rejected')
      return
    }
    if (type === 'journal_request') {
      try {
        await apiClient.patch(`/functions/v1/journal-requests/${id}/reject`, {})
        notify.success('Заявка на журнал отклонена')
        await loadRequests()
      } catch (err) {
        handleApiError(err, 'Не удалось отклонить заявку на журнал')
      }
      return
    }

    try {
      await apiClient.post('/functions/v1/reject-access-request', { request_id: id })
      notify.success('Заявка на доступ отклонена')
      await loadRequests()
    } catch (err) {
      handleApiError(err, 'Не удалось отклонить заявку на доступ')
    }
  }

  // Переключение выбора заявки
  const toggleRequestSelection = (id: string) => {
    setSelectedRequestIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  // Выбрать все заявки
  const selectAllRequests = () => {
    setSelectedRequestIds(new Set(filteredRequests.map(r => r.id)))
  }

  // Снять выбор со всех заявок
  const deselectAllRequests = () => {
    setSelectedRequestIds(new Set())
  }

  // Массовое удаление выбранных заявок.
  // Backend пока не предоставляет batch-DELETE, поэтому показываем ошибку «не реализовано».
  const handleBulkDelete = async () => {
    if (selectedRequestIds.size === 0) {
      notify.warn('Выберите заявки для удаления')
      return
    }

    if (!confirm(`Вы уверены, что хотите удалить ${selectedRequestIds.size} заявок?`)) {
      return
    }

    try {
      const toDelete = filteredRequests.filter((r) => selectedRequestIds.has(r.id))
      const tasks = toDelete.map(async (r) => {
        const t = (r as any).type
        if (t === 'course_purchase') {
          return apiClient.delete(`/functions/v1/course-purchase-requests/${r.id}`)
        }
        if (t === 'journal_request') {
          return apiClient.delete(`/functions/v1/journal-requests/${r.id}`)
        }
        if (t === 'integration_request') {
          return apiClient.delete(`/functions/v1/integration-requests/${r.id}`)
        }
        return apiClient.delete(`/functions/v1/access-requests/${r.id}`)
      })
      await Promise.allSettled(tasks)
      notify.success(`Удалено заявок: ${toDelete.length}`)
      setSelectedRequestIds(new Set())
      await loadRequests()
    } catch (err) {
      handleApiError(err, 'Не удалось удалить выбранные заявки')
    }
  }

  async function handleDelete(id: string, type?: string) {
    if (type === 'course_purchase') {
      try {
        await apiClient.delete(`/functions/v1/course-purchase-requests/${id}`)
        notify.success('Заявка на покупку курса удалена')
        await loadRequests()
      } catch (err) {
        handleApiError(err, 'Не удалось удалить заявку на покупку курса')
      }
      return
    }
    if (type === 'journal_request') {
      try {
        await apiClient.delete(`/functions/v1/journal-requests/${id}`)
        notify.success('Заявка на журнал удалена')
        await loadRequests()
      } catch (err) {
        handleApiError(err, 'Не удалось удалить заявку на журнал')
      }
      return
    }
    if (type === 'integration_request') {
      try {
        await apiClient.delete(`/functions/v1/integration-requests/${id}`)
        notify.success('Заявка на подключение 1С удалена')
        await loadRequests()
      } catch (err) {
        handleApiError(err, 'Не удалось удалить заявку на подключение 1С')
      }
      return
    }

    try {
      await apiClient.delete(`/functions/v1/access-requests/${id}`)
      notify.success('Заявка на доступ удалена')
      await loadRequests()
    } catch (err) {
      handleApiError(err, 'Не удалось удалить заявку на доступ')
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="h2 mb-2">Заявки</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Управление заявками на доступ и покупку курсов
          </p>
        </div>
        <div className="flex gap-2">
          {selectedRequestIds.size > 0 && (
            <>
              <Button 
                onClick={handleBulkDelete} 
                variant="outline" 
                size="sm"
                className="border-red-500 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                🗑️ Удалить выбранные ({selectedRequestIds.size})
              </Button>
              <Button 
                onClick={deselectAllRequests} 
                variant="outline" 
                size="sm"
              >
                Снять выбор
              </Button>
            </>
          )}
          {filteredRequests.length > 0 && selectedRequestIds.size === 0 && (
            <Button 
              onClick={selectAllRequests} 
              variant="outline" 
              size="sm"
            >
              Выбрать все
            </Button>
          )}
          <Button onClick={loadRequests} variant="outline" size="sm">
            🔄 Обновить
          </Button>
        </div>
      </div>

      {/* Фильтры */}
      <div className="flex gap-2 mb-6 flex-wrap">
        <Button
          variant={requestTypeFilter === 'all' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setRequestTypeFilter('all')}
        >
          Все ({allRequests.length})
        </Button>
        <Button
          variant={requestTypeFilter === 'access' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setRequestTypeFilter('access')}
        >
          На доступ ({accessRequests.length})
        </Button>
        <Button
          variant={requestTypeFilter === 'course_purchase' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setRequestTypeFilter('course_purchase')}
        >
          На покупку курсов ({coursePurchaseRequests.length})
        </Button>
        <Button
          variant={requestTypeFilter === 'journal_request' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setRequestTypeFilter('journal_request')}
        >
          Запрос журнала ({journalRequests.length})
        </Button>
        <Button
          variant={requestTypeFilter === 'integration_request' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setRequestTypeFilter('integration_request')}
        >
          Подключение 1С ({integrationRequests.length})
        </Button>
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      ) : error ? (
        <div className="text-center py-12 text-red-500">{error}</div>
      ) : filteredRequests.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          Заявок пока нет
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((request) => {
            // Рендерим заявку «Подключение 1С»
            if (request.type === 'integration_request') {
              const ir = request as IntegrationRequest
              const statusLabels: Record<IntegrationRequest['status'], string> = {
                new: 'Новая',
                in_progress: 'В работе',
                done: 'Выполнена',
              }
              const statusVariants: Record<IntegrationRequest['status'], 'warning' | 'info' | 'success'> = {
                new: 'warning',
                in_progress: 'info',
                done: 'success',
              }
              return (
                <Card
                  key={ir.id}
                  padding="md"
                  className={`hover:shadow-lg transition-shadow border-l-4 border-l-indigo-500 ${
                    selectedRequestIds.has(ir.id) ? 'ring-2 ring-primary' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedRequestIds.has(ir.id)}
                      onChange={(e) => {
                        e.stopPropagation()
                        toggleRequestSelection(ir.id)
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary focus:ring-2 mt-1 flex-shrink-0"
                    />
                    <div
                      className="flex-1 cursor-pointer"
                      onClick={() => {
                        setSelectedRequest(ir)
                        setIsDetailModalOpen(true)
                      }}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <Badge variant="info" size="sm" className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                              Подключение 1С
                            </Badge>
                            <Badge variant={statusVariants[ir.status]} size="sm">
                              {statusLabels[ir.status]}
                            </Badge>
                          </div>
                          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">
                            {ir.org_name || '—'}
                          </h3>
                          <div className="text-sm text-gray-600 dark:text-gray-400 space-y-0.5">
                            <p>👤 {ir.contact_name}</p>
                            <p>📞 {ir.contact_phone}</p>
                            {ir.comment && <p>💬 {ir.comment}</p>}
                          </div>
                          <p className="text-xs text-gray-400 mt-2">
                            📅 {new Date(ir.created_at).toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' })}
                            {' '}в{' '}
                            {new Date(ir.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <div
                          className="flex items-center gap-2 lg:flex-col lg:items-end"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={ir.status}
                            onChange={async (e) => {
                              const newStatus = e.target.value as IntegrationRequest['status']
                              try {
                                await apiClient.patch(`/functions/v1/integration-requests/${ir.id}`, {
                                  status: newStatus,
                                })
                                notify.success('Статус обновлён')
                                await loadRequests()
                              } catch (err) {
                                handleApiError(err, 'Не удалось обновить статус заявки')
                              }
                            }}
                            className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/50"
                          >
                            <option value="new">Новая</option>
                            <option value="in_progress">В работе</option>
                            <option value="done">Выполнена</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              )
            }

            // Рендерим заявку «Запрос журнала»
            if (request.type === 'journal_request') {
              const jr = request as JournalRequest
              const payload = (jr.payload || {}) as JournalRequestPayload
              return (
                <Card
                  key={jr.id}
                  padding="md"
                  className={`hover:shadow-lg transition-shadow border-l-4 border-l-amber-500 ${
                    selectedRequestIds.has(jr.id) ? 'ring-2 ring-primary' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 mb-3">
                    <input
                      type="checkbox"
                      checked={selectedRequestIds.has(jr.id)}
                      onChange={(e) => {
                        e.stopPropagation()
                        toggleRequestSelection(jr.id)
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary focus:ring-2 mt-1"
                    />
                    <div
                      className="flex-1 cursor-pointer"
                      onClick={() => {
                        setSelectedRequest(jr)
                        setIsDetailModalOpen(true)
                      }}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-start justify-between mb-3">
                            <div>
                              <Badge variant="info" size="sm" className="mb-2">
                                Запрос журнала
                              </Badge>
                              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                                {payload.journal_title || '—'}
                              </h3>
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                🏢 {jr.org_name || '—'}
                              </p>
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                👤 {jr.created_by_name || '—'} {jr.created_by_position ? `• ${jr.created_by_position}` : ''}
                              </p>
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                Тип: {payload.journal_type || '—'}
                              </p>
                            </div>
                            <Badge
                              variant={
                                jr.status === 'pending' ? 'warning' : jr.status === 'approved' ? 'success' : 'error'
                              }
                              size="md"
                            >
                              {jr.status === 'pending' && 'Ожидает'}
                              {jr.status === 'approved' && 'Одобрена'}
                              {jr.status === 'rejected' && 'Отклонена'}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            📅 {new Date(jr.created_at).toLocaleString('ru-RU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        {jr.status === 'pending' && (
                          <div className="flex flex-col lg:flex-row gap-2" onClick={(e) => e.stopPropagation()}>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={async () => {
                                try {
                                  await apiClient.patch(`/functions/v1/journal-requests/${jr.id}/approve`, {})
                                  notify.success('Заявка на журнал одобрена')
                                  await loadRequests()
                                } catch (err) {
                                  handleApiError(err, 'Не удалось одобрить заявку на журнал')
                                }
                              }}
                            >
                              ✓ Одобрить
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => handleReject(jr.id, 'journal_request')}>
                              ✕ Отклонить
                            </Button>
                          </div>
                        )}
                        {(jr.status === 'approved' || jr.status === 'rejected') && (
                          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                            <Button variant="outline" size="sm" onClick={() => handleDelete(jr.id, 'journal_request')}>
                              🗑️ Удалить
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              )
            }

            // Рендерим заявку на покупку курса
            if (request.type === 'course_purchase') {
              const courseRequest = request as CoursePurchaseRequest
              const coursesCount = courseRequest.courses_data?.length || 1
              const invoiceData = courseRequest.invoice_data as InvoiceData | null
              return (
                <Card
                  key={courseRequest.id}
                  padding="md"
                  className={`hover:shadow-lg transition-shadow border-l-4 border-l-blue-500 ${
                    selectedRequestIds.has(courseRequest.id) ? 'ring-2 ring-primary' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 mb-3">
                    <input
                      type="checkbox"
                      checked={selectedRequestIds.has(courseRequest.id)}
                      onChange={(e) => {
                        e.stopPropagation()
                        toggleRequestSelection(courseRequest.id)
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary focus:ring-2 mt-1"
                    />
                    <div 
                      className="flex-1 cursor-pointer"
                      onClick={() => {
                        setSelectedRequest(courseRequest)
                        setIsDetailModalOpen(true)
                      }}
                    >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <Badge variant="info" size="sm" className="mb-2">
                            Покупка курса{coursesCount > 1 ? ` (${coursesCount})` : ''}
                          </Badge>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                            {coursesCount > 1 
                              ? `${coursesCount} курсов` 
                              : courseRequest.course_title}
                          </h3>
                          {coursesCount === 1 && (
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                              {courseRequest.course_category}
                            </p>
                          )}
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            🏢 {courseRequest.company_name}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            👤 {courseRequest.contact_person} • 📧 {courseRequest.contact_email}
                          </p>
                          {invoiceData && (
                            <p className="text-sm font-semibold text-primary mt-1">
                              💰 Итого: {invoiceData.totalAmount.toLocaleString('ru-RU')} {invoiceData.currency}
                            </p>
                          )}
                        </div>
                        <Badge
                          variant={
                            courseRequest.status === 'pending'
                              ? 'warning'
                              : courseRequest.status === 'approved' || courseRequest.status === 'completed'
                              ? 'success'
                              : courseRequest.status === 'rejected'
                              ? 'error'
                              : 'info'
                          }
                          size="md"
                        >
                          {courseRequest.status === 'pending' && 'Ожидает'}
                          {courseRequest.status === 'in_progress' && 'В работе'}
                          {courseRequest.status === 'approved' && 'Одобрена'}
                          {courseRequest.status === 'rejected' && 'Отклонена'}
                          {courseRequest.status === 'completed' && 'Завершена'}
                        </Badge>
                      </div>

                      <div className="mb-3">
                        <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          📅 Подана:
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {new Date(courseRequest.created_at).toLocaleString('ru-RU', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>

                    {courseRequest.status === 'pending' && (
                      <div className="flex flex-col lg:flex-row gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="primary"
                          onClick={() => handleApproveCoursePurchase(courseRequest.id)}
                          className="w-full lg:w-auto"
                          disabled={approvingRequestId === courseRequest.id}
                        >
                          {approvingRequestId === courseRequest.id ? (
                            <>⏳ Обработка...</>
                          ) : (
                            <>✓ Одобрить</>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleReject(courseRequest.id, 'course_purchase')}
                          className="w-full lg:w-auto"
                        >
                          ✕ Отклонить
                        </Button>
                      </div>
                    )}

                    {courseRequest.status === 'approved' && (
                      <div className="flex flex-col lg:flex-row gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="outline"
                          onClick={() => handleUpdateCoursePurchaseStatus(courseRequest.id, 'completed')}
                          className="w-full lg:w-auto"
                          disabled={approvingRequestId === courseRequest.id}
                        >
                          ✓ Завершить
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleDelete(courseRequest.id, 'course_purchase')}
                          className="w-full lg:w-auto"
                        >
                          🗑️ Удалить
                        </Button>
                      </div>
                    )}
                    </div>
                  </div>
                </div>
                </Card>
              )
            }

            // Рендерим заявку на доступ
            const accessRequest = request as AccessRequest
            return (
              <Card
                key={accessRequest.id}
                padding="md"
                className={`hover:shadow-lg transition-shadow ${
                  selectedRequestIds.has(accessRequest.id) ? 'ring-2 ring-primary' : ''
                }`}
              >
                <div className="flex items-start gap-3 mb-3">
                  <input
                    type="checkbox"
                    checked={selectedRequestIds.has(accessRequest.id)}
                    onChange={(e) => {
                      e.stopPropagation()
                      toggleRequestSelection(accessRequest.id)
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary focus:ring-2 mt-1"
                  />
                  <div 
                    className="flex-1 cursor-pointer"
                    onClick={() => {
                      setSelectedRequest(accessRequest)
                      setIsDetailModalOpen(true)
                    }}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                              {accessRequest.company_name || 'Без названия компании'}
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              📧 {accessRequest.email}
                            </p>
                            {accessRequest.phone && (
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                📞 {accessRequest.phone}
                              </p>
                            )}
                          </div>
                          <Badge
                            variant={
                              accessRequest.status === 'pending'
                                ? 'warning'
                                : accessRequest.status === 'approved'
                                ? 'success'
                                : 'error'
                            }
                            size="md"
                          >
                            {accessRequest.status === 'pending' && 'Ожидает'}
                            {accessRequest.status === 'approved' && 'Одобрена'}
                            {accessRequest.status === 'rejected' && 'Отклонена'}
                          </Badge>
                        </div>

                        <div className="mb-3">
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            📅 Подана:
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {new Date(accessRequest.created_at).toLocaleString('ru-RU', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>

                        {accessRequest.message && (
                          <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                              💬 Сообщение:
                            </p>
                            <p className="text-sm text-gray-700 dark:text-gray-300">
                              {accessRequest.message}
                            </p>
                          </div>
                        )}
                      </div>

                      {accessRequest.status === 'pending' && (
                        <div className="flex flex-col lg:flex-row gap-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="primary"
                            onClick={async () => {
                              console.log("CLICK APPROVE BUTTON", accessRequest.id);
                              await handleApprove(accessRequest.id);
                            }}
                            className="w-full lg:w-auto"
                            disabled={approvingRequestId === accessRequest.id}
                          >
                            {approvingRequestId === accessRequest.id ? (
                              <>⏳ Обработка...</>
                            ) : (
                              <>✓ Одобрить</>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => handleReject(accessRequest.id)}
                            className="w-full lg:w-auto"
                            disabled={approvingRequestId === accessRequest.id}
                          >
                            ✕ Отклонить
                          </Button>
                        </div>
                      )}

                      {accessRequest.status === 'approved' && (
                        <div className="flex flex-col lg:flex-row gap-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="outline"
                            onClick={() => handleReject(accessRequest.id)}
                            className="w-full lg:w-auto"
                          >
                            ✕ Отклонить
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => handleDelete(accessRequest.id)}
                            className="w-full lg:w-auto"
                          >
                            🗑️ Удалить
                          </Button>
                        </div>
                      )}

                      {accessRequest.status === 'rejected' && (
                        <div className="flex flex-col lg:flex-row gap-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="primary"
                            onClick={async () => {
                              console.log("CLICK APPROVE BUTTON (rejected)", accessRequest.id);
                              await handleApprove(accessRequest.id);
                            }}
                            className="w-full lg:w-auto"
                            disabled={approvingRequestId === accessRequest.id}
                          >
                            {approvingRequestId === accessRequest.id ? (
                              <>⏳ Обработка...</>
                            ) : (
                              <>✓ Одобрить снова</>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => handleDelete(accessRequest.id)}
                            className="w-full lg:w-auto"
                            disabled={approvingRequestId === accessRequest.id}
                          >
                            🗑️ Удалить
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Modal с подробной информацией о заявке */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false)
          setSelectedRequest(null)
          setShowInvoice(false)
        }}
        title="Подробная информация о заявке"
        size="lg"
      >
        {selectedRequest && selectedRequest.type === 'course_purchase' ? (
          // Детали заявки на покупку курса
          (() => {
            const courseRequest = selectedRequest as CoursePurchaseRequest
            // Преобразуем invoice_data если это строка JSON
            let invoiceData: InvoiceData | null = null
            if (courseRequest.invoice_data) {
              if (typeof courseRequest.invoice_data === 'string') {
                try {
                  invoiceData = JSON.parse(courseRequest.invoice_data)
                } catch (e) {
                  console.error('Error parsing invoice_data:', e)
                  invoiceData = null
                }
              } else {
                invoiceData = courseRequest.invoice_data as InvoiceData
              }
            }
            
            // Преобразуем certificates_draft если это строка JSON
            let certificatesDraft: Record<string, CertificateDraftEmployee[]> | null = null
            if (courseRequest.certificates_draft) {
              if (typeof courseRequest.certificates_draft === 'string') {
                try {
                  certificatesDraft = JSON.parse(courseRequest.certificates_draft)
                } catch (e) {
                  console.error('Error parsing certificates_draft:', e)
                  certificatesDraft = null
                }
              } else {
                certificatesDraft = courseRequest.certificates_draft as Record<string, CertificateDraftEmployee[]>
              }
            }
            
            // Преобразуем certificates_issued если это строка JSON
            let certificatesIssued: Record<string, CertificateIssuedEmployee[]> | null = null
            if (courseRequest.certificates_issued) {
              if (typeof courseRequest.certificates_issued === 'string') {
                try {
                  certificatesIssued = JSON.parse(courseRequest.certificates_issued)
                } catch (e) {
                  console.error('Error parsing certificates_issued:', e)
                  certificatesIssued = null
                }
              } else {
                certificatesIssued = courseRequest.certificates_issued as Record<string, CertificateIssuedEmployee[]>
              }
            }
            
            // Преобразуем organization_certificates_draft если это строка JSON
            let organizationCertificatesDraft: Record<string, OrganizationCertificate> | null = null
            if (courseRequest.organization_certificates_draft) {
              if (typeof courseRequest.organization_certificates_draft === 'string') {
                try {
                  organizationCertificatesDraft = JSON.parse(courseRequest.organization_certificates_draft)
                } catch (e) {
                  console.error('Error parsing organization_certificates_draft:', e)
                  organizationCertificatesDraft = null
                }
              } else {
                organizationCertificatesDraft = courseRequest.organization_certificates_draft as Record<string, OrganizationCertificate>
              }
            }
            
            // Перезаписываем поля certificates_draft, certificates_issued и organization_certificates_draft распарсенными значениями
            courseRequest.certificates_draft = certificatesDraft
            courseRequest.certificates_issued = certificatesIssued
            courseRequest.organization_certificates_draft = organizationCertificatesDraft
            
            const courses = courseRequest.courses_data || [{ 
              title: courseRequest.course_title, 
              category: courseRequest.course_category,
              employeesCount: courseRequest.employees_count 
            }]
            
            // Если invoice_data отсутствует, формируем его из данных заявки
            if (!invoiceData) {
              try {
                // Формируем элементы счета из courses_data
                const items: InvoiceItem[] = courses.map((course: any) => {
                  const price = course.price || 0
                  const employeesCount = course.employeesCount || course.employees_count || courseRequest.employees_count || 1
                  return {
                    courseName: course.title || courseRequest.course_title,
                    courseCategory: course.category || courseRequest.course_category || null,
                    pricePerEmployee: price,
                    employeesCount: employeesCount,
                    paymentType: course.paymentType || 'employee',
                    totalAmount: price * employeesCount,
                  }
                })
                
                const totalAmount = items.reduce((sum, item) => sum + item.totalAmount, 0)
                
                invoiceData = {
                  invoiceNumber: generateInvoiceNumber(),
                  invoiceDate: formatInvoiceDate(new Date(courseRequest.created_at)),
                  items,
                  totalAmount,
                  currency: 'KZT',
                  companyName: courseRequest.company_name,
                  bin: courseRequest.bin,
                  legalAddress: courseRequest.legal_address || '',
                  iban: courseRequest.iban || '',
                  bankName: courseRequest.bank_name || '',
                  bik: courseRequest.bic || '',
                  contactFullName: courseRequest.contact_person,
                  contactPosition: courseRequest.contact_position || null,
                  contactPhone: courseRequest.contact_phone,
                  contactEmail: courseRequest.contact_email,
                  comment: courseRequest.comment || null,
                }
              } catch (e) {
                console.error('Error generating invoice data:', e)
                invoiceData = null
              }
            }
            
            return (
              <div className="space-y-6 max-h-[80vh] overflow-y-auto pr-2">
                <Badge variant="info" size="sm" className="mb-4">
                  Заявка на покупку курса
                </Badge>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Статус
                  </label>
                  <Badge
                    variant={
                      courseRequest.status === 'pending'
                        ? 'warning'
                        : courseRequest.status === 'approved' || courseRequest.status === 'completed'
                        ? 'success'
                        : courseRequest.status === 'rejected'
                        ? 'error'
                        : 'info'
                    }
                    size="md"
                  >
                    {courseRequest.status === 'pending' && 'Ожидает'}
                    {courseRequest.status === 'in_progress' && 'В работе'}
                    {courseRequest.status === 'approved' && 'Одобрена'}
                    {courseRequest.status === 'rejected' && 'Отклонена'}
                    {courseRequest.status === 'completed' && 'Завершена'}
                  </Badge>
                </div>

                {/* Список курсов */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Выбранные курсы ({courses.length})
                  </label>
                  <div className="space-y-2">
                    {courses.map((course: any, index: number) => (
                      <div key={index} className="bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">
                          {course.title}
                        </p>
                        {course.category && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            Категория: {course.category}
                          </p>
                        )}
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Кол-во сотрудников: {course.employeesCount || courseRequest.employees_count}
                          {course.paymentType && ` | Оплата: ${course.paymentType === 'company' ? 'на организацию' : 'на сотрудника'}`}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Информация о компании */}
                <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Информация о компании
                  </h3>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Наименование организации
                    </label>
                    <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                      {courseRequest.company_name}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        БИН
                      </label>
                      <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                        {courseRequest.bin}
                      </p>
                    </div>
                    {courseRequest.legal_address && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Юридический адрес
                        </label>
                        <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                          {courseRequest.legal_address}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Банковские реквизиты */}
                  {(courseRequest.iban || courseRequest.bank_name || courseRequest.bic) && (
                    <div className="mt-4">
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                        Банковские реквизиты
                      </h4>
                      <div className="space-y-3">
                        {courseRequest.iban && (
                          <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              IBAN
                            </label>
                            <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-2 rounded-lg">
                              {courseRequest.iban}
                            </p>
                          </div>
                        )}
                        {courseRequest.bank_name && (
                          <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              Банк
                            </label>
                            <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-2 rounded-lg">
                              {courseRequest.bank_name}
                            </p>
                          </div>
                        )}
                        {courseRequest.bic && (
                          <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              БИК
                            </label>
                            <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-2 rounded-lg">
                              {courseRequest.bic}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Контактная информация */}
                <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Контактная информация
                  </h3>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Контактное лицо
                    </label>
                    <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                      {courseRequest.contact_person}
                      {courseRequest.contact_position && (
                        <span className="text-xs text-gray-500 dark:text-gray-400 block mt-1">
                          Должность: {courseRequest.contact_position}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Email
                      </label>
                      <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                        {courseRequest.contact_email}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Телефон
                      </label>
                      <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                        {courseRequest.contact_phone}
                      </p>
                    </div>
                  </div>
                </div>

                {courseRequest.comment && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Комментарий
                    </label>
                    <div className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg min-h-[100px]">
                      {courseRequest.comment}
                    </div>
                  </div>
                )}

                {/* Сертификаты */}
                {courseRequest.certificates_draft && Object.keys(courseRequest.certificates_draft).length > 0 && (
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                      Сертификаты
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                      Данные сотрудников для выдачи именных сертификатов. Сертификаты выдаются только через админ-панель.
                    </p>
                    
                    {(courseRequest.courses_data || [{ title: courseRequest.course_title }]).map((course: any) => {
                      const courseTitle = course.title || courseRequest.course_title
                      // Получаем ключ шаблона сертификата для курса (из courses_data или вычисляем по courseNum/title)
                      const certificateTemplateKey = course.certificateTemplateKey ?? 
                        (course.courseNum ? getCertificateTemplateKeyByCourse(course.courseNum) : 
                         getCertificateTemplateKeyByCourse(courseTitle))
                      
                      const draftEmployees = courseRequest.certificates_draft?.[courseTitle] || []
                      const issuedEmployees = courseRequest.certificates_issued?.[courseTitle] || []
                      
                      // Показываем только курсы с доступными именными сертификатами (certificate_template)
                      const isPersonalCert = certificateTemplateKey !== null && 
                        isPersonalCertificateTemplate(certificateTemplateKey)
                      
                      if (draftEmployees.length === 0 || !isPersonalCert) {
                        // Если сертификат недоступен, показываем предупреждение вместо формы
                        if (certificateTemplateKey === null && draftEmployees.length > 0) {
                          return (
                            <div key={courseTitle} className="mb-6 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                              <h4 className="font-semibold text-yellow-900 dark:text-yellow-200 text-base mb-2">
                                {courseTitle}
                              </h4>
                              <p className="text-sm text-yellow-800 dark:text-yellow-300">
                                Сертификат пока недоступен для этого курса.
                              </p>
                            </div>
                          )
                        }
                        return null
                      }
                      
                      return (
                        <div key={courseTitle} className="mb-6 bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                          <h4 className="font-semibold text-gray-900 dark:text-white text-base mb-3">
                            {courseTitle}
                          </h4>
                          
                          <div className="space-y-3">
                            {draftEmployees.map((employee: CertificateDraftEmployee, index: number) => {
                              const issued = issuedEmployees[index]
                              const isIssued = issued && issued.certificate_id
                              
                              return (
                                <div
                                  key={index}
                                  className="bg-white dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700"
                                >
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                      <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                                        Сертификат №{index + 1}
                                      </p>
                                      <div className="space-y-1">
                                        <p className="text-sm text-gray-600 dark:text-gray-400">
                                          <span className="font-medium">ФИО:</span> {employee.fullName}
                                        </p>
                                        <p className="text-sm text-gray-600 dark:text-gray-400">
                                          <span className="font-medium">Должность:</span> {employee.position}
                                        </p>
                                        {isIssued && issued.issued_at && (
                                          <p className="text-xs text-green-600 dark:text-green-400 mt-2">
                                            Выдан: {new Date(issued.issued_at).toLocaleDateString('ru-RU')}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                    
                                    <div className="ml-4 flex items-center gap-2">
                                      {isIssued ? (
                                        <>
                                          <Badge variant="success" size="sm">
                                            Выдано
                                          </Badge>
                                          {issued.certificate_id && (
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              onClick={async () => {
                                                setDownloadingCertificate(issued.certificate_id!)
                                                try {
                                                  if (!authService.getToken()) {
                                                    notify.error('Сессия истекла. Пожалуйста, войдите снова.')
                                                    return
                                                  }

                                                  const data = await downloadCertificate(issued.certificate_id!)
                                                  if (!data?.ok) {
                                                    throw new Error(data?.error || 'Не удалось скачать сертификат')
                                                  }

                                                  if (data.signed_url) {
                                                    const fileName = `certificate_${issued.certificate_id}.pdf`
                                                    await downloadFile(data.signed_url, fileName)
                                                  } else {
                                                    notify.error('Не удалось получить ссылку для скачивания')
                                                  }
                                                } catch (err) {
                                                  console.error('Error downloading certificate:', err)
                                                  handleApiError(err, 'Не удалось скачать сертификат')
                                                } finally {
                                                  setDownloadingCertificate(null)
                                                }
                                              }}
                                              disabled={downloadingCertificate === issued.certificate_id}
                                            >
                                              {downloadingCertificate === issued.certificate_id ? 'Загрузка...' : 'Скачать'}
                                            </Button>
                                          )}
                                        </>
                                      ) : (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          onClick={() => {
                                            setIssuingCertificate({ requestId: courseRequest.id, courseTitle: courseTitle, index })
                                            try {
                                              if (!authService.getToken()) {
                                                notify.error('Сессия истекла. Пожалуйста, войдите снова.')
                                                return
                                              }
                                              notify.warn(
                                                `Выдача именного сертификата (${employee.fullName}, курс "${courseTitle}") требует дополнительных backend-эндпоинтов (upsert organizations по name+bin и PATCH course-purchase-requests). Используйте раздел «Сертификаты» организации после создания пользователя.`,
                                              )
                                            } catch (err) {
                                              handleApiError(err, 'Не удалось выдать сертификат')
                                            } finally {
                                              setIssuingCertificate(null)
                                            }
                                          }}
                                          disabled={issuingCertificate?.requestId === courseRequest.id && issuingCertificate?.courseTitle === courseTitle && issuingCertificate?.index === index}
                                        >
                                          {issuingCertificate?.requestId === courseRequest.id && issuingCertificate?.courseTitle === courseTitle && issuingCertificate?.index === index
                                            ? 'Выдача...'
                                            : 'Выдать сертификат'}
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Сертификаты на организацию */}
                {courseRequest.organization_certificates_draft && Object.keys(courseRequest.organization_certificates_draft).length > 0 && (
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                      Сертификаты на организацию
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                      Сертификаты на организацию для курсов с оплатой "на организацию". Сертификаты выдаются только через админ-панель.
                    </p>
                    
                    {(courseRequest.courses_data || [{ title: courseRequest.course_title }]).map((course: any) => {
                      const courseTitle = course.title || courseRequest.course_title
                      // Получаем ключ шаблона сертификата для курса (из courses_data или вычисляем по courseNum/title)
                      const certificateTemplateKey = course.certificateTemplateKey ?? 
                        (course.courseNum ? getCertificateTemplateKeyByCourse(course.courseNum) : 
                         getCertificateTemplateKeyByCourse(courseTitle))
                      
                      const orgCert = courseRequest.organization_certificates_draft?.[courseTitle]
                      
                      // Показываем только курсы с организационными сертификатами (certificate_template_org)
                      const isOrgCert = certificateTemplateKey !== null && 
                        isOrganizationCertificateTemplate(certificateTemplateKey)
                      
                      if (!orgCert || !isOrgCert) {
                        // Если сертификат недоступен, показываем предупреждение
                        if (certificateTemplateKey === null && orgCert) {
                          return (
                            <div key={courseTitle} className="mb-6 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                              <h4 className="font-semibold text-yellow-900 dark:text-yellow-200 text-base mb-2">
                                {courseTitle}
                              </h4>
                              <p className="text-sm text-yellow-800 dark:text-yellow-300">
                                Сертификат пока недоступен для этого курса.
                              </p>
                            </div>
                          )
                        }
                        return null
                      }
                      
                      const isIssued = orgCert.status === 'issued' && orgCert.certificate_id
                      
                      return (
                        <div key={courseTitle} className="mb-6 bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-semibold text-gray-900 dark:text-white text-base mb-3">
                                {courseTitle}
                              </h4>
                              <div className="space-y-2">
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                  <span className="font-medium">Организация:</span> {courseRequest.company_name}
                                </p>
                                {isIssued && orgCert.issued_at && (
                                  <p className="text-xs text-green-600 dark:text-green-400">
                                    Выдан: {new Date(orgCert.issued_at).toLocaleDateString('ru-RU')}
                                  </p>
                                )}
                              </div>
                            </div>
                            
                            <div className="ml-4 flex items-center gap-2">
                              {isIssued ? (
                                <>
                                  <Badge variant="success" size="sm">
                                    Выдано
                                  </Badge>
                                  {orgCert.certificate_id && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={async () => {
                                        setDownloadingOrgCertificate(orgCert.certificate_id!)
                                        try {
                                          if (!authService.getToken()) {
                                            notify.error('Сессия истекла. Пожалуйста, войдите снова.')
                                            return
                                          }

                                          const data = await downloadCertificate(orgCert.certificate_id!)
                                          if (!data?.ok) {
                                            throw new Error(data?.error || 'Не удалось скачать сертификат')
                                          }

                                          if (data.signed_url) {
                                            const fileName = `certificate_org_${orgCert.certificate_id}.pdf`
                                            await downloadFile(data.signed_url, fileName)
                                          } else {
                                            notify.error('Не удалось получить ссылку для скачивания')
                                          }
                                        } catch (err) {
                                          console.error('Error downloading org certificate:', err)
                                          handleApiError(err, 'Не удалось скачать сертификат')
                                        } finally {
                                          setDownloadingOrgCertificate(null)
                                        }
                                      }}
                                      disabled={downloadingOrgCertificate === orgCert.certificate_id}
                                    >
                                      {downloadingOrgCertificate === orgCert.certificate_id ? 'Загрузка...' : 'Скачать'}
                                    </Button>
                                  )}
                                </>
                              ) : (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => {
                                    setIssuingOrgCertificate({ requestId: courseRequest.id, courseTitle: courseTitle })
                                    try {
                                      if (!authService.getToken()) {
                                        notify.error('Сессия истекла. Пожалуйста, войдите снова.')
                                        return
                                      }
                                      notify.warn(
                                        `Выдача организационного сертификата для курса "${courseTitle}" (${courseRequest.company_name}) требует upsert организации по name+bin и PATCH course-purchase-requests. Используйте раздел «Сертификаты» организации после её регистрации.`,
                                      )
                                    } catch (err) {
                                      handleApiError(err, 'Не удалось выдать сертификат на организацию')
                                    } finally {
                                      setIssuingOrgCertificate(null)
                                    }
                                  }}
                                  disabled={issuingOrgCertificate?.requestId === courseRequest.id && issuingOrgCertificate?.courseTitle === courseTitle}
                                >
                                  {issuingOrgCertificate?.requestId === courseRequest.id && issuingOrgCertificate?.courseTitle === courseTitle
                                    ? 'Выдача...'
                                    : 'Выдать сертификат на организацию'}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Счет на оплату */}
                {invoiceData && (
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        Счет на оплату
                      </h3>
                      <div className="flex gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => invoiceData && generateInvoiceDocx(invoiceData)}
                        >
                          Скачать счёт (Word)
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowInvoice(!showInvoice)}
                        >
                          {showInvoice ? 'Скрыть счет' : 'Показать счет'}
                        </Button>
                      </div>
                    </div>
                    {showInvoice && invoiceData && (
                      <div className="mt-4">
                        <InvoicePreview
                          invoice={invoiceData}
                          onDownloadDocx={() => invoiceData && generateInvoiceDocx(invoiceData)}
                        />
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Дата подачи заявки
                  </label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    {new Date(courseRequest.created_at).toLocaleString('ru-RU', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </p>
                </div>

                <ModalFooter>
                  <div className="flex flex-wrap gap-2">
                    {courseRequest.status === 'pending' && (
                      <>
                        <Button
                          variant="primary"
                          onClick={async () => {
                            await handleApproveCoursePurchase(courseRequest.id)
                            setIsDetailModalOpen(false)
                          }}
                          disabled={approvingRequestId === courseRequest.id}
                        >
                          {approvingRequestId === courseRequest.id ? (
                            <>⏳ Обработка...</>
                          ) : (
                            <>✓ Одобрить</>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            handleReject(courseRequest.id, 'course_purchase')
                            setIsDetailModalOpen(false)
                          }}
                        >
                          ✕ Отклонить
                        </Button>
                      </>
                    )}

                    {courseRequest.status === 'approved' && (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => {
                            handleUpdateCoursePurchaseStatus(courseRequest.id, 'completed')
                            setIsDetailModalOpen(false)
                          }}
                        >
                          ✓ Завершить
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            handleDelete(courseRequest.id, 'course_purchase')
                            setIsDetailModalOpen(false)
                          }}
                        >
                          🗑️ Удалить
                        </Button>
                      </>
                    )}

                    <Button
                      variant="ghost"
                      onClick={() => {
                        setIsDetailModalOpen(false)
                        setSelectedRequest(null)
                        setShowInvoice(false)
                      }}
                    >
                      Закрыть
                    </Button>
                  </div>
                </ModalFooter>
              </div>
            )
          })()
        ) : selectedRequest && selectedRequest.type === 'journal_request' ? (
          // Детали заявки «Запрос журнала»
          (() => {
            const jr = selectedRequest as JournalRequest
            const payload = (jr.payload || {}) as JournalRequestPayload
            return (
              <div className="space-y-6">
                <div>
                  <Badge
                    variant={jr.status === 'pending' ? 'warning' : jr.status === 'approved' ? 'success' : 'error'}
                    size="md"
                  >
                    {jr.status === 'pending' && 'Ожидает'}
                    {jr.status === 'approved' && 'Одобрена'}
                    {jr.status === 'rejected' && 'Отклонена'}
                  </Badge>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Компания</label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">{jr.org_name || '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">ФИО отправителя</label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">{jr.created_by_name || '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Должность отправителя</label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">{jr.created_by_position || '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Название журнала</label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">{payload.journal_title || '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Тип журнала</label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">{payload.journal_type || '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Основание (закон / приказ)</label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg whitespace-pre-wrap">{payload.legal_basis || '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Дата создания</label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    {new Date(jr.created_at).toLocaleString('ru-RU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <ModalFooter>
                  {jr.status === 'pending' && (
                    <>
                      <Button variant="primary" onClick={async () => {
                        try {
                          await apiClient.patch(`/functions/v1/journal-requests/${jr.id}/approve`, {})
                          notify.success('Заявка на журнал одобрена')
                          setIsDetailModalOpen(false)
                          await loadRequests()
                        } catch (err) {
                          handleApiError(err, 'Не удалось одобрить заявку на журнал')
                        }
                      }}>
                        ✓ Одобрить
                      </Button>
                      <Button variant="outline" onClick={() => { handleReject(jr.id, 'journal_request'); setIsDetailModalOpen(false) }}>
                        ✕ Отклонить
                      </Button>
                    </>
                  )}
                  <Button variant="ghost" onClick={() => { setIsDetailModalOpen(false); setSelectedRequest(null) }}>Закрыть</Button>
                  <Button variant="outline" className="text-red-600" onClick={() => { handleDelete(jr.id, 'journal_request'); setIsDetailModalOpen(false) }}>🗑️ Удалить</Button>
                </ModalFooter>
              </div>
            )
          })()
        ) : selectedRequest ? (
          // Детали заявки на доступ
          (() => {
            const accessRequest = selectedRequest as AccessRequest
            return (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Статус
                  </label>
                  <Badge
                    variant={
                      accessRequest.status === 'pending'
                        ? 'warning'
                        : accessRequest.status === 'approved'
                        ? 'success'
                        : 'error'
                    }
                    size="md"
                  >
                    {accessRequest.status === 'pending' && 'Ожидает'}
                    {accessRequest.status === 'approved' && 'Одобрена'}
                    {accessRequest.status === 'rejected' && 'Отклонена'}
                  </Badge>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Email
                  </label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    {accessRequest.email}
                  </p>
                </div>

                {accessRequest.phone && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Номер телефона
                    </label>
                    <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                      {accessRequest.phone}
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Название компании
                  </label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    {accessRequest.company_name || 'Не указано'}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Дата подачи заявки
                  </label>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    {new Date(accessRequest.created_at).toLocaleString('ru-RU', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Сообщение от заявителя
                  </label>
                  <div className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg min-h-[100px]">
                    {accessRequest.message || (
                      <span className="text-gray-500 italic">Сообщение не указано</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    ID заявки
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-2 rounded-lg font-mono">
                    {accessRequest.id}
                  </p>
                </div>

                <ModalFooter>
                  <div className="flex flex-wrap gap-2">
                    {accessRequest.status === 'pending' && (
                      <>
                        <Button
                          variant="primary"
                          onClick={async () => {
                            console.log("CLICK APPROVE BUTTON (modal)", accessRequest.id);
                            await handleApprove(accessRequest.id);
                            setIsDetailModalOpen(false);
                          }}
                          disabled={approvingRequestId === accessRequest.id}
                        >
                          {approvingRequestId === accessRequest.id ? (
                            <>⏳ Обработка...</>
                          ) : (
                            <>✓ Одобрить</>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            handleReject(accessRequest.id)
                            setIsDetailModalOpen(false)
                          }}
                          disabled={approvingRequestId === accessRequest.id}
                        >
                          ✕ Отклонить
                        </Button>
                      </>
                    )}

                    {accessRequest.status === 'approved' && (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => {
                            handleReject(accessRequest.id)
                            setIsDetailModalOpen(false)
                          }}
                        >
                          ✕ Отклонить
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            handleDelete(accessRequest.id)
                            setIsDetailModalOpen(false)
                          }}
                        >
                          🗑️ Удалить
                        </Button>
                      </>
                    )}

                    {accessRequest.status === 'rejected' && (
                      <>
                        <Button
                          variant="primary"
                          onClick={async () => {
                            console.log("CLICK APPROVE BUTTON (modal, rejected)", accessRequest.id);
                            await handleApprove(accessRequest.id);
                            setIsDetailModalOpen(false);
                          }}
                          disabled={approvingRequestId === accessRequest.id}
                        >
                          {approvingRequestId === accessRequest.id ? (
                            <>⏳ Обработка...</>
                          ) : (
                            <>✓ Одобрить снова</>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            handleDelete(accessRequest.id)
                            setIsDetailModalOpen(false)
                          }}
                          disabled={approvingRequestId === accessRequest.id}
                        >
                          🗑️ Удалить
                        </Button>
                      </>
                    )}

                    <Button
                      variant="ghost"
                      onClick={() => {
                        setIsDetailModalOpen(false)
                        setSelectedRequest(null)
                      }}
                    >
                      Закрыть
                    </Button>
                  </div>
                </ModalFooter>
              </div>
            )
          })()
        ) : selectedRequest && selectedRequest.type === 'integration_request' ? (
          // Детали заявки «Подключение 1С»
          (() => {
            const ir = selectedRequest as IntegrationRequest
            const statusLabels: Record<IntegrationRequest['status'], string> = {
              new: 'Новая',
              in_progress: 'В работе',
              done: 'Выполнена',
            }
            const statusVariants: Record<IntegrationRequest['status'], 'warning' | 'info' | 'success'> = {
              new: 'warning',
              in_progress: 'info',
              done: 'success',
            }
            return (
              <div className="space-y-6">
                {/* Заголовок */}
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center flex-shrink-0">
                    <svg className="w-6 h-6 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium uppercase tracking-wide mb-0.5">
                      Заявка на подключение 1С
                    </p>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                      {ir.org_name || 'Организация не указана'}
                    </h2>
                  </div>
                </div>

                {/* Статус */}
                <div className="flex items-center gap-3 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Статус заявки:</span>
                  <Badge variant={statusVariants[ir.status]} size="sm">
                    {statusLabels[ir.status]}
                  </Badge>
                  <div className="ml-auto">
                    <select
                      value={ir.status}
                      onChange={async (e) => {
                        const newStatus = e.target.value as IntegrationRequest['status']
                        try {
                          await apiClient.patch(`/functions/v1/integration-requests/${ir.id}`, {
                            status: newStatus,
                          })
                          notify.success('Статус обновлён')
                          await loadRequests()
                        } catch (err) {
                          handleApiError(err, 'Не удалось обновить статус заявки')
                        }
                      }}
                      className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/50"
                    >
                      <option value="new">Новая</option>
                      <option value="in_progress">В работе</option>
                      <option value="done">Выполнена</option>
                    </select>
                  </div>
                </div>

                {/* Контактные данные */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Организация</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{ir.org_name || '—'}</p>
                    <p className="text-xs text-gray-400 font-mono mt-1">{ir.org_id}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Контактное лицо</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{ir.contact_name || '—'}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Телефон</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{ir.contact_phone || '—'}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Дата заявки</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {new Date(ir.created_at).toLocaleDateString('ru-RU', {
                        day: '2-digit', month: 'long', year: 'numeric',
                      })}
                    </p>
                    <p className="text-xs text-gray-400">
                      {new Date(ir.created_at).toLocaleTimeString('ru-RU', {
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                {/* Комментарий */}
                {ir.comment && (
                  <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Комментарий</p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{ir.comment}</p>
                  </div>
                )}

                <ModalFooter>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={async () => {
                        if (!confirm('Удалить эту заявку?')) return
                        try {
                          await apiClient.delete(`/functions/v1/integration-requests/${ir.id}`)
                          notify.success('Заявка на подключение 1С удалена')
                          setIsDetailModalOpen(false)
                          await loadRequests()
                        } catch (err) {
                          handleApiError(err, 'Не удалось удалить заявку на подключение 1С')
                        }
                      }}
                      className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-700 dark:hover:bg-red-900/20"
                    >
                      🗑️ Удалить
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setIsDetailModalOpen(false)
                        setSelectedRequest(null)
                      }}
                    >
                      Закрыть
                    </Button>
                  </div>
                </ModalFooter>
              </div>
            )
          })()
        ) : null}
      </Modal>
    </div>
  )
}


