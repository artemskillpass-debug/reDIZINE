import { useState, useEffect, useCallback } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import {
  getMyMarketplaceOrders,
  cancelOrder,
  confirmOrder,
  getOrderStatusLabel,
  getOrderStatusColor,
  type MarketplaceOrder,
  type OrderStatus,
} from '@/shared/api/marketplaceOrders'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: 'all', label: 'Все заказы' },
  { value: 'pending', label: 'В ожидании' },
  { value: 'in_progress', label: 'В процессе' },
  { value: 'completed', label: 'Выполнено' },
  { value: 'cancelled', label: 'Отменён' },
]

function formatDate(d: string) {
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: ru }) } catch { return d }
}

function formatPrice(price: number | null) {
  if (price == null) return '—'
  return new Intl.NumberFormat('ru-KZ').format(price) + ' ₸'
}

function OrderStatusBadge({ status, buyerConfirmed }: { status: OrderStatus; buyerConfirmed: boolean }) {
  const label = getOrderStatusLabel(status, buyerConfirmed)
  const cls = getOrderStatusColor(status, buyerConfirmed)
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${cls}`}>
      {label}
    </span>
  )
}

export default function MyMarketplaceItems() {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [selectedOrder, setSelectedOrder] = useState<MarketplaceOrder | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [processing, setProcessing] = useState(false)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getMyMarketplaceOrders()
      setOrders(data)
    } catch (err: any) {
      setError(err?.message || 'Ошибка загрузки заказов')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOrders()
    const interval = setInterval(loadOrders, 30000)
    return () => clearInterval(interval)
  }, [loadOrders])

  const filteredOrders = orders.filter(o =>
    filterStatus === 'all' ? true : o.status === filterStatus
  )

  const pendingCount = orders.filter(o => o.status === 'pending' || o.status === 'in_progress').length

  function openDetail(order: MarketplaceOrder) {
    setSelectedOrder(order)
    setIsDetailModalOpen(true)
  }

  async function handleCancel(order: MarketplaceOrder) {
    if (!confirm(`Отказаться от заказа "${order.product?.title ?? 'товар'}"? Это действие нельзя отменить.`)) return
    setProcessing(true)
    try {
      await cancelOrder(order.id)
      await loadOrders()
      if (selectedOrder?.id === order.id) {
        setIsDetailModalOpen(false)
        setSelectedOrder(null)
      }
    } catch (err: any) {
      alert('Ошибка при отмене заказа: ' + (err?.message || ''))
    } finally {
      setProcessing(false)
    }
  }

  async function handleConfirm(order: MarketplaceOrder) {
    if (!confirm(`Подтвердить выполнение работы по заказу "${order.product?.title ?? 'товар'}"?`)) return
    setProcessing(true)
    try {
      await confirmOrder(order.id)
      await loadOrders()
      // Обновляем selectedOrder
      setSelectedOrder(prev => prev ? { ...prev, buyer_confirmed: true } : prev)
    } catch (err: any) {
      alert('Ошибка при подтверждении: ' + (err?.message || ''))
    } finally {
      setProcessing(false)
    }
  }

  const canCancel = (o: MarketplaceOrder) =>
    (o.status === 'pending' || o.status === 'in_progress') && !o.buyer_confirmed

  const canConfirm = (o: MarketplaceOrder) =>
    o.status === 'completed' && !o.buyer_confirmed

  // ── Рендер карточки заказа ─────────────────────────────────────────
  function OrderCard({ order }: { order: MarketplaceOrder }) {
    const img = order.product?.image_url
    return (
      <Card
        hover
        className="cursor-pointer"
        onClick={() => openDetail(order)}
      >
        <div className="relative">
          {/* Изображение */}
          <div className="aspect-[4/3] rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 mb-3">
            {img ? (
              <img src={img} alt={order.product?.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-gray-400">
                {(order.product?.title ?? '?').slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          {/* Статус badge поверх */}
          <div className="absolute top-2 right-2">
            <OrderStatusBadge status={order.status} buyerConfirmed={order.buyer_confirmed} />
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-gray-900 dark:text-white truncate">
            {order.product?.title ?? 'Товар удалён'}
          </h3>
          {order.vendor_org && (
            <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
              {order.vendor_org.name}
            </p>
          )}
          <div className="flex items-center justify-between mt-2">
            <span className="text-sm font-medium text-primary">
              {formatPrice(order.total_price)}
            </span>
            <span className="text-xs text-gray-400">{formatDate(order.created_at)}</span>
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
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Мои товары</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Просмотр статуса ваших заказов на товары
            {pendingCount > 0 && (
              <span className="ml-2 text-amber-600 dark:text-amber-400 font-medium">
                ({pendingCount} активных)
              </span>
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadOrders} disabled={loading}>
          Обновить
        </Button>
      </div>

      {/* Фильтр по статусу */}
      <div className="flex items-center gap-2 mb-6">
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
        >
          {STATUS_FILTERS.map(f => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        <span className="text-sm text-gray-500">
          {filteredOrders.length} заказ(ов)
        </span>
      </div>

      {/* Контент */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-100 dark:bg-gray-800 animate-pulse h-48" />
          ))}
        </div>
      ) : error ? (
        <Card>
          <div className="text-center py-12">
            <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
            <Button variant="outline" onClick={loadOrders}>Попробовать снова</Button>
          </div>
        </Card>
      ) : filteredOrders.length === 0 ? (
        <Card>
          <div className="text-center py-12">
            <div className="text-5xl mb-4">🛒</div>
            <p className="text-gray-600 dark:text-gray-400">
              {filterStatus === 'all' ? 'У вас пока нет заказов' : 'Нет заказов с таким статусом'}
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredOrders.map(order => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}

      {/* Модальное окно деталей заказа */}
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
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Статус заказа:</span>
              <OrderStatusBadge status={selectedOrder.status} buyerConfirmed={selectedOrder.buyer_confirmed} />
            </div>

            {/* Информация о товаре */}
            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-2">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Информация о товаре</h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <span className="text-gray-500">Название:</span>
                <span className="text-gray-900 dark:text-white">{selectedOrder.product?.title ?? '—'}</span>

                {selectedOrder.product?.description && (
                  <>
                    <span className="text-gray-500">Описание:</span>
                    <span className="text-gray-900 dark:text-white">{selectedOrder.product.description}</span>
                  </>
                )}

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

                {selectedOrder.vendor_org && (
                  <>
                    <span className="text-gray-500">Продавец:</span>
                    <span className="text-gray-900 dark:text-white">{selectedOrder.vendor_org.name}</span>
                  </>
                )}
              </div>
            </div>

            {/* Информация о заказе */}
            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-2">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Информация о заказе</h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <span className="text-gray-500">Дата заказа:</span>
                <span className="text-gray-900 dark:text-white">{formatDate(selectedOrder.created_at)}</span>
                {selectedOrder.message && (
                  <>
                    <span className="text-gray-500">Сообщение:</span>
                    <span className="text-gray-900 dark:text-white">{selectedOrder.message}</span>
                  </>
                )}
              </div>
            </div>

            {/* Подсказка для пользователя */}
            {selectedOrder.status === 'pending' && (
              <div className="text-sm text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                Ваш заказ ожидает обработки продавцом.
              </div>
            )}
            {selectedOrder.status === 'in_progress' && (
              <div className="text-sm text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                Продавец приступил к выполнению заказа.
              </div>
            )}
            {selectedOrder.status === 'completed' && !selectedOrder.buyer_confirmed && (
              <div className="text-sm text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-3">
                Продавец отметил заказ как выполненный. Пожалуйста, подтвердите получение.
              </div>
            )}
            {selectedOrder.status === 'completed' && selectedOrder.buyer_confirmed && (
              <div className="text-sm text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3">
                Заказ успешно завершён. Спасибо за сотрудничество!
              </div>
            )}
          </div>

          <ModalFooter>
            <Button
              variant="ghost"
              onClick={() => { setIsDetailModalOpen(false); setSelectedOrder(null) }}
            >
              Закрыть
            </Button>
            {canCancel(selectedOrder) && (
              <Button
                variant="outline"
                onClick={() => handleCancel(selectedOrder)}
                disabled={processing}
                className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-700 dark:hover:bg-red-900/20"
              >
                {processing ? 'Отмена...' : 'Отказаться от товара'}
              </Button>
            )}
            {canConfirm(selectedOrder) && (
              <Button
                variant="primary"
                onClick={() => handleConfirm(selectedOrder)}
                disabled={processing}
              >
                {processing ? 'Подтверждение...' : 'Подтвердить выполнение работы'}
              </Button>
            )}
          </ModalFooter>
        </Modal>
      )}
    </div>
  )
}
