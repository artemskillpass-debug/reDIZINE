import { useState, useEffect, useMemo } from 'react'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { Pencil, Trash2, Package, Plus, Camera } from 'lucide-react'
import { authService } from '@/lib/authService'
import { getMyProfile, getProducts, getProductsPaginated } from '@/shared/api/backendReads'
import { apiClient, normalizeList, type BackendListResponse } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import MultiImageUpload from '@/components/MultiImageUpload'
import { uploadProductImages, deleteProductImage } from '@/shared/api/marketplace'
import { ProductRatingBadge } from '@/components/reviews/ProductRatingBadge'

type Product = {
  id: string
  title: string
  description: string | null
  price: number
  is_active: boolean
  status: 'pending' | 'approved' | 'rejected'
  rejection_reason: string | null
  type: 'product' | 'service'
  category: string | null
  created_at: string
  image_url?: string | null
  image_urls?: string[] | null
  rating_avg?: number
  rating_count?: number
}

const DEFAULT_CATEGORIES = [
  'Пожарная безопасность',
  'Охрана труда',
  'СЭЗ',
  'Антитеррор',
  'Оснащение для инвалидов',
  'Другое',
]

export default function VendorProducts() {
  const [products, setProducts] = useState<Product[]>([])
  const [statsProducts, setStatsProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'product' | 'service'>('all')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(12)
  const [total, setTotal] = useState(0)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    is_active: true,
    type: 'product' as 'product' | 'service',
    category: '',
  })
  const [categories, setCategories] = useState<string[]>([])
  const [categoryError, setCategoryError] = useState<string>('')
  const [customCategory, setCustomCategory] = useState<string>('')
  // Множественные фото: новые файлы + сохранённые URL
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [keptImageUrls, setKeptImageUrls] = useState<string[]>([])
  const [uploadingImage, setUploadingImage] = useState(false)

  useEffect(() => {
    loadCategories()
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadProducts()
    }, 250)
    return () => window.clearTimeout(timeoutId)
  }, [page, searchQuery, filterType, filterCategory, filterStatus])

  useEffect(() => {
    loadProductStats()
  }, [])

  async function loadCategories() {
    try {
      const raw = await apiClient.get<BackendListResponse<{ id: string; name: string }>>(
        '/functions/v1/marketplace-categories',
      )
      const norm = normalizeList(raw)
      const names = norm.items.map((c) => c.name).filter(Boolean)
      setCategories(names.length > 0 ? [...names, 'Другое'] : DEFAULT_CATEGORIES)
    } catch {
      setCategories(DEFAULT_CATEGORIES)
    }
  }

  async function loadProducts() {
    setLoading(true)
    try {
      const result = await getProductsPaginated({
        search: searchQuery.trim() || undefined,
        type: filterType === 'all' ? undefined : filterType,
        category: filterCategory === 'all' ? undefined : filterCategory,
        status: filterStatus === 'all' ? undefined : filterStatus,
        page,
        page_size: pageSize,
      })
      setProducts((result.items ?? []) as Product[])
      setTotal(result.total)
    } catch (err) {
      handleApiError(err, 'Ошибка загрузки товаров')
      setProducts([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }

  async function loadProductStats() {
    try {
      const data = await getProducts()
      setStatsProducts((data ?? []) as Product[])
    } catch {
      setStatsProducts([])
    }
  }

  function handleCreate() {
    setFormData({
      title: '',
      description: '',
      price: '',
      is_active: true,
      type: 'product',
      category: '',
    })
    setCategoryError('')
    setCustomCategory('')
    setImageFiles([])
    setKeptImageUrls([])
    setIsCreateModalOpen(true)
  }

  function handleEdit(product: Product) {
    setEditingProduct(product)
    setFormData({
      title: product.title,
      description: product.description || '',
      price: product.price.toString(),
      is_active: product.is_active,
      type: product.type || 'product',
      category: product.category || '',
    })
    setCategoryError('')
    // Если категория не из стандартного списка — режим "Другое" с кастомным значением
    const isCustomCat = product.category
      ? !categories.includes(product.category)
      : false
    if (isCustomCat && product.category) {
      setFormData((prev) => ({ ...prev, category: 'Другое' }))
      setCustomCategory(product.category)
    } else {
      setCustomCategory('')
    }
    setImageFiles([])
    // Заполняем сохранённые URL из image_urls, если нет — из image_url
    const existingUrls = product.image_urls?.length
      ? product.image_urls
      : product.image_url
      ? [product.image_url]
      : []
    setKeptImageUrls(existingUrls)
    setIsEditModalOpen(true)
  }

  async function handleSave() {
    setCategoryError('')
    if (!formData.title.trim() || !formData.price) {
      notify.warn('Заполните название и цену')
      return
    }

    if (!formData.category.trim()) {
      setCategoryError('Выберите категорию')
      return
    }

    if (formData.category === 'Другое' && !customCategory.trim()) {
      setCategoryError('Введите название категории')
      return
    }

    const price = parseFloat(formData.price)
    if (isNaN(price) || price < 0) {
      notify.warn('Цена должна быть положительным числом')
      return
    }

    setSaving(true)
    setUploadingImage(imageFiles.length > 0)
    try {
      const user = await authService.getCurrentUser()
      if (!user) throw new Error('Пользователь не авторизован')

      const resolvedCategory =
        formData.category === 'Другое' ? customCategory.trim() : formData.category.trim()

      const productData: Record<string, unknown> = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        price: price,
        is_active: formData.is_active,
        type: formData.type,
        category: resolvedCategory,
      }

      if (editingProduct) {
        // Удаляем фото, которые пользователь убрал (были в product.image_urls, но нет в keptImageUrls)
        const oldUrls = editingProduct.image_urls?.length
          ? editingProduct.image_urls
          : editingProduct.image_url
          ? [editingProduct.image_url]
          : []
        const removedUrls = oldUrls.filter((u) => !keptImageUrls.includes(u))
        for (const url of removedUrls) {
          await deleteProductImage(url)
        }

        // Загружаем новые фото
        let uploadedUrls: string[] = []
        if (imageFiles.length > 0) {
          setUploadingImage(true)
          uploadedUrls = await uploadProductImages(imageFiles, user.id, editingProduct.id)
        }

        const finalUrls = [...keptImageUrls, ...uploadedUrls]
        productData.image_url = finalUrls[0] ?? null
        productData.image_urls = finalUrls

        productData.status = 'pending'
        productData.rejection_reason = null

        await apiClient.patch(`/functions/v1/products/${editingProduct.id}`, productData)
        notify.success('Товар обновлён и отправлен на модерацию')
      } else {
        const profiles = await getMyProfile()
        const orgId = profiles[0]?.organization_id
        if (!orgId) {
          throw new Error('Не удалось получить информацию об организации. Обратитесь к администратору.')
        }

        productData.status = 'pending'
        productData.vendor_org_id = orgId

        const created = await apiClient.post<{ id?: string } & Record<string, unknown>>(
          '/functions/v1/products',
          productData,
        )

        if (imageFiles.length > 0 && created?.id) {
          setUploadingImage(true)
          const uploaded = await uploadProductImages(imageFiles, user.id, created.id)
          if (uploaded.length > 0) {
            await apiClient.patch(`/functions/v1/products/${created.id}`, {
              image_url: uploaded[0],
              image_urls: uploaded,
            })
          }
        }
        notify.success('Товар создан и отправлен на модерацию')
      }

      setIsCreateModalOpen(false)
      setIsEditModalOpen(false)
      setEditingProduct(null)
      setImageFiles([])
      setKeptImageUrls([])
      setCustomCategory('')
      await loadProducts()
      await loadProductStats()
    } catch (err) {
      handleApiError(err, 'Ошибка сохранения товара')
    } finally {
      setSaving(false)
      setUploadingImage(false)
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Удалить товар "${title}"?`)) return

    setDeletingId(id)
    try {
      await apiClient.delete(`/functions/v1/products/${id}`)
      notify.success(`Товар "${title}" удалён`)
      setProducts((prev) => prev.filter((p) => p.id !== id))
      setStatsProducts((prev) => prev.filter((p) => p.id !== id))
      setTotal((prev) => Math.max(0, prev - 1))
    } catch (err) {
      handleApiError(err, 'Ошибка удаления товара')
    } finally {
      setDeletingId(null)
    }
  }

  const kpis = useMemo(() => {
    const total = statsProducts.length
    const pending = statsProducts.filter((p) => p.status === 'pending').length
    const approved = statsProducts.filter((p) => p.status === 'approved').length
    const rejected = statsProducts.filter((p) => p.status === 'rejected').length
    const active = statsProducts.filter((p) => p.is_active).length
    return { total, pending, approved, rejected, active }
  }, [statsProducts])

  const selectClass =
    'px-3 py-2 text-sm border border-gray-700 rounded-xl bg-gray-800 text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 min-w-0 cursor-pointer'

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6 mb-6">
        <div>
          <h1 className="h2 mb-2">Товары и услуги</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Управление вашими товарами и услугами
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-gray-800 border border-gray-700 text-gray-300">
              Всего: {kpis.total}
            </span>
            <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-400">
              На модерации: {kpis.pending}
            </span>
            <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-green-500/10 border border-green-500/30 text-green-400">
              Одобрено: {kpis.approved}
            </span>
            {kpis.rejected > 0 && (
              <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-red-500/10 border border-red-500/30 text-red-400">
                Отклонено: {kpis.rejected}
              </span>
            )}
            <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              Активные: {kpis.active}
            </span>
          </div>
        </div>
        <Button onClick={handleCreate} className="shrink-0">
          <Plus className="w-5 h-5 mr-2 inline" />
          Добавить товар/услугу
        </Button>
      </div>

      {/* Filter Panel */}
      <div className="mb-6 p-4 rounded-2xl bg-gray-900 border border-gray-800">
        <div className="flex flex-col md:flex-row gap-4 md:items-end flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <Input
              placeholder="Поиск по названию..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="flex flex-wrap gap-3 md:gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Тип</label>
              <select
                value={filterType}
                onChange={(e) => {
                  setFilterType(e.target.value as 'all' | 'product' | 'service')
                  setPage(1)
                }}
                className={selectClass}
              >
                <option value="all">Все</option>
                <option value="product">Товар</option>
                <option value="service">Услуга</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Категория</label>
              <select
                value={filterCategory}
                onChange={(e) => {
                  setFilterCategory(e.target.value)
                  setPage(1)
                }}
                className={selectClass}
              >
                <option value="all">Все</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Статус</label>
              <select
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value as 'all' | 'pending' | 'approved' | 'rejected')
                  setPage(1)
                }}
                className={selectClass}
              >
                <option value="all">Все</option>
                <option value="pending">На модерации</option>
                <option value="approved">Одобрено</option>
                <option value="rejected">Отклонено</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Table (Desktop) / Cards (Mobile) */}
      <div className="rounded-2xl border border-gray-800 bg-gray-900 overflow-hidden min-w-0">
        {loading ? (
          <div className="py-16 text-center text-gray-500 dark:text-gray-400">
            Загрузка...
          </div>
        ) : products.length === 0 ? (
          /* Empty State */
          <div className="py-20 px-6 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-800 border border-gray-700 mb-5">
              <Package className="w-7 h-7 text-gray-600" />
            </div>
            <h3 className="text-base font-semibold text-gray-300 mb-2">
              {searchQuery || filterType !== 'all' || filterCategory !== 'all' || filterStatus !== 'all'
                ? 'Товары не найдены'
                : 'Пока нет товаров'}
            </h3>
            <p className="text-sm text-gray-600 mb-6 max-w-xs mx-auto">
              {searchQuery || filterType !== 'all' || filterCategory !== 'all' || filterStatus !== 'all'
                ? 'Попробуйте изменить фильтры или поисковый запрос'
                : 'Добавьте первый товар или услугу, чтобы начать продавать в маркетплейсе'}
            </p>
            <Button onClick={handleCreate}>
              <Plus className="w-5 h-5 mr-2 inline" />
              Добавить товар/услугу
            </Button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-auto max-h-[calc(100vh-420px)]">
              <table className="w-full table-fixed">
                <thead className="sticky top-0 z-10 bg-gray-800/80 backdrop-blur border-b border-gray-700">
                  <tr>
                    <th className="w-[56px] px-4 py-4"></th>
                    <th className="w-[18%] px-5 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-widest">Название</th>
                    <th className="w-[14%] px-4 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-widest">Категория</th>
                    <th className="w-[18%] px-4 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-widest">Описание</th>
                    <th className="w-[10%] px-4 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-widest">Цена</th>
                    <th className="w-[12%] px-4 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-widest">Статус</th>
                    <th className="w-[8%] px-4 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-widest">Активен</th>
                    <th className="w-[8%] px-4 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-widest">Создано</th>
                    <th className="w-[12%] px-4 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-widest">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {products.map((product) => (
                    <tr
                      key={product.id}
                      className="hover:bg-gray-800/50 transition-colors border-b border-gray-800/60 last:border-0"
                    >
                      <td className="px-4 py-3">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.title}
                            className="w-10 h-10 rounded-xl object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-gray-800 border border-gray-700/50 flex items-center justify-center shrink-0">
                            <Camera className="w-4 h-4 text-gray-600" />
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900 dark:text-white truncate" title={product.title}>{product.title}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          {product.type === 'product' ? 'Товар' : 'Услуга'}
                        </p>
                        <div className="mt-1">
                          <ProductRatingBadge avg={product.rating_avg ?? 0} count={product.rating_count ?? 0} />
                        </div>
                      </td>
                      <td className="px-4 py-4 min-w-0">
                        <span
                          className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 truncate max-w-full align-middle"
                          title={product.category || undefined}
                        >
                          {product.category || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 truncate" title={product.description || undefined}>
                          {product.description || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-sm font-bold text-blue-400 tabular-nums">
                          {product.price.toLocaleString('ru-RU')} ₸
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {product.status === 'approved' ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-500/10 text-green-400 border border-green-500/20">
                            Одобрен
                          </span>
                        ) : product.status === 'rejected' ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                            Отклонён
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            На модерации
                          </span>
                        )}
                        {product.status === 'rejected' && product.rejection_reason && (
                          <p className="text-xs text-red-400/70 mt-1 truncate max-w-[130px]" title={product.rejection_reason}>
                            ↳ {product.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${
                          product.is_active
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-gray-700/50 text-gray-500 border-gray-600/30'
                        }`}>
                          {product.is_active ? 'Активен' : 'Неактивен'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-400">
                        {new Date(product.created_at).toLocaleDateString('ru-RU')}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(product)}
                            disabled={product.status === 'approved'}
                            title={product.status === 'approved' ? 'Нельзя редактировать одобренный товар' : 'Редактировать'}
                            className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-700 bg-transparent text-gray-400 hover:text-white hover:border-gray-500 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(product.id, product.title)}
                            disabled={deletingId === product.id}
                            title="Удалить"
                            className="w-8 h-8 flex items-center justify-center rounded-lg border border-red-800/50 bg-transparent text-red-500 hover:bg-red-500/10 hover:border-red-500/50 transition-all disabled:opacity-30"
                          >
                            {deletingId === product.id ? (
                              <span className="text-xs">…</span>
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                {products.map((product) => (
                  <div
                  key={product.id}
                  className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                >
                  <div className="flex justify-between items-start gap-3 mb-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-900 dark:text-white truncate">{product.title}</p>
                      <div className="mt-1">
                        <ProductRatingBadge avg={product.rating_avg ?? 0} count={product.rating_count ?? 0} />
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Badge variant={product.type === 'product' ? 'info' : 'success'} size="sm">
                          {product.type === 'product' ? 'Товар' : 'Услуга'}
                        </Badge>
                        {product.category && (
                          <Badge variant="neutral" size="sm" className="truncate max-w-[120px]">
                            {product.category}
                          </Badge>
                        )}
                        <Badge
                          variant={product.status === 'approved' ? 'success' : product.status === 'rejected' ? 'error' : 'warning'}
                          size="sm"
                        >
                          {product.status === 'approved' ? 'Одобрен' : product.status === 'rejected' ? 'Отклонён' : 'На модерации'}
                        </Badge>
                        <Badge variant={product.is_active ? 'success' : 'neutral'} size="sm">
                          {product.is_active ? 'Активен' : 'Неактивен'}
                        </Badge>
                      </div>
                    </div>
                    <span className="text-base font-semibold text-gray-900 dark:text-white tabular-nums shrink-0">
                      {product.price.toLocaleString('ru-RU')} ₸
                    </span>
                  </div>
                  {product.description && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-3">
                      {product.description}
                    </p>
                  )}
                  <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(product)}
                      disabled={product.status === 'approved'}
                      title={product.status === 'approved' ? 'Нельзя редактировать' : 'Редактировать'}
                    >
                      <Pencil className="w-4 h-4 mr-1" />
                      Редактировать
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(product.id, product.title)}
                      disabled={deletingId === product.id}
                      className="border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      {deletingId === product.id ? 'Удаление...' : (
                        <><Trash2 className="w-4 h-4 mr-1" />Удалить</>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Показано {products.length === 0 && total === 0 ? 0 : (page - 1) * pageSize + 1}
          {'–'}
          {(page - 1) * pageSize + products.length} из {total}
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
          <span className="text-sm text-gray-600 dark:text-gray-400">
            Страница {page}
          </span>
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

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Добавить товар или услугу"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название *"
            placeholder="Введите название товара..."
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Описание
            </label>
            <textarea
              placeholder="Введите описание..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors resize-none"
            />
          </div>
          <MultiImageUpload
            newFiles={imageFiles}
            onNewFilesChange={setImageFiles}
            existingUrls={keptImageUrls}
            onExistingUrlsChange={setKeptImageUrls}
            disabled={saving}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Тип *
            </label>
            <select
              value={formData.type}
              onChange={(e) =>
                setFormData({ ...formData, type: e.target.value as 'product' | 'service' })
              }
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
              required
            >
              <option value="product">Товар</option>
              <option value="service">Услуга</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Категория *
            </label>
            <select
              value={formData.category}
              onChange={(e) => {
                setFormData({ ...formData, category: e.target.value })
                setCategoryError('')
                if (e.target.value !== 'Другое') setCustomCategory('')
              }}
              className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 ${
                categoryError && formData.category !== 'Другое' ? 'border-red-500 dark:border-red-600' : 'border-gray-300 dark:border-gray-600'
              }`}
              required
            >
              <option value="">Выберите категорию</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {formData.category === 'Другое' && (
              <div className="mt-2">
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => {
                    setCustomCategory(e.target.value)
                    setCategoryError('')
                  }}
                  placeholder="Введите название категории..."
                  autoFocus
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-colors ${
                    categoryError ? 'border-red-500 dark:border-red-600' : 'border-gray-300 dark:border-gray-600'
                  }`}
                />
              </div>
            )}
            {categoryError && (
              <p className="mt-1 text-sm text-red-600 dark:text-red-400">{categoryError}</p>
            )}
          </div>
          <Input
            label="Цена *"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={formData.price}
            onChange={(e) =>
              setFormData({ ...formData, price: e.target.value })
            }
            required
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formData.is_active}
              onChange={(e) =>
                setFormData({ ...formData, is_active: e.target.checked })
              }
              className="rounded"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {formData.type === 'product' ? 'Товар активен' : 'Услуга активна'}
            </span>
          </label>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsCreateModalOpen(false)}
            disabled={saving}
          >
            Отмена
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {uploadingImage ? `Загрузка фото... (${imageFiles.length})` : saving ? 'Сохранение...' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
        setIsEditModalOpen(false)
        setEditingProduct(null)
        setImageFiles([])
        setKeptImageUrls([])
      }}
      title="Редактировать товар"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название *"
            placeholder="Введите название товара..."
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Описание
            </label>
            <textarea
              placeholder="Введите описание..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors resize-none"
            />
          </div>
          <MultiImageUpload
            newFiles={imageFiles}
            onNewFilesChange={setImageFiles}
            existingUrls={keptImageUrls}
            onExistingUrlsChange={setKeptImageUrls}
            disabled={saving}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Тип *
            </label>
            <select
              value={formData.type}
              onChange={(e) =>
                setFormData({ ...formData, type: e.target.value as 'product' | 'service' })
              }
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
              required
            >
              <option value="product">Товар</option>
              <option value="service">Услуга</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Категория *
            </label>
            <select
              value={formData.category}
              onChange={(e) => {
                setFormData({ ...formData, category: e.target.value })
                setCategoryError('')
                if (e.target.value !== 'Другое') setCustomCategory('')
              }}
              className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 ${
                categoryError && formData.category !== 'Другое' ? 'border-red-500 dark:border-red-600' : 'border-gray-300 dark:border-gray-600'
              }`}
              required
            >
              <option value="">Выберите категорию</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {formData.category === 'Другое' && (
              <div className="mt-2">
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => {
                    setCustomCategory(e.target.value)
                    setCategoryError('')
                  }}
                  placeholder="Введите название категории..."
                  autoFocus
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-colors ${
                    categoryError ? 'border-red-500 dark:border-red-600' : 'border-gray-300 dark:border-gray-600'
                  }`}
                />
              </div>
            )}
            {categoryError && (
              <p className="mt-1 text-sm text-red-600 dark:text-red-400">{categoryError}</p>
            )}
          </div>
          <Input
            label="Цена *"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={formData.price}
            onChange={(e) =>
              setFormData({ ...formData, price: e.target.value })
            }
            required
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formData.is_active}
              onChange={(e) =>
                setFormData({ ...formData, is_active: e.target.checked })
              }
              className="rounded"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {formData.type === 'product' ? 'Товар активен' : 'Услуга активна'}
            </span>
          </label>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsEditModalOpen(false)
              setEditingProduct(null)
              setImageFiles([])
              setKeptImageUrls([])
            }}
            disabled={saving}
          >
            Отмена
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {uploadingImage ? `Загрузка фото... (${imageFiles.length})` : saving ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
