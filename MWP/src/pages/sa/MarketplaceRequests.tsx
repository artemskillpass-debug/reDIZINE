import { useState, useEffect, useCallback } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import {
  getAllMarketplaceOrders,
  getOrderStatusLabel,
  getOrderStatusColor,
  type MarketplaceOrder,
  type OrderStatus,
} from '@/shared/api/marketplaceOrders'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'

const STATUS_FILTERS = [
  { value: 'all', label: 'Все заказы' },
  { value: 'pending', label: 'Ожидают' },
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

export default function MarketplaceRequests() {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [selectedOrder, setSelectedOrder] = useState<MarketplaceOrder | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getAllMarketplaceOrders()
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

  const activeCount = orders.filter(o => o.status === 'pending' || o.status === 'in_progress').length

  function openDetail(order: MarketplaceOrder) {
    setSelectedOrder(order)
    setIsDetailModalOpen(true)
  }

  return (
    <div className="p-6">
      {/* Заголовок */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Заказы маркетплейса</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Мониторинг всех заказов между организациями и продавцами
            {activeCount > 0 && (
              <span className="ml-2 text-amber-600 dark:text-amber-400 font-medium">
                ({activeCount} активных)
              </span>
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadOrders} disabled={loading}>
          Обновить
        </Button>
      </div>

      {/* Статистика */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        {[
          { label: 'Всего', count: orders.length, color: 'text-gray-700 dark:text-gray-300' },
          { label: 'Ожидают', count: orders.filter(o => o.status === 'pending').length, color: 'text-amber-600 dark:text-amber-400' },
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
          onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
        >
          {STATUS_FILTERS.map(f => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        <span className="text-sm text-gray-500">{filteredOrders.length} заказ(ов)</span>
      </div>

      {/* Контент */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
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
            <div className="text-5xl mb-4">📋</div>
            <p className="text-gray-600 dark:text-gray-400">
              {filterStatus === 'all' ? 'Заказов пока нет' : 'Нет заказов с таким статусом'}
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map(order => (
            <Card key={order.id} hover className="cursor-pointer" onClick={() => openDetail(order)}>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Изображение */}
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0">
                  {order.product?.image_url ? (
                    <img src={order.product.image_url} alt={order.product.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-lg font-bold text-gray-400">
                      {(order.product?.title ?? '?').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Информация */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                      {order.product?.title ?? 'Товар удалён'}
                    </h3>
                    <StatusBadge status={order.status} buyerConfirmed={order.buyer_confirmed} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-gray-500 dark:text-gray-400">
                    {order.buyer_org && (
                      <span>
                        Покупатель: <span className="text-gray-700 dark:text-gray-300">{order.buyer_org.name}</span>
                      </span>
                    )}
                    {order.vendor_org && (
                      <span>
                        Продавец: <span className="text-gray-700 dark:text-gray-300">{order.vendor_org.name}</span>
                      </span>
                    )}
                    <span>
                      Сумма: <span className="text-gray-700 dark:text-gray-300 font-medium">{formatPrice(order.total_price)}</span>
                    </span>
                    <span>{formatDate(order.created_at)}</span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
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
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Статус:</span>
              <StatusBadge status={selectedOrder.status} buyerConfirmed={selectedOrder.buyer_confirmed} />
              {selectedOrder.buyer_confirmed && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400">Покупатель подтвердил</span>
              )}
            </div>

            {/* Стороны сделки */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h3 className="text-xs font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wide mb-2">Покупатель</h3>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedOrder.buyer_org?.name ?? '—'}
                </p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
                <h3 className="text-xs font-semibold text-purple-700 dark:text-purple-300 uppercase tracking-wide mb-2">Продавец</h3>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedOrder.vendor_org?.name ?? '—'}
                </p>
              </div>
            </div>

            {/* Детали товара */}
            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-2">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Детали заказа</h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <span className="text-gray-500">Товар:</span>
                <span className="text-gray-900 dark:text-white">{selectedOrder.product?.title ?? '—'}</span>

                {selectedOrder.product?.category && (
                  <>
                    <span className="text-gray-500">Категория:</span>
                    <span className="text-gray-900 dark:text-white">{selectedOrder.product.category}</span>
                  </>
                )}

                <span className="text-gray-500">Количество:</span>
                <span className="text-gray-900 dark:text-white">{selectedOrder.quantity} шт.</span>

                <span className="text-gray-500">Сумма:</span>
                <span className="text-gray-900 dark:text-white font-medium">{formatPrice(selectedOrder.total_price)}</span>

                <span className="text-gray-500">Дата заказа:</span>
                <span className="text-gray-900 dark:text-white">{formatDate(selectedOrder.created_at)}</span>

                <span className="text-gray-500">Обновлён:</span>
                <span className="text-gray-900 dark:text-white">{formatDate(selectedOrder.updated_at)}</span>
              </div>
            </div>

            {selectedOrder.message && (
              <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-2">Сообщение</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">{selectedOrder.message}</p>
              </div>
            )}
          </div>

          <ModalFooter>
            <Button variant="ghost" onClick={() => { setIsDetailModalOpen(false); setSelectedOrder(null) }}>
              Закрыть
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </div>
  )
}
