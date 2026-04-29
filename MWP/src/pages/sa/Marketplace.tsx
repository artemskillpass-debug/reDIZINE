import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import {
  getAllMarketplaceItems,
  createMarketplaceItem,
  updateMarketplaceItem,
  deleteMarketplaceItem,
  uploadMarketplaceImage,
  deleteMarketplaceImage,
  type MarketplaceItem,
  type CreateMarketplaceItemData,
} from '@/shared/api/marketplace'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { Eye, Pencil, Trash2, Camera } from 'lucide-react'
import { StatsHeader } from '@/components/marketplace/StatsHeader'
import { MarketplaceFilters, type StatusOption } from '@/components/marketplace/MarketplaceFilters'
import { ProductTable, type ColumnDef } from '@/components/marketplace/ProductTable'
import { ItemStatusBadge } from '@/components/marketplace/StatusBadge'
import { CATEGORY_COLORS } from '@/components/marketplace/ProductCard'
import { ProductReviewSection } from '@/components/reviews/ProductReviewSection'

type MarketplaceItemWithSource = MarketplaceItem & { _source?: 'products' | 'marketplace_items' }

const SA_STATUS_OPTIONS: StatusOption[] = [
  { value: 'active', label: 'Активен' },
  { value: 'draft', label: 'Черновик' },
  { value: 'inactive', label: 'Неактивен' },
]

