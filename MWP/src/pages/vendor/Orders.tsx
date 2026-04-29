import { useState, useEffect, useCallback } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import {
  getVendorOrders,
  getVendorOrdersPage,
  updateOrderStatus,
  getOrderStatusLabel,
  getOrderStatusColor,
  type MarketplaceOrder,
  type OrderStatus,
} from '@/shared/api/marketplaceOrders'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'

const STATUS_FILTERS = [
  { value: 'all', label: 'Все заказы' },
  { value: 'pending', label: 'Новые' },
  { value: 'in_progress', label: 'В процессе' },
  { value: 'completed', label: 'Выполнено' },
  { value: 'cancelled', label: 'Отменён' },
]

function formatDate(d: string) {
  try { return format(parseISO(d), 'dd MMM yyyy, HH:mm', { locale: ru }) } catch { return d }
}

function formatPrice(price: number | null) {
  if (price == null) return '—'
  return new Intl.NumberFormat('ru-KZ').format(price) + ' ₸'
}

function StatusBadge({ status, buyerConfirmed }: { status: OrderStatus; buyerConfirmed: boolean }) {
  const label = getOrderStatusLabel(status, buyerConfirmed)
  const cls = getOrderStatusColor(status, buyerConfirmed)
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${cls}`}>
      {label}
    </span>
  )
}

export default function VendorOrders() {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([])
  const [statsOrders, setStatsOrders] = useState<MarketplaceOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [total, setTotal] = useState(0)
  const [selectedOrder, setSelectedOrder] = useState<MarketplaceOrder | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getVendorOrdersPage({
        status: filterStatus === 'all' ? undefined : filterStatus,
        page,
        page_size: pageSize,
      })
      setOrders(data.items)
      setTotal(data.total)
    } catch (err: any) {
      setError(err?.message || 'Ошибка загрузки заказов')
      setOrders([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [filterStatus, page, pageSize])

  const loadOrderStats = useCallback(async () => {
    try {
      const data = await getVendorOrders()
      setStatsOrders(data)
    } catch {
      setStatsOrders([])
    }
  }, [])

  useEffect(() => {
    loadOrders()
    const interval = setInterval(loadOrders, 30000)
    return () => clearInterval(interval)
  }, [loadOrders])

  useEffect(() => {
    loadOrderStats()
  }, [loadOrderStats])

  const newOrdersCount = statsOrders.filter(o => o.status === 'pending').length
  const activeCount = statsOrders.filter(o => o.status === 'in_progress').length

  async function handleStatusChange(order: MarketplaceOrder, newStatus: 'in_progress' | 'completed') {
    const labels: Record<string, string> = {
      in_progress: 'В процессе',
      completed: 'Выполнено',
    }
    if (!confirm(`Изменить статус заказа "${order.product?.title ?? 'товар'}" на "${labels[newStatus]}"?`)) return

    setUpdatingId(order.id)
    try {
      await updateOrderStatus(order.id, newStatus)
      await loadOrders()
      await loadOrderStats()
      if (selectedOrder?.id === order.id) {
        setSelectedOrder(prev => prev ? { ...prev, status: newStatus } : prev)
      }
    } catch (err: any) {
      alert('Ошибка при обновлении статуса: ' + (err?.message || ''))
    } finally {
      setUpdatingId(null)
    }
  }

  function openDetail(order: MarketplaceOrder) {
    setSelectedOrder(order)
    setIsDetailModalOpen(true)
  }

  // ── Карточка заказа ───────────────────────────────────────────────
  function OrderRow({ order }: { order: MarketplaceOrder }) {
    const isUpdating = updatingId === order.id
    return (
      <Card className="mb-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Изображение */}
          <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0">
            {order.product?.image_url ? (
              <img src={order.product.image_url} alt={order.product.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xl font-bold text-gray-400">
                {(order.product?.title ?? '?').slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>

          {/* Основная информация */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                {order.product?.title ?? 'Товар удалён'}
              </h3>
              <StatusBadge status={order.status} buyerConfirmed={order.buyer_confirmed} />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
              {order.buyer_org && (
                <span>Покупатель: <span className="text-gray-700 dark:text-gray-300 font-medium">{order.buyer_org.name}</span></span>
              )}
              <span>Кол-во: <span className="text-gray-700 dark:text-gray-300">{order.quantity} шт.</span></span>
              <span>Сумма: <span className="text-gray-700 dark:text-gray-300 font-medium">{formatPrice(order.total_price)}</span></span>
              <span>{formatDate(order.created_at)}</span>
            </div>
          </div>

          {/* Кнопки действий */}
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="ghost" size="sm" onClick={() => openDetail(order)}>
              Детали
            </Button>
            {order.status === 'pending' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleStatusChange(order, 'in_progress')}
                disabled={isUpdating}
              >
                {isUpdating ? '...' : 'В процессе'}
              </Button>
            )}
            {order.status === 'in_progress' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleStatusChange(order, 'completed')}
                disabled={isUpdating}
              >
                {isUpdating ? '...' : 'Выполнено'}
              </Button>
            )}
          </div>
        </div>
      </Card>
    )
  }

  return (
    <div className="p-6">
      {/* Заголовок */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Заказы</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Управление заказами от организаций
            {(newOrdersCount > 0 || activeCount > 0) && (
              <span className="ml-2">
                {newOrdersCount > 0 && (
                  <span className="text-amber-600 dark:text-amber-400 font-medium">{newOrdersCount} новых</span>
                )}
                {newOrdersCount > 0 && activeCount > 0 && <span>, </span>}
                {activeCount > 0 && (
                  <span className="text-blue-600 dark:text-blue-400 font-medium">{activeCount} в работе</span>
                )}
              </span>
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadOrders} disabled={loading}>
          Обновить
        </Button>
      </div>

      {/* Статистика */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Новые', count: orders.filter(o => o.status === 'pending').length, color: 'text-amber-600 dark:text-amber-400' },
          { label: 'В процессе', count: orders.filter(o => o.status === 'in_progress').length, color: 'text-blue-600 dark:text-blue-400' },
          { label: 'Выполнено', count: orders.filter(o => o.status === 'completed').length, color: 'text-purple-600 dark:text-purple-400' },
          { label: 'Завершено', count: orders.filter(o => o.status === 'completed' && o.buyer_confirmed).length, color: 'text-emerald-600 dark:text-emerald-400' },
        ].map(stat => (
          <Card key={stat.label} className="text-center py-3">
            <div className={`text-2xl font-bold ${stat.color}`}>{stat.count}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{stat.label}</div>
          </Card>
        ))}
      </div>

      {/* Фильтр */}
      <div className="flex items-center gap-2 mb-4">
        <select
          value={filterStatus}
          onChange={e => {
            setFilterStatus(e.target.value)
            setPage(1)
          }}
          className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
        >
          {STATUS_FILTERS.map(f => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        <span className="text-sm text-gray-500">
          Показано {orders.length === 0 && total === 0 ? 0 : (page - 1) * pageSize + 1}
          –
          {(page - 1) * pageSize + orders.length} из {total}
        </span>
      </div>

      {/* Контент */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-20 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <Card>
          <div className="text-center py-12">
            <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
            <Button variant="outline" onClick={loadOrders}>Попробовать снова</Button>
          </div>
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <div className="text-center py-12">
            <div className="text-5xl mb-4">📦</div>
            <p className="text-gray-600 dark:text-gray-400">
              {filterStatus === 'all' ? 'Заказов пока нет' : 'Нет заказов с таким статусом'}
            </p>
          </div>
        </Card>
      ) : (
        <div>
          {orders.map(order => (
            <OrderRow key={order.id} order={order} />
          ))}
          <div className="mt-4 flex items-center justify-between gap-4">
            <p className="text-sm text-gray-500">
              Страница {page}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                Назад
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={loading || page * pageSize >= total}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Далее
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно деталей */}
      {selectedOrder && (
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => { setIsDetailModalOpen(false); setSelectedOrder(null) }}
          title={selectedOrder.product?.title ?? 'Заказ'}
          size="md"
        >
          <div className="space-y-5">
            {/* Изображение */}
            {selectedOrder.product?.image_url && (
              <img
                src={selectedOrder.product.image_url}
                alt={selectedOrder.product.title}
                className="w-full h-48 object-cover rounded-lg"
              />
            )}

            {/* Статус */}
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Текущий статус:</span>
              <StatusBadge status={selectedOrder.status} buyerConfirmed={selectedOrder.buyer_confirmed} />
            </div>

            {/* Информация о покупателе */}
            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-2">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Покупатель</h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                {selectedOrder.buyer_org && (
                  <>
                    <span className="text-gray-500">Организация:</span>
                    <span className="text-gray-900 dark:text-white font-medium">{selectedOrder.buyer_org.name}</span>
                  </>
                )}
                <span className="text-gray-500">Дата заказа:</span>
                <span className="text-gray-900 dark:text-white">{formatDate(selectedOrder.created_at)}</span>
              </div>
            </div>

            {/* Информация о товаре */}
            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-2">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Товар</h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <span className="text-gray-500">Название:</span>
                <span className="text-gray-900 dark:text-white">{selectedOrder.product?.title ?? '—'}</span>

                <span className="text-gray-500">Количество:</span>
                <span className="text-gray-900 dark:text-white">{selectedOrder.quantity} шт.</span>

                <span className="text-gray-500">Сумма:</span>
                <span className="text-gray-900 dark:text-white font-medium">{formatPrice(selectedOrder.total_price)}</span>

                {selectedOrder.product?.category && (
                  <>
                    <span className="text-gray-500">Категория:</span>
                    <span className="text-gray-900 dark:text-white">{selectedOrder.product.category}</span>
                  </>
                )}
              </div>
            </div>

            {selectedOrder.message && (
              <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-2">Сообщение</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">{selectedOrder.message}</p>
              </div>
            )}

            {/* Подтверждение покупателя */}
            {selectedOrder.buyer_confirmed && (
              <div className="text-sm text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3">
                Покупатель подтвердил получение товара/услуги.
              </div>
            )}
          </div>

          <ModalFooter>
            <Button variant="ghost" onClick={() => { setIsDetailModalOpen(false); setSelectedOrder(null) }}>
              Закрыть
            </Button>
            {selectedOrder.status === 'pending' && (
              <Button
                variant="outline"
                onClick={() => handleStatusChange(selectedOrder, 'in_progress')}
                disabled={updatingId === selectedOrder.id}
              >
                {updatingId === selectedOrder.id ? '...' : 'Взять в работу'}
              </Button>
            )}
            {selectedOrder.status === 'in_progress' && (
              <Button
                variant="primary"
                onClick={() => handleStatusChange(selectedOrder, 'completed')}
                disabled={updatingId === selectedOrder.id}
              >
                {updatingId === selectedOrder.id ? '...' : 'Отметить выполненным'}
              </Button>
            )}
          </ModalFooter>
        </Modal>
      )}
    </div>
  )
}
