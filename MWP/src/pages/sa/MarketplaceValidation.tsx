import { useState, useEffect } from 'react'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { authService } from '@/lib/authService'
import { CATEGORY_COLORS } from '@/components/marketplace/ProductCard'
import { getProducts, getOrganizations } from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'

type Product = {
  id: string
  title: string
  description: string | null
  price: number
  status: 'pending' | 'approved' | 'rejected'
  category: string | null
  created_at: string
  vendor_org_id: string
  image_url?: string | null
  organizations?: {
    name: string
  } | null
}

type StatusFilter = 'pending' | 'approved' | 'rejected' | 'all'

export default function SuperAdminMarketplaceValidation() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending')
  const [rejectingProduct, setRejectingProduct] = useState<Product | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false)
  const [processing, setProcessing] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  useEffect(() => {
    loadProducts()
  }, [statusFilter])

  async function loadProducts() {
    setLoading(true)
    try {
      const params = statusFilter !== 'all' ? { status: statusFilter } : undefined
      const [rows, orgs] = await Promise.all([
        getProducts(params),
        getOrganizations(),
      ])

      const orgMap = new Map<string, string>()
      ;(orgs ?? []).forEach((o: any) => orgMap.set(o.id, o.name ?? ''))

      const mapped: Product[] = (rows ?? [])
        .map((p: any) => ({
          id: p.id,
          title: p.title ?? '',
          description: p.description ?? null,
          price: Number(p.price ?? 0),
          status: (p.status as Product['status']) ?? 'pending',
          category: p.category ?? null,
          created_at: p.created_at ?? '',
          vendor_org_id: p.vendor_org_id ?? '',
          image_url: p.image_url ?? null,
          organizations: p.vendor_org_id
            ? { name: orgMap.get(p.vendor_org_id) ?? '' }
            : null,
        }))
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))

      setProducts(mapped)
    } catch (err) {
      handleApiError(err, 'Ошибка загрузки товаров')
    } finally {
      setLoading(false)
    }
  }

  async function handleApprove(productId: string) {
    if (!confirm('Одобрить этот товар?')) return

    setProcessing(productId)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        notify.error('Ошибка: Не авторизован')
        return
      }

      await apiClient.patch(`/functions/v1/products/${productId}`, {
        status: 'approved',
        rejection_reason: null,
        approved_by: user.id,
        approved_at: new Date().toISOString(),
      })
      notify.success('Товар одобрен')
      await loadProducts()
    } catch (err: any) {
      handleApiError(err, 'Ошибка одобрения товара')
    } finally {
      setProcessing(null)
    }
  }

  function handleRejectClick(product: Product) {
    setRejectingProduct(product)
    setRejectionReason('')
    setIsRejectModalOpen(true)
  }

  async function handleReject() {
    if (!rejectingProduct) return
    if (!rejectionReason.trim()) {
      notify.warn('Введите причину отклонения')
      return
    }

    setProcessing(rejectingProduct.id)
    try {
      await apiClient.patch(`/functions/v1/products/${rejectingProduct.id}`, {
        status: 'rejected',
        rejection_reason: rejectionReason.trim(),
      })
      notify.success('Товар отклонён')
      setIsRejectModalOpen(false)
      setRejectingProduct(null)
      setRejectionReason('')
      await loadProducts()
    } catch (err: any) {
      handleApiError(err, 'Ошибка отклонения товара')
    } finally {
      setProcessing(null)
    }
  }

  const filteredProducts = products.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.organizations?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const STATUS_COLORS: Record<string, string> = { pending: '#f59e0b', approved: '#10b981', rejected: '#ef4444' }
  const STATUS_LABELS: Record<string, string> = { pending: 'На модерации', approved: 'Одобрен', rejected: 'Отклонён' }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="h2 mb-2">Валидация товаров</h1>
          <p className="text-gray-600 dark:text-gray-400">Модерация товаров маркетплейса</p>
        </div>
        {/* Переключатель Grid / List */}
        <div className="flex rounded-lg overflow-hidden border border-gray-700 self-start">
          <button type="button" onClick={() => setViewMode('grid')} title="Сетка" className={['px-3 py-2 text-sm transition-colors', viewMode === 'grid' ? 'bg-blue-600 text-white' : 'bg-transparent text-gray-400 hover:text-gray-200'].join(' ')}>⊞</button>
          <button type="button" onClick={() => setViewMode('list')} title="Список" className={['px-3 py-2 text-sm transition-colors', viewMode === 'list' ? 'bg-blue-600 text-white' : 'bg-transparent text-gray-400 hover:text-gray-200'].join(' ')}>☰</button>
        </div>
      </div>

      {/* Поиск + статус фильтры */}
      <div className="mb-6 flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <Input
            placeholder="Поиск по названию или продавцу..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {(['pending', 'approved', 'rejected', 'all'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={['px-4 py-2 rounded-lg text-sm font-medium transition-all', statusFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white border border-gray-700'].join(' ')}
            >
              {s === 'pending' ? 'На модерации' : s === 'approved' ? 'Одобренные' : s === 'rejected' ? 'Отклонённые' : 'Все'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-gray-800 bg-gray-900 overflow-hidden animate-pulse">
              <div className="h-40 bg-gray-800" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-800 rounded w-3/4" />
                <div className="h-3 bg-gray-800 rounded w-1/2" />
                <div className="h-3 bg-gray-800 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <span className="text-5xl mb-4">🔍</span>
          <p className="font-semibold text-gray-400">
            {searchQuery ? 'Товары не найдены' : statusFilter === 'pending' ? 'Нет товаров на модерации' : 'Товаров нет'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredProducts.map((product) => {
            const statusColor = STATUS_COLORS[product.status] ?? '#6b7280'
            const categoryColor = product.category ? CATEGORY_COLORS[product.category] ?? CATEGORY_COLORS['Другое'] : undefined
            const initials = product.title.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')
            const isPending = product.status === 'pending'
            const isRejected = product.status === 'rejected'

            return (
              <div key={product.id} className="group flex flex-col rounded-xl border border-gray-800 bg-gray-900 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-600 hover:shadow-xl hover:shadow-black/30">
                {/* Верхний блок */}
                <div className="relative h-40 shrink-0 overflow-hidden bg-gradient-to-br from-gray-800 to-gray-700">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-3xl font-extrabold text-gray-500 select-none tracking-widest">{initials}</span>
                    </div>
                  )}
                  {product.category && categoryColor && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-semibold text-white" style={{ backgroundColor: categoryColor + 'cc' }}>
                      {product.category}
                    </span>
                  )}
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-semibold text-white" style={{ backgroundColor: statusColor + 'dd' }}>
                    {STATUS_LABELS[product.status]}
                  </span>
                </div>

                {/* Тело */}
                <div className="flex flex-col flex-1 p-4 gap-1">
                  <h3 className="font-bold text-white leading-snug line-clamp-2" title={product.title}>{product.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">{product.organizations?.name || '—'}</p>
                  {product.description && (
                    <p className="text-xs text-gray-600 line-clamp-2 mt-1">{product.description}</p>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-2 border-t border-gray-800 mt-auto">
                  <div>
                    <span className="text-base font-extrabold text-blue-400 tabular-nums">
                      {product.price.toLocaleString('ru-RU')} ₸
                    </span>
                    <p className="text-xs text-gray-600 mt-0.5">{new Date(product.created_at).toLocaleDateString('ru-RU')}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(isPending || isRejected) && (
                      <button
                        onClick={() => handleApprove(product.id)}
                        disabled={processing === product.id}
                        className="px-3 h-8 rounded-lg text-xs font-semibold bg-emerald-600/20 text-emerald-400 border border-emerald-700 hover:bg-emerald-600/40 transition-colors disabled:opacity-50"
                      >
                        {processing === product.id ? '...' : 'Одобрить'}
                      </button>
                    )}
                    {isPending && (
                      <button
                        onClick={() => handleRejectClick(product)}
                        disabled={processing === product.id}
                        className="px-3 h-8 rounded-lg text-xs font-semibold bg-red-600/20 text-red-400 border border-red-700 hover:bg-red-600/40 transition-colors disabled:opacity-50"
                      >
                        Отклонить
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* List mode — классическая таблица */
        <div className="rounded-xl border border-gray-800 bg-gray-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-gray-800">
                <tr>
                  <th className="w-[56px] px-4 py-3"></th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Название</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Продавец</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Цена</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Статус</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Создано</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-800/50 transition-colors">
                    <td className="px-4 py-3">
                      {product.image_url ? (
                        <img src={product.image_url} alt={product.title} className="w-10 h-10 rounded-lg object-cover" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-gray-800 flex items-center justify-center">
                          <span className="text-xs font-bold text-gray-500">
                            {product.title.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-white">{product.title}</p>
                      {product.description && <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{product.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-400">{product.organizations?.name || '—'}</td>
                    <td className="px-4 py-3 text-sm font-medium text-blue-400 tabular-nums">{product.price.toLocaleString('ru-RU')} ₸</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold text-white" style={{ backgroundColor: (STATUS_COLORS[product.status] ?? '#6b7280') + 'dd' }}>
                        {STATUS_LABELS[product.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(product.created_at).toLocaleDateString('ru-RU')}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {(product.status === 'pending' || product.status === 'rejected') && (
                          <button onClick={() => handleApprove(product.id)} disabled={processing === product.id} className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors disabled:opacity-50">
                            {processing === product.id ? '...' : 'Одобрить'}
                          </button>
                        )}
                        {product.status === 'pending' && (
                          <button onClick={() => handleRejectClick(product)} disabled={processing === product.id} className="text-xs text-red-400 hover:text-red-300 transition-colors disabled:opacity-50">
                            Отклонить
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Модальное окно отклонения */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => {
          setIsRejectModalOpen(false)
          setRejectingProduct(null)
          setRejectionReason('')
        }}
        title="Отклонить товар"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
              Товар: <strong>{rejectingProduct?.title}</strong>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-500 mb-4">
              Укажите причину отклонения товара. Эта информация будет видна продавцу.
            </p>
          </div>
          <Input
            label="Причина отклонения *"
            placeholder="Введите причину отклонения..."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            multiline
            rows={4}
            required
          />
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsRejectModalOpen(false)
              setRejectingProduct(null)
              setRejectionReason('')
            }}
            disabled={processing === rejectingProduct?.id}
          >
            Отмена
          </Button>
          <Button
            onClick={handleReject}
            disabled={processing === rejectingProduct?.id || !rejectionReason.trim()}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {processing === rejectingProduct?.id ? 'Отклонение...' : 'Отклонить'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