export default function Marketplace() {
  const { t } = useTranslation()
  const { role } = useAuthInfo()
  const isSuperAdmin = role === 'super_admin'

  const [items, setItems] = useState<MarketplaceItemWithSource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [selectedVendorId, setSelectedVendorId] = useState<string>('all')
  const [categories, setCategories] = useState<string[]>([])
  const [vendors, setVendors] = useState<Array<{ id: string; name: string }>>([])

  // Модальные окна
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<MarketplaceItemWithSource | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  // Форма создания/редактирования
  const [formData, setFormData] = useState<CreateMarketplaceItemData>({
    title: '',
    description: '',
    company_name: '',
    company_description: '',
    price: 0,
    currency: 'KZT',
    category: '',
    status: 'active',
    is_published: false,
    vendor_id: null,
  })
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [galleryIndex, setGalleryIndex] = useState(0)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  useEffect(() => {
    loadCategories()
    loadVendors()
    loadItems()
  }, [])

  async function loadCategories() {
    // TODO(backend): GET /functions/v1/marketplace/categories — не реализован, используем hardcoded fallback
    console.warn('[sa/Marketplace] loadCategories: backend not implemented, using hardcoded fallback')
    const fallback = ['Пожарная безопасность', 'Охрана труда', 'СЭЗ', 'Антитеррор', 'Оснащение для инвалидов', 'Другое']
    setCategories(fallback)
  }

  async function loadVendors() {
    // TODO(backend): GET /functions/v1/organizations?type=vendor — не реализован
    console.warn('[sa/Marketplace] loadVendors: backend endpoint not implemented, vendors list is empty')
    setVendors([])
  }

  async function loadItems() {
    setLoading(true)
    setError(null)
    try {
      const allItems: MarketplaceItemWithSource[] = []

      // TODO(backend): GET /functions/v1/products — vendor products endpoint не реализован
      // Товары вендоров из products пропускаем — для них пока нет публикуемого backend-эндпоинта
      console.warn('[sa/Marketplace] loadItems: vendor products skipped (backend not implemented)')

      // Товары из legacy таблицы marketplace_items (SA-созданные)
      try {
        const marketplaceItems = await getAllMarketplaceItems()
        const fromMarketplace = marketplaceItems.map((mi) => ({
          ...mi,
          _source: 'marketplace_items' as const,
        }))
        allItems.push(...fromMarketplace)
      } catch (err) {
        console.warn('Could not load marketplace_items:', err)
      }

      allItems.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      setItems(allItems)
    } catch (err: any) {
      console.error('Error loading marketplace items:', err)
      setError(err?.message || t('sa.marketplace.errors.loadError'))
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  function openCreateModal() {
    setFormData({
      title: '',
      description: '',
      company_name: '',
      company_description: '',
      price: 0,
      currency: 'KZT',
      category: '',
      status: 'active',
      is_published: false,
      vendor_id: null,
    })
    setImageFile(null)
    setImagePreview(null)
    setIsCreateModalOpen(true)
  }

  function openEditModal(item: MarketplaceItem) {
    setSelectedItem(item)
    setFormData({
      title: item.title,
      description: item.description || '',
      company_name: item.company_name,
      company_description: item.company_description || '',
      price: item.price,
      currency: item.currency,
      category: item.category || '',
      status: item.status,
      is_published: item.is_published || false,
      vendor_id: item.vendor_id || null,
    })
    setImagePreview(item.image_url || null)
    setImageFile(null)
    setIsEditModalOpen(true)
  }

  function openDetailModal(item: MarketplaceItem) {
    setSelectedItem(item)
    setGalleryIndex(0)
    setIsDetailModalOpen(true)
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) {
      setImageFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  async function handleCreate() {
    if (!formData.title.trim() || !formData.vendor_id) {
      alert(t('sa.marketplace.errors.fillRequired') || 'Заполните все обязательные поля')
      return
    }

    if (formData.price <= 0) {
      alert(t('sa.marketplace.errors.invalidPrice'))
      return
    }

    setSaving(true)
    try {
      let imageUrl: string | undefined = formData.image_url || undefined

      // Загружаем изображение, если выбрано
      if (imageFile) {
        // Сначала создаем товар без изображения, чтобы получить ID
        const tempItem = await createMarketplaceItem({
          ...formData,
          image_url: undefined,
        })
        imageUrl = await uploadMarketplaceImage(imageFile, tempItem.id)
        // Обновляем товар с URL изображения
        await updateMarketplaceItem(tempItem.id, { image_url: imageUrl })
      } else {
        await createMarketplaceItem(formData)
      }

      setIsCreateModalOpen(false)
      await loadItems()
    } catch (err: any) {
      console.error('Error creating item:', err)
      alert(t('sa.marketplace.errors.createError') + ': ' + (err?.message || ''))
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate() {
    if (!selectedItem) return

    const fromProducts = (selectedItem as MarketplaceItemWithSource)._source === 'products'

    if (fromProducts) {
      // TODO(backend): PATCH /functions/v1/products/:id — не реализован
      console.warn('[sa/Marketplace] handleUpdate(products): backend endpoint not implemented')
      alert('Редактирование товаров вендора временно недоступно (backend endpoint не реализован)')
      return
    }

    // Обновление товара из marketplace_items
    if (!formData.title.trim() || !formData.vendor_id) {
      alert(t('sa.marketplace.errors.fillRequired') || 'Заполните все обязательные поля')
      return
    }

    if (formData.price <= 0) {
      alert(t('sa.marketplace.errors.invalidPrice'))
      return
    }

    setSaving(true)
    try {
      let imageUrl: string | undefined = formData.image_url || selectedItem.image_url || undefined

      if (imageFile) {
        if (selectedItem.image_url) {
          try {
            await deleteMarketplaceImage(selectedItem.image_url)
          } catch (err) {
            console.warn('Error deleting old image:', err)
          }
        }
        imageUrl = await uploadMarketplaceImage(imageFile, selectedItem.id)
      }

      await updateMarketplaceItem(selectedItem.id, {
        ...formData,
        image_url: imageUrl,
      })

      setIsEditModalOpen(false)
      setSelectedItem(null)
      await loadItems()
    } catch (err: any) {
      console.error('Error updating item:', err)
      alert(t('sa.marketplace.errors.updateError') + ': ' + (err?.message || ''))
    } finally {
      setSaving(false)
    }
  }

  async function handleSendToModeration() {
    if (!selectedItem) return
    const fromProducts = (selectedItem as MarketplaceItemWithSource)._source === 'products'
    if (!fromProducts) return

    // TODO(backend): PATCH /functions/v1/products/:id/status — не реализован
    console.warn('[sa/Marketplace] handleSendToModeration: backend endpoint not implemented')
    alert('Отправка на модерацию временно недоступна (backend endpoint не реализован)')
  }

  async function handleDelete(id: string) {
    if (!confirm(t('sa.marketplace.confirmDelete'))) return

    const item = items.find((i) => i.id === id) as MarketplaceItemWithSource | undefined
    const fromProducts = item?._source === 'products'

    setDeleting(id)
    try {
      if (fromProducts) {
        // TODO(backend): DELETE /functions/v1/products/:id — удаление продуктов не реализовано
        console.warn('[sa/Marketplace] products.delete: backend endpoint not implemented')
        alert('Удаление продуктов временно недоступно (backend endpoint не реализован)')
        setDeleting(null)
        return
      } else {
        if (item?.image_url) {
          try {
            await deleteMarketplaceImage(item.image_url)
          } catch (err) {
            console.warn('Error deleting image:', err)
          }
        }
        await deleteMarketplaceItem(id)
      }
      await loadItems()
    } catch (err: any) {
      console.error('Error deleting item:', err)
      alert(t('sa.marketplace.errors.deleteError') + ': ' + (err?.message || ''))
    } finally {
      setDeleting(null)
    }
  }

  // Фильтрация товаров
  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory =
      selectedCategory === 'all' ||
      (selectedCategory === 'Другое' ? !item.category || item.category === 'Другое' : item.category === selectedCategory)
    const matchesStatus = filterStatus === 'all' || item.status === filterStatus
    const matchesVendor = selectedVendorId === 'all' || item.vendor_id === selectedVendorId
    return matchesSearch && matchesCategory && matchesStatus && matchesVendor
  })

  // Счётчик товаров по продавцу для отображения в пиллах

  // Для не super admin показываем только активные товары
  const visibleItems = isSuperAdmin
    ? filteredItems
    : filteredItems.filter((item) => item.status === 'active')

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  const kpis = useMemo(() => ({
    total: items.length,
    approved: items.filter((i) => i.status === 'active').length,
    pending: items.filter((i) => i.status === 'draft').length,
  }), [items])

  const saColumns: ColumnDef[] = [
    {
      key: 'image',
      header: '',
      width: 'w-[56px]',
      render: (item: MarketplaceItemWithSource) =>
        item.image_url ? (
          <img
            src={item.image_url}
            alt={item.title}
            className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
          />
        ) : (
          <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
            <Camera className="w-5 h-5 text-gray-400 dark:text-gray-500" />
          </div>
        ),
    },
    {
      key: 'title',
      header: 'Название',
      width: 'w-[18%]',
      render: (item: MarketplaceItemWithSource) => (
        <div>
          <p className="font-semibold text-gray-900 dark:text-white truncate" title={item.title}>
            {item.title}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {item._source === 'products' ? 'Товар вендора' : 'Создан вручную'}
          </p>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Продавец',
      width: 'w-[14%]',
      render: (item: MarketplaceItemWithSource) => (
        <span className="text-sm text-gray-700 dark:text-gray-300 truncate block" title={item.company_name}>
          {item.company_name}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Категория',
      width: 'w-[14%]',
      render: (item: MarketplaceItemWithSource) => (
        <span
          className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 truncate max-w-full"
          title={item.category || undefined}
        >
          {item.category || '—'}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Цена',
      width: 'w-[10%]',
      align: 'right',
      render: (item: MarketplaceItemWithSource) => (
        <span className="text-sm font-medium text-gray-900 dark:text-white tabular-nums">
          {item.price.toLocaleString('ru-RU')} ₸
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Статус',
      width: 'w-[12%]',
      render: (item: MarketplaceItemWithSource) => (
        <ItemStatusBadge status={item.status as 'active' | 'draft' | 'inactive'} size="sm" />
      ),
    },
    {
      key: 'created',
      header: 'Создано',
      width: 'w-[10%]',
      render: (item: MarketplaceItemWithSource) => (
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(item.created_at).toLocaleDateString('ru-RU')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Действия',
      width: 'w-[22%]',
      align: 'right',
      render: (item: MarketplaceItemWithSource) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openDetailModal(item)}
            title="Просмотр"
          >
            <Eye className="w-4 h-4" />
          </Button>
          {isSuperAdmin && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => openEditModal(item)}
                title="Редактировать"
              >
                <Pencil className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDelete(item.id)}
                disabled={deleting === item.id}
                title="Удалить"
                className="border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                {deleting === item.id ? (
                  <span className="text-xs">…</span>
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <StatsHeader
        title="Все товары"
        subtitle="Управление всеми товарами маркетплейса"
        kpis={kpis}
        actions={
          <div className="flex items-center gap-2">
            {/* Переключатель Grid / List */}
            <div className="flex rounded-lg overflow-hidden border border-gray-700">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Сетка"
                className={[
                  'px-3 py-2 text-sm transition-colors',
                  viewMode === 'grid'
                    ? 'bg-blue-600 text-white'
                    : 'bg-transparent text-gray-400 hover:text-gray-200',
                ].join(' ')}
              >
                ⊞
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="Список"
                className={[
                  'px-3 py-2 text-sm transition-colors',
                  viewMode === 'list'
                    ? 'bg-blue-600 text-white'
                    : 'bg-transparent text-gray-400 hover:text-gray-200',
                ].join(' ')}
              >
                ☰
              </button>
            </div>

            {isSuperAdmin && (
              <Button variant="primary" onClick={openCreateModal}>
                {t('sa.marketplace.create')}
              </Button>
            )}
          </div>
        }
      />

      {/* Category pills */}
      <div className="flex gap-2 flex-wrap mb-4">
        {['Все', ...categories].map((cat) => {
          const isAll = cat === 'Все'
          const isActive = selectedCategory === (isAll ? 'all' : cat)
          const color = !isAll ? CATEGORY_COLORS[cat] ?? CATEGORY_COLORS['Другое'] : undefined
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(isAll ? 'all' : cat)}
              className={[
                'px-3 py-1 rounded-full text-xs font-semibold border transition-all',
                isActive && !isAll
                  ? 'opacity-100'
                  : isActive
                  ? 'border-gray-400 text-gray-300 bg-gray-700'
                  : 'border-gray-700 text-gray-500 hover:border-gray-500 hover:text-gray-300',
              ].join(' ')}
              style={
                isActive && !isAll && color
                  ? { borderColor: color, color, background: color + '22' }
                  : {}
              }
            >
              {cat}
            </button>
          )
        })}
      </div>

      <MarketplaceFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterCategory={selectedCategory}
        onFilterCategoryChange={setSelectedCategory}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
        statusOptions={SA_STATUS_OPTIONS}
        categories={categories}
        filterVendor={selectedVendorId}
        onFilterVendorChange={setSelectedVendorId}
        vendors={vendors}
      />

      {/* Ошибка */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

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
      ) : visibleItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <span className="text-5xl mb-4">🔍</span>
          <p className="font-semibold text-gray-400">Ничего не найдено</p>
          <p className="text-sm mt-2">Попробуйте изменить фильтры</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleItems.map((item) => {
            const STATUS_COLORS: Record<string, string> = {
              active: '#10b981',
              draft: '#f59e0b',
              inactive: '#6b7280',
            }
            const STATUS_LABELS: Record<string, string> = {
              active: 'Одобрено',
              draft: 'На модерации',
              inactive: 'Неактивен',
            }
            const statusColor = STATUS_COLORS[item.status] ?? '#6b7280'
            const categoryColor = item.category
              ? CATEGORY_COLORS[item.category] ?? CATEGORY_COLORS['Другое']
              : undefined
            const initials = item.title
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('')

            return (
              <div
                key={item.id}
                className="group flex flex-col rounded-xl border border-gray-800 bg-gray-900 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-600 hover:shadow-xl hover:shadow-black/30"
              >
                {/* Верхний блок */}
                <div
                  className="relative h-40 shrink-0 overflow-hidden bg-gradient-to-br from-gray-800 to-gray-700 cursor-pointer"
                  onClick={() => openDetailModal(item)}
                >
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-700">
                      <span className="text-3xl font-extrabold text-gray-500 select-none tracking-widest">
                        {initials}
                      </span>
                    </div>
                  )}

                  {/* Badge категория — top-left */}
                  {item.category && categoryColor && (
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-semibold text-white"
                      style={{ backgroundColor: categoryColor + 'cc' }}
                    >
                      {item.category}
                    </span>
                  )}

                  {/* Badge статус — top-right */}
                  <span
                    className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: statusColor + 'dd' }}
                  >
                    {STATUS_LABELS[item.status] ?? item.status}
                  </span>
                </div>

                {/* Тело */}
                <div
                  className="flex flex-col flex-1 p-4 gap-1 cursor-pointer"
                  onClick={() => openDetailModal(item)}
                >
                  <h3 className="font-bold text-white leading-snug line-clamp-2" title={item.title}>
                    {item.title}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">
                    {item.company_name}
                    {item._source === 'products' && (
                      <span className="ml-1 text-gray-600">· Вендор</span>
                    )}
                  </p>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-2 border-t border-gray-800 mt-auto">
                  <span className="text-base font-extrabold text-blue-400 tabular-nums">
                    {item.price.toLocaleString('ru-RU')} ₸
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openDetailModal(item)}
                      title="Просмотр"
                      className="flex items-center justify-center w-8 h-8 rounded-lg border border-gray-700 text-gray-400 hover:border-gray-500 hover:text-white transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {isSuperAdmin && (
                      <>
                        <button
                          onClick={() => openEditModal(item)}
                          title="Редактировать"
                          className="flex items-center justify-center w-8 h-8 rounded-lg border border-gray-700 text-gray-400 hover:border-blue-500 hover:text-blue-400 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          disabled={deleting === item.id}
                          title="Удалить"
                          className="flex items-center justify-center w-8 h-8 rounded-lg border border-gray-700 text-gray-400 hover:border-red-500 hover:text-red-400 transition-colors disabled:opacity-50"
                        >
                          {deleting === item.id ? (
                            <span className="text-xs">…</span>
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <ProductTable
          rows={visibleItems}
          columns={saColumns}
          loading={false}
          emptyTitle={t('sa.marketplace.noItems')}
          emptyDescription="Попробуйте изменить фильтры или поисковый запрос"
        />
      )}

      {/* Модальное окно создания */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={t('sa.marketplace.create')}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.title')} *
            </label>
            <Input
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              placeholder={t('sa.marketplace.form.titlePlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.description')}
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              rows={3}
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder={t('sa.marketplace.form.descriptionPlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.companyName')} *
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.vendor_id || ''}
              onChange={(e) => {
                const selectedVendorId = e.target.value
                const selectedVendor = vendors.find(v => v.id === selectedVendorId)
                setFormData({
                  ...formData,
                  vendor_id: selectedVendorId || null,
                  company_name: selectedVendor?.name || '',
                })
              }}
              required
            >
              <option value="">Выберите продавца...</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name}
                </option>
              ))}
            </select>
            {vendors.length === 0 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Нет доступных продавцов. Создайте продавца на странице "Продавцы"
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.companyDescription')}
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              rows={2}
              value={formData.company_description}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  company_description: e.target.value,
                })
              }
              placeholder={t('sa.marketplace.form.companyDescriptionPlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('sa.marketplace.form.price')} *
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: parseFloat(e.target.value) || 0,
                  })
                }
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('sa.marketplace.form.currency')}
              </label>
              <select
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                value={formData.currency}
                onChange={(e) =>
                  setFormData({ ...formData, currency: e.target.value })
                }
              >
                <option value="KZT">KZT</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="RUB">RUB</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.category')}
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.category}
              onChange={(e) =>
                setFormData({ ...formData, category: e.target.value })
              }
            >
              <option value="">{t('sa.marketplace.form.noCategory')}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.image')}
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
            {imagePreview && (
              <img
                src={imagePreview}
                alt="Preview"
                className="mt-2 w-full h-48 object-cover rounded-lg"
              />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.status')}
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.status}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  status: e.target.value as 'active' | 'inactive' | 'draft',
                })
              }
            >
              <option value="active">{t('sa.marketplace.status.active')}</option>
              <option value="draft">{t('sa.marketplace.status.draft')}</option>
              <option value="inactive">{t('sa.marketplace.status.inactive')}</option>
            </select>
          </div>
          <div className="flex items-center gap-3 p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
            <input
              type="checkbox"
              id="is_published_create"
              checked={formData.is_published || false}
              onChange={(e) =>
                setFormData({ ...formData, is_published: e.target.checked })
              }
              className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary"
            />
            <label
              htmlFor="is_published_create"
              className="text-sm font-medium text-gray-900 dark:text-white cursor-pointer"
            >
              📢 Опубликован
            </label>
            <p className="text-xs text-gray-500 dark:text-gray-400 ml-auto">
              Опубликованные товары отображаются на странице "Опубликованные" и видны org-admin пользователям
            </p>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsCreateModalOpen(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={handleCreate} disabled={saving}>
            {saving ? t('sa.marketplace.saving') : t('sa.marketplace.create')}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно редактирования */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={t('sa.marketplace.edit')}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.title')} *
            </label>
            <Input
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              placeholder={t('sa.marketplace.form.titlePlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.description')}
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              rows={3}
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder={t('sa.marketplace.form.descriptionPlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.companyName')} *
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.vendor_id || ''}
              onChange={(e) => {
                const selectedVendorId = e.target.value
                const selectedVendor = vendors.find(v => v.id === selectedVendorId)
                setFormData({
                  ...formData,
                  vendor_id: selectedVendorId || null,
                  company_name: selectedVendor?.name || '',
                })
              }}
              required
            >
              <option value="">Выберите продавца...</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name}
                </option>
              ))}
            </select>
            {vendors.length === 0 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Нет доступных продавцов. Создайте продавца на странице "Продавцы"
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.companyDescription')}
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              rows={2}
              value={formData.company_description}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  company_description: e.target.value,
                })
              }
              placeholder={t('sa.marketplace.form.companyDescriptionPlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('sa.marketplace.form.price')} *
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: parseFloat(e.target.value) || 0,
                  })
                }
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('sa.marketplace.form.currency')}
              </label>
              <select
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                value={formData.currency}
                onChange={(e) =>
                  setFormData({ ...formData, currency: e.target.value })
                }
              >
                <option value="KZT">KZT</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="RUB">RUB</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.category')}
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.category}
              onChange={(e) =>
                setFormData({ ...formData, category: e.target.value })
              }
            >
              <option value="">{t('sa.marketplace.form.noCategory')}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.image')}
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
            {imagePreview && (
              <img
                src={imagePreview}
                alt="Preview"
                className="mt-2 w-full h-48 object-cover rounded-lg"
              />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('sa.marketplace.form.status')}
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.status}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  status: e.target.value as 'active' | 'inactive' | 'draft',
                })
              }
            >
              <option value="active">{t('sa.marketplace.status.active')}</option>
              <option value="draft">{t('sa.marketplace.status.draft')}</option>
              <option value="inactive">{t('sa.marketplace.status.inactive')}</option>
            </select>
          </div>
          <div className="flex items-center gap-3 p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
            <input
              type="checkbox"
              id="is_published_edit"
              checked={formData.is_published || false}
              onChange={(e) =>
                setFormData({ ...formData, is_published: e.target.checked })
              }
              className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary"
            />
            <label
              htmlFor="is_published_edit"
              className="text-sm font-medium text-gray-900 dark:text-white cursor-pointer"
            >
              📢 Опубликован
            </label>
            <p className="text-xs text-gray-500 dark:text-gray-400 ml-auto">
              Опубликованные товары отображаются на странице "Опубликованные" и видны org-admin пользователям
            </p>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsEditModalOpen(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          {(selectedItem as MarketplaceItemWithSource)?._source === 'products' && (
            <Button
              variant="outline"
              onClick={handleSendToModeration}
              disabled={saving}
              className="text-yellow-600 border-yellow-400 hover:bg-yellow-50 dark:text-yellow-400 dark:border-yellow-500 dark:hover:bg-yellow-900/20"
            >
              🔄 На модерацию
            </Button>
          )}
          <Button variant="primary" onClick={handleUpdate} disabled={saving}>
            {saving ? t('sa.marketplace.saving') : t('common.save')}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно просмотра */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={selectedItem?.title || ''}
        size="lg"
      >
        {selectedItem && (
          <div className="space-y-4">
            {/* Галерея фото */}
            {(() => {
              const imgs: string[] = Array.isArray((selectedItem as any).image_urls) && (selectedItem as any).image_urls.length > 0
                ? (selectedItem as any).image_urls
                : selectedItem.image_url
                ? [selectedItem.image_url]
                : []
              const idx = Math.min(galleryIndex, Math.max(imgs.length - 1, 0))
              return imgs.length > 0 ? (
                <div className="space-y-2">
                  <div className="relative overflow-hidden rounded-lg">
                    <img
                      src={imgs[idx]}
                      alt={selectedItem.title}
                      onClick={() => setLightboxUrl(imgs[idx])}
                      className="w-full h-60 object-cover cursor-zoom-in hover:opacity-90 transition-opacity"
                      title="Нажмите для просмотра"
                    />
                    {imgs.length > 1 && (
                      <>
                        <button onClick={() => setGalleryIndex((idx - 1 + imgs.length) % imgs.length)} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors">‹</button>
                        <button onClick={() => setGalleryIndex((idx + 1) % imgs.length)} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors">›</button>
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                          {imgs.map((_, i) => (
                            <button key={i} onClick={() => setGalleryIndex(i)} className={`w-1.5 h-1.5 rounded-full transition-colors ${i === idx ? 'bg-white' : 'bg-white/50'}`} />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                  {imgs.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {imgs.map((url, i) => (
                        <button key={i} onClick={() => setGalleryIndex(i)} className={`shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors ${i === idx ? 'border-primary' : 'border-transparent hover:border-gray-300'}`}>
                          <img src={url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full h-40 rounded-lg bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 flex items-center justify-center">
                  <span className="text-4xl font-bold text-gray-400 dark:text-gray-500 select-none">
                    {selectedItem.title.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')}
                  </span>
                </div>
              )
            })()}

            {/* Название и описание */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">{selectedItem.title}</h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                {selectedItem.description || t('sa.marketplace.noDescription')}
              </p>
            </div>

            {/* Информация о компании */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h4 className="font-semibold text-gray-900 dark:text-white mb-3">{t('sa.marketplace.companyInfo')}</h4>

              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <span className="text-lg font-bold text-blue-400">{selectedItem.company_name.charAt(0).toUpperCase()}</span>
                </div>
                <div>
                  <p className="text-base font-bold text-gray-900 dark:text-white leading-tight">{selectedItem.company_name}</p>
                  {selectedItem.company_industry && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                      {selectedItem.company_industry}
                    </span>
                  )}
                </div>
              </div>

              {selectedItem.company_description && (
                <div className="mb-4 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700/50">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">О компании</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{selectedItem.company_description}</p>
                </div>
              )}

              {(selectedItem.company_address || selectedItem.company_phone || selectedItem.company_website || selectedItem.company_contact_person) && (
                <div className="space-y-2 mb-3">
                  {selectedItem.company_address && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0 mt-0.5"><span className="text-sm">📍</span></div>
                      <div><p className="text-xs text-gray-400 font-medium">Адрес офиса</p><p className="text-sm text-gray-800 dark:text-gray-200">{selectedItem.company_address}</p></div>
                    </div>
                  )}
                  {selectedItem.company_phone && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0 mt-0.5"><span className="text-sm">📞</span></div>
                      <div><p className="text-xs text-gray-400 font-medium">Общий телефон</p><a href={`tel:${selectedItem.company_phone}`} className="text-sm text-gray-800 dark:text-gray-200 hover:text-primary transition-colors">{selectedItem.company_phone}</a></div>
                    </div>
                  )}
                  {selectedItem.company_contact_person && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-purple-500/10 flex items-center justify-center shrink-0 mt-0.5"><span className="text-sm">👤</span></div>
                      <div><p className="text-xs text-gray-400 font-medium">Контактное лицо</p><p className="text-sm text-gray-800 dark:text-gray-200">{selectedItem.company_contact_person}</p></div>
                    </div>
                  )}
                  {selectedItem.company_website && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-cyan-500/10 flex items-center justify-center shrink-0 mt-0.5"><span className="text-sm">🌐</span></div>
                      <div><p className="text-xs text-gray-400 font-medium">Сайт</p><a href={selectedItem.company_website} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">{selectedItem.company_website.replace(/^https?:\/\//, '')}</a></div>
                    </div>
                  )}
                </div>
              )}

              {(() => {
                const depts = [
                  { label: 'Ответственное лицо', hint: 'По общим вопросам', phone: selectedItem.company_responsible_phone, email: selectedItem.company_responsible_email },
                  { label: 'Бухгалтерия', hint: 'По вопросам оплаты и счетов', phone: selectedItem.company_accountant_phone, email: selectedItem.company_accountant_email },
                  { label: 'Технический специалист', hint: 'По техническим вопросам', phone: selectedItem.company_tech_phone, email: selectedItem.company_tech_email },
                  { label: 'Менеджер', hint: 'По вопросам заказа', phone: selectedItem.company_manager_phone, email: selectedItem.company_manager_email },
                  { label: 'Канцелярия', hint: 'По документам', phone: selectedItem.company_office_phone, email: selectedItem.company_office_email },
                ].filter(d => d.phone || d.email)
                if (depts.length === 0) return null
                return (
                  <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700/60">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Куда обращаться</p>
                    <div className="space-y-2">
                      {depts.map(d => (
                        <div key={d.label} className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-gray-50 dark:bg-gray-800/50 px-4 py-3">
                          <div className="flex items-baseline justify-between gap-2 mb-1.5">
                            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{d.label}</p>
                            <p className="text-xs text-gray-400 shrink-0">{d.hint}</p>
                          </div>
                          <div className="space-y-1">
                            {d.phone && <a href={`tel:${d.phone}`} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 hover:text-primary transition-colors"><span className="text-xs text-gray-400">📞</span>{d.phone}</a>}
                            {d.email && <a href={`mailto:${d.email}`} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 hover:text-primary transition-colors"><span className="text-xs text-gray-400">📧</span>{d.email}</a>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Цена и категория */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <p className="text-3xl font-bold text-primary">{selectedItem.price.toLocaleString()} {selectedItem.currency}</p>
              {selectedItem.category && <Badge variant="neutral" className="mt-2">{selectedItem.category}</Badge>}
            </div>
          </div>
        )}

        {selectedItem && <ProductReviewSection productId={selectedItem.id} />}

        <ModalFooter>
          <Button variant="ghost" onClick={() => setIsDetailModalOpen(false)}>
            {t('common.close')}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Лайтбокс */}
      {lightboxUrl && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-sm" onClick={() => setLightboxUrl(null)}>
          <img src={lightboxUrl} alt="" className="max-w-[90vw] max-h-[90vh] rounded-xl shadow-2xl object-contain" onClick={(e) => e.stopPropagation()} />
          <button onClick={() => setLightboxUrl(null)} className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xl transition-colors">×</button>
        </div>,
        document.body
      )}
    </div>
  )
}
