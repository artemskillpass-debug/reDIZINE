import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { getIntegrationRequests } from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { notify } from '@/lib/notify'
import { handleApiError } from '@/lib/handleNotImplemented'

type RequestStatus = 'new' | 'in_progress' | 'done'

type IntegrationRequest = {
  id: string
  org_id: string
  org_name: string
  contact_name: string
  contact_phone: string
  comment: string | null
  status: RequestStatus
  created_at: string
}

const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'Новая',
  in_progress: 'В работе',
  done: 'Выполнена',
}

const STATUS_VARIANTS: Record<RequestStatus, 'warning' | 'info' | 'success'> = {
  new: 'warning',
  in_progress: 'info',
  done: 'success',
}

const STATUS_OPTIONS: { value: RequestStatus; label: string }[] = [
  { value: 'new', label: 'Новая' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'done', label: 'Выполнена' },
]

export default function IntegrationRequestsPage() {
  const [requests, setRequests] = useState<IntegrationRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState<RequestStatus | 'all'>('all')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    loadRequests()
  }, [])

  async function loadRequests() {
    setLoading(true)
    try {
      const data = await getIntegrationRequests()
      const sorted = [...(data ?? [])].sort((a: any, b: any) =>
        (a.created_at ?? '') < (b.created_at ?? '') ? 1 : -1,
      ) as IntegrationRequest[]
      setRequests(sorted)
    } catch (err) {
      handleApiError(err, 'Ошибка загрузки заявок')
    } finally {
      setLoading(false)
    }
  }

  async function handleStatusChange(id: string, newStatus: RequestStatus) {
    setUpdatingId(id)
    try {
      await apiClient.patch(`/functions/v1/integration-requests/${id}`, { status: newStatus })
      notify.success('Статус обновлён')
      await loadRequests()
    } catch (err) {
      handleApiError(err, 'Ошибка обновления статуса')
    } finally {
      setUpdatingId(null)
    }
  }

  const filtered = filterStatus === 'all'
    ? requests
    : requests.filter((r) => r.status === filterStatus)

  const counts = {
    all: requests.length,
    new: requests.filter((r) => r.status === 'new').length,
    in_progress: requests.filter((r) => r.status === 'in_progress').length,
    done: requests.filter((r) => r.status === 'done').length,
  }

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">
            Заявки на подключение 1С
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Заявки от организаций, которые хотят настроить интеграцию с 1С
          </p>
        </div>
        <Button variant="outline" onClick={loadRequests} disabled={loading}>
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Обновить
        </Button>
      </div>

      {/* Счётчики / фильтр */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'new', 'in_progress', 'done'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilterStatus(status)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${
              filterStatus === status
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
            }`}
          >
            {status === 'all' ? 'Все' : STATUS_LABELS[status]}
            <span className={`ml-2 px-1.5 py-0.5 rounded text-xs font-semibold ${
              filterStatus === status
                ? 'bg-white/20 text-white'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
            }`}>
              {counts[status]}
            </span>
          </button>
        ))}
      </div>

      {/* Таблица */}
      {loading ? (
        <div className="text-center py-16 text-gray-500 dark:text-gray-400">Загрузка...</div>
      ) : filtered.length === 0 ? (
        <Card padding="lg" className="text-center">
          <div className="py-12">
            <svg className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-gray-500 dark:text-gray-400">
              {filterStatus === 'all' ? 'Нет заявок' : `Нет заявок со статусом «${STATUS_LABELS[filterStatus]}»`}
            </p>
          </div>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Организация
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Контактное лицо
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Телефон
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Комментарий
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Дата заявки
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Статус
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-900">
              {filtered.map((req) => (
                <tr key={req.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-4 py-4">
                    <p className="font-medium text-gray-900 dark:text-white text-sm">
                      {req.org_name || '—'}
                    </p>
                    <p className="text-xs text-gray-400 font-mono mt-0.5">{req.org_id}</p>
                  </td>
                  <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap">
                    {req.contact_name || '—'}
                  </td>
                  <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap">
                    {req.contact_phone || '—'}
                  </td>
                  <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-400 max-w-xs">
                    <span className="line-clamp-2">{req.comment || '—'}</span>
                  </td>
                  <td className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    {new Date(req.created_at).toLocaleDateString('ru-RU', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                    <br />
                    <span className="text-xs text-gray-400">
                      {new Date(req.created_at).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <Badge variant={STATUS_VARIANTS[req.status]} size="sm">
                      {STATUS_LABELS[req.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-4">
                    <select
                      value={req.status}
                      disabled={updatingId === req.id}
                      onChange={(e) => handleStatusChange(req.id, e.target.value as RequestStatus)}
                      className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
