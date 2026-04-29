import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import {
  type MarketplaceItem,
} from '@/shared/api/marketplace'
import { createMarketplaceOrder } from '@/shared/api/marketplaceOrders'
import { getMarketplaceCategories, getProducts, getOrganizations } from '@/shared/api/backendReads'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'
import { Eye, ShoppingCart } from 'lucide-react'
import { StatsHeader } from '@/components/marketplace/StatsHeader'
import { MarketplaceFilters } from '@/components/marketplace/MarketplaceFilters'
import { ProductTable, type ColumnDef } from '@/components/marketplace/ProductTable'
import { ProductReviewSection } from '@/components/reviews/ProductReviewSection'
import { ProductCard, CATEGORY_COLORS } from '@/components/marketplace/ProductCard'

interface CartItem extends MarketplaceItem {
  quantity: number
}

export default function OrgAdminMarketplace() {
  const { t } = useTranslation()

  const [items, setItems] = useState<MarketplaceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [filterType, setFilterType] = useState<'all' | 'product' | 'service'>('all')
  const [cart, setCart] = useState<CartItem[]>([])
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [isPurchasing, setIsPurchasing] = useState(false)

  // Модальные окна
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [galleryIndex, setGalleryIndex] = useState(0)

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  // Категории (загружаются из marketplace_categories + Другое)
  const [categories, setCategories] = useState<string[]>([])

  useEffect(() => {
    loadCategories()
    loadItems()
    loadCartFromStorage()
    // TODO(backend): подписка realtime на изменения товаров (WebSocket/SSE через backend)
  }, [])

  // Сохраняем корзину в localStorage
  useEffect(() => {
    if (cart.length > 0) {
      localStorage.setItem('marketplace_cart', JSON.stringify(cart))
    } else {
      localStorage.removeItem('marketplace_cart')
    }
  }, [cart])

  async function loadCategories() {
    try {
      const data = await getMarketplaceCategories({})
      const filtered = (data ?? [])
        .filter((c: any) => c.status === 'active' || c.status === 'recommended')
        .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
      const names = filtered.map((c: any) => c.name)
      if (!names.includes('Другое')) names.push('Другое')
      setCategories(names)
    } catch (err) {
      console.error('Error loading categories:', err)
      setCategories([
        'Пожарная безопасность',
        'Охрана труда',
        'СЭЗ',
        'Антитеррор',
        'Оснащение для инвалидов ',
        'Другое',
      ])
    }
  }

  function loadCartFromStorage() {
    try {
      const savedCart = localStorage.getItem('marketplace_cart')
      if (savedCart) {
        setCart(JSON.parse(savedCart))
      }
    } catch (err) {
      console.error('Error loading cart from storage:', err)
    }
  }

  async function loadItems() {
    setLoading(true)
    setError(null)
    try {
      // Используем backend reads: products + organizations (для контактных данных продавца)
      const [productsRaw, orgsRaw] = await Promise.all([
        getProducts({ status: 'approved' }),
        getOrganizations({}),
      ])
      const orgMap = new Map<string, any>(
        (orgsRaw ?? []).map((o: any) => [o.id, o])
      )
      const filtered = (productsRaw ?? [])
        .filter((p: any) => p.is_active === true && p.status === 'approved')
        .sort(
          (a: any, b: any) =>
            new Date(b.created_at ?? 0).getTime() -
            new Date(a.created_at ?? 0).getTime()
        )
        .map((p: any) => ({
          ...p,
          organizations: p.vendor_org_id ? orgMap.get(p.vendor_org_id) ?? null : null,
        }))

      const transformedData = filtered.map((item: any) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        company_name: item.organizations?.name || 'Неизвестный продавец',
        company_description: item.organizations?.description ?? null,
        company_phone: item.organizations?.phone ?? null,
        company_address: item.organizations?.address ?? null,
        company_website: item.organizations?.website ?? null,
        company_industry: item.organizations?.industry ?? null,
        company_contact_person: item.organizations?.contact_person ?? null,
        company_responsible_phone: item.organizations?.responsible_person_phone ?? null,
        company_responsible_email: item.organizations?.responsible_person_email ?? null,
        company_accountant_phone: item.organizations?.accountant_phone ?? null,
        company_accountant_email: item.organizations?.accountant_email ?? null,
        company_tech_phone: item.organizations?.tech_specialist_phone ?? null,
        company_tech_email: item.organizations?.tech_specialist_email ?? null,
        company_manager_phone: item.organizations?.manager_phone ?? null,
        company_manager_email: item.organizations?.manager_email ?? null,
        company_office_phone: item.organizations?.office_phone ?? null,
        company_office_email: item.organizations?.office_email ?? null,
        price: item.price,
        currency: 'KZT',
        image_url: item.image_url ?? null,
        image_urls: (item.image_urls && item.image_urls.length > 0) ? item.image_urls : (item.image_url ? [item.image_url] : []),
        category: item.category || null,
        status: 'active' as const,
        is_published: true,
        vendor_id: item.vendor_org_id,
        created_by: '',
        created_at: item.created_at,
        updated_at: item.created_at,
        type: item.type as 'product' | 'service' | undefined,
      }))

      setItems(transformedData)
    } catch (err: any) {
      console.error('Error loading marketplace items:', err)
      setError(err?.message || t('sa.marketplace.errors.loadError'))
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  function openDetailModal(item: MarketplaceItem) {
    setSelectedItem(item)
    setGalleryIndex(0)
    setIsDetailModalOpen(true)
  }

  function addToCart(item: MarketplaceItem) {
    const existingItem = cart.find(cartItem => cartItem.id === item.id)
    
    if (existingItem) {
      setCart(cart.map(cartItem =>
        cartItem.id === item.id
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      ))
    } else {
      setCart([...cart, { ...item, quantity: 1 }])
    }
    
    setIsCartOpen(true)
  }

  function removeFromCart(itemId: string) {
    setCart(cart.filter(item => item.id !== itemId))
  }

  function updateCartQuantity(itemId: string, quantity: number) {
    if (quantity <= 0) {
      removeFromCart(itemId)
      return
    }
    setCart(cart.map(item =>
      item.id === itemId ? { ...item, quantity } : item
    ))
  }

  function getCartTotal() {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0)
  }

  async function handlePurchase() {
    if (cart.length === 0) return

    setIsPurchasing(true)
    try {
      await Promise.all(
        cart.map(item =>
          createMarketplaceOrder({
            product_id: item.id,
            vendor_org_id: item.vendor_id ?? '',
            quantity: item.quantity,
            total_price: item.price * item.quantity,
            message: `Заказ товара "${item.title}" в количестве ${item.quantity} шт.`,
          })
        )
      )

      const cartCount = cart.length
      setCart([])
      setIsCartOpen(false)
      notify.success(`Заказ успешно оформлен! Товаров: ${cartCount}. Перейдите в раздел "Мои товары" для отслеживания статуса.`)
    } catch (err: any) {
      handleApiError(err, 'Ошибка при оформлении заказа')
    } finally {
      setIsPurchasing(false)
    }
  }

  // Фильтрация товаров
  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory =
      selectedCategory === 'all'
        ? true
        : selectedCategory === 'Другое'
          ? (item.category === 'Другое' || item.category == null)
          : item.category === selectedCategory
    const rawType = (item as MarketplaceItem & { type?: string }).type
    const matchesType =
      filterType === 'all' || rawType === filterType
    return matchesSearch && matchesCategory && matchesType
  })

  const typeCounts = useMemo(() => ({
    all: items.length,
    product: items.filter((i) => (i as MarketplaceItem & { type?: string }).type === 'product').length,
    service: items.filter((i) => (i as MarketplaceItem & { type?: string }).type === 'service').length,
  }), [items])

  const kpis = useMemo(() => ({
    total: filteredItems.length,
    inCart: cart.reduce((sum, c) => sum + c.quantity, 0),
  }), [filteredItems.length, cart])

  const orgColumns: ColumnDef[] = [
    {
      key: 'title',
      header: 'Название',
      width: 'w-[22%]',
      render: (item: MarketplaceItem & { type?: string }) => (
        <div>
          <p className="font-semibold text-gray-900 dark:text-white truncate" title={item.title}>
            {item.title}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {item.type === 'service' ? 'Услуга' : 'Товар'} · {item.company_name}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Категория',
      width: 'w-[16%]',
      render: (item: MarketplaceItem) => (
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
      width: 'w-[12%]',
      align: 'right',
      render: (item: MarketplaceItem) => (
        <span className="text-sm font-medium text-gray-900 dark:text-white tabular-nums">
          {item.price.toLocaleString('ru-RU')} ₸
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Действия',
      width: 'w-[20%]',
      align: 'right',
      render: (item: MarketplaceItem) => {
        const inCart = cart.find((c) => c.id === item.id)
        return (
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => openDetailModal(item)}
              title="Просмотр"
            >
              <Eye className="w-4 h-4" />
            </Button>
            {inCart ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsCartOpen(true)}
                title={`В корзине (${inCart.quantity})`}
              >
                <ShoppingCart className="w-4 h-4 mr-1" />
                {inCart.quantity}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => addToCart(item)}
                title="В корзину"
              >
                <ShoppingCart className="w-4 h-4" />
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <StatsHeader
        title="Маркетплейс"
        subtitle="Просмотр доступных товаров и услуг"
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

            <Button
              variant="outline"
              onClick={() => setIsCartOpen(true)}
              className="relative"
            >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            Корзина
            {cart.length > 0 && (
              <span className="absolute -top-2 -right-2 bg-primary text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {cart.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            )}
          </Button>
          </div>
        }
      />

      {/* Табы Все / Товары / Услуги */}
      <div className="flex gap-1 mb-6 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl w-fit">
        {(
          [
            { value: 'all', label: 'Все', count: typeCounts.all },
            { value: 'product', label: 'Товары', count: typeCounts.product },
            { value: 'service', label: 'Услуги', count: typeCounts.service },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setFilterType(tab.value)}
            className={[
              'flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all',
              filterType === tab.value
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200',
            ].join(' ')}
          >
            {tab.label}
            <span
              className={[
                'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-semibold',
                filterType === tab.value
                  ? 'bg-primary/10 text-primary dark:bg-primary/20'
                  : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300',
              ].join(' ')}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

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
        categories={categories}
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
            <div
              key={i}
              className="rounded-xl border border-gray-800 bg-gray-900 overflow-hidden animate-pulse"
            >
              <div className="h-40 bg-gray-800" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-800 rounded w-3/4" />
                <div className="h-3 bg-gray-800 rounded w-1/2" />
                <div className="h-3 bg-gray-800 rounded w-full" />
                <div className="h-3 bg-gray-800 rounded w-5/6" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <span className="text-5xl mb-4">🔍</span>
          <p className="font-semibold text-gray-400">Ничего не найдено</p>
          <p className="text-sm mt-2">Попробуйте изменить фильтры</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => {
            const cartItem = cart.find((c) => c.id === item.id)
            return (
              <ProductCard
                key={item.id}
                item={item as MarketplaceItem & { type?: string }}
                inCart={!!cartItem}
                cartQty={cartItem?.quantity ?? 0}
                onAddToCart={addToCart}
                onView={openDetailModal}
              />
            )
          })}
        </div>
      ) : (
        <ProductTable
          rows={filteredItems}
          columns={orgColumns}
          loading={false}
          emptyTitle={t('sa.marketplace.noItems')}
          emptyDescription="Попробуйте изменить фильтры или поисковый запрос"
          onRowClick={openDetailModal}
        />
      )}

      {/* Модальное окно корзины */}
      <Modal
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        title="Корзина"
        size="lg"
      >
        {cart.length === 0 ? (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <p>Корзина пуста</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {cart.map((item) => (
                <div key={item.id} className="flex items-start gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-20 h-20 object-cover rounded-lg"
                    />
                  )}
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                      {item.title}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                      {item.company_name}
                    </p>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                          className="w-8 h-8 flex items-center justify-center border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-medium">{item.quantity}</span>
                        <button
                          onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                          className="w-8 h-8 flex items-center justify-center border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          +
                        </button>
                      </div>
                      <p className="text-lg font-bold text-primary">
                        {(item.price * item.quantity).toLocaleString()} {item.currency}
                      </p>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="ml-auto text-red-500 hover:text-red-700"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="text-lg font-semibold text-gray-900 dark:text-white">
                  Итого:
                </span>
                <span className="text-2xl font-bold text-primary">
                  {getCartTotal().toLocaleString()} {cart[0]?.currency || 'KZT'}
                </span>
              </div>
            </div>
          </div>
        )}
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsCartOpen(false)}
            disabled={isPurchasing}
          >
            {t('common.close')}
          </Button>
          {cart.length > 0 && (
            <Button
              variant="primary"
              onClick={handlePurchase}
              disabled={isPurchasing}
            >
              {isPurchasing ? 'Отправка...' : 'Купить'}
            </Button>
          )}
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
            {(() => {
              const imgs: string[] = (selectedItem as any).image_urls?.length
                ? (selectedItem as any).image_urls
                : selectedItem.image_url
                ? [selectedItem.image_url]
                : []
              const idx = Math.min(galleryIndex, imgs.length - 1)
              return imgs.length > 0 ? (
                <div className="space-y-2">
                  {/* Главное фото */}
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
                        <button
                          onClick={() => setGalleryIndex((idx - 1 + imgs.length) % imgs.length)}
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                        >
                          ‹
                        </button>
                        <button
                          onClick={() => setGalleryIndex((idx + 1) % imgs.length)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                        >
                          ›
                        </button>
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                          {imgs.map((_, i) => (
                            <button
                              key={i}
                              onClick={() => setGalleryIndex(i)}
                              className={`w-1.5 h-1.5 rounded-full transition-colors ${i === idx ? 'bg-white' : 'bg-white/50'}`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                  {/* Миниатюры (если > 1 фото) */}
                  {imgs.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {imgs.map((url, i) => (
                        <button
                          key={i}
                          onClick={() => setGalleryIndex(i)}
                          className={`shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors ${i === idx ? 'border-primary' : 'border-transparent hover:border-gray-300'}`}
                        >
                          <img src={url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full h-40 rounded-lg bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 flex items-center justify-center">
                  <span className="text-4xl font-bold text-gray-400 dark:text-gray-500 select-none">
                    {selectedItem.title
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? '')
                      .join('')}
                  </span>
                </div>
              )
            })()}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {selectedItem.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                {selectedItem.description || t('sa.marketplace.noDescription')}
              </p>
            </div>
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h4 className="font-semibold text-gray-900 dark:text-white mb-3">
                {t('sa.marketplace.companyInfo')}
              </h4>

              {/* Название + индустрия */}
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <span className="text-lg font-bold text-blue-400">
                    {selectedItem.company_name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                    {selectedItem.company_name}
                  </p>
                  {selectedItem.company_industry && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                      {selectedItem.company_industry}
                    </span>
                  )}
                </div>
              </div>

              {/* Описание компании */}
              {selectedItem.company_description && (
                <div className="mb-4 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700/50">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">О компании</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    {selectedItem.company_description}
                  </p>
                </div>
              )}

              {/* Основные реквизиты */}
              {(selectedItem.company_address || selectedItem.company_phone || selectedItem.company_website || selectedItem.company_contact_person) && (
                <div className="space-y-2 mb-3">
                  {selectedItem.company_address && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-sm">📍</span>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 font-medium">Адрес офиса</p>
                        <p className="text-sm text-gray-800 dark:text-gray-200">{selectedItem.company_address}</p>
                      </div>
                    </div>
                  )}
                  {selectedItem.company_phone && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-sm">📞</span>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 font-medium">Общий телефон</p>
                        <a href={`tel:${selectedItem.company_phone}`} className="text-sm text-gray-800 dark:text-gray-200 hover:text-primary transition-colors">
                          {selectedItem.company_phone}
                        </a>
                      </div>
                    </div>
                  )}
                  {selectedItem.company_contact_person && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-purple-500/10 flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-sm">👤</span>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 font-medium">Контактное лицо</p>
                        <p className="text-sm text-gray-800 dark:text-gray-200">{selectedItem.company_contact_person}</p>
                      </div>
                    </div>
                  )}
                  {selectedItem.company_website && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-cyan-500/10 flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-sm">🌐</span>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 font-medium">Сайт</p>
                        <a href={selectedItem.company_website} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                          {selectedItem.company_website.replace(/^https?:\/\//, '')}
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Контакты по отделам */}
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
                            {d.phone && (
                              <a href={`tel:${d.phone}`} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 hover:text-primary transition-colors">
                                <span className="text-xs text-gray-400">📞</span>
                                {d.phone}
                              </a>
                            )}
                            {d.email && (
                              <a href={`mailto:${d.email}`} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 hover:text-primary transition-colors">
                                <span className="text-xs text-gray-400">📧</span>
                                {d.email}
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <p className="text-3xl font-bold text-primary">
                {selectedItem.price.toLocaleString()} {selectedItem.currency}
              </p>
              {selectedItem.category && (
                <Badge variant="neutral" className="mt-2">
                  {selectedItem.category}
                </Badge>
              )}
            </div>
          </div>
        )}
        {selectedItem && (
          <ProductReviewSection productId={selectedItem.id} />
        )}
        <ModalFooter>
          <Button variant="ghost" onClick={() => setIsDetailModalOpen(false)}>
            {t('common.close')}
          </Button>
          {selectedItem && (
            <Button
              variant="primary"
              onClick={() => {
                addToCart(selectedItem)
                setIsDetailModalOpen(false)
              }}
            >
              В корзину
            </Button>
          )}
        </ModalFooter>
      </Modal>

      {/* Лайтбокс — рендерится через портал прямо в body, поверх всех модалок */}
      {lightboxUrl && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-sm"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 text-white/80 hover:text-white bg-black/40 hover:bg-black/60 rounded-full w-10 h-10 flex items-center justify-center text-xl transition-colors"
            aria-label="Закрыть"
          >
            ✕
          </button>
          <img
            src={lightboxUrl}
            alt="Просмотр изображения"
            onClick={(e) => e.stopPropagation()}
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-lg shadow-2xl"
          />
        </div>,
        document.body
      )}

    </div>
  )
}
