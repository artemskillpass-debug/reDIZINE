import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { authService } from '@/lib/authService'
import {
  getOrganizations,
  getMarketplaceCategories,
  getMarketplaceItemsList,
} from '@/shared/api/backendReads'
import { apiClient, normalizeList, type BackendListResponse } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'

type Category = {
  id: string
  name: string
  description: string | null
  icon: string | null
  status: 'active' | 'inactive' | 'recommended'
  position: number
  created_at: string
  updated_at: string
  item_count?: number
}

// Функция для получения иконки по названию категории
function getCategoryIcon(categoryName: string): string {
  const iconMap: { [key: string]: string } = {
    'Пожарная безопасность': '🔥',
    'Охрана труда': '🛡️',
    'СЭЗ': '🏥',
    'Антитеррор': '🚨',
    'Оснащение для инвалидов ': '♿',
    'Опубликованные': '📢',
    'Курсы': '📚',
    'Обучающие материалы': '📖',
    'Сертификация': '📜',
    'Консультации': '💬',
    'Другое': '📦',
  }
  return iconMap[categoryName] || '📁'
}

export default function MarketplaceCategories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set())
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)
  const [formData, setFormData] = useState({ 
    name: '', 
    description: '',
    status: 'active' as 'active' | 'inactive' | 'recommended',
    position: 0
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [isRecommendationModalOpen, setIsRecommendationModalOpen] = useState(false)
  const [recommendationFormData, setRecommendationFormData] = useState({
    category_id: '',
    message: '',
    priority: 0,
    status: 'active' as 'active' | 'inactive',
    item_ids: [] as string[],
    valid_from: '' as string | '',
    valid_to: '' as string | '',
    isTimeLimited: false,
    organization_ids: [] as string[],
    isForAllOrganizations: true
  })
  const [savingRecommendation, setSavingRecommendation] = useState(false)
  const [categoryItems, setCategoryItems] = useState<Array<{ id: string; title: string; price: number; currency: string }>>([])
  const [loadingItems, setLoadingItems] = useState(false)
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string }>>([])
  const [loadingOrganizations, setLoadingOrganizations] = useState(false)
  const [isViewRecommendationsModalOpen, setIsViewRecommendationsModalOpen] = useState(false)
  const [selectedCategoryForRecommendations, setSelectedCategoryForRecommendations] = useState<Category | null>(null)
  const [recommendations, setRecommendations] = useState<Array<{
    id: string
    category_id: string
    message: string
    priority: number
    status: string
    created_at: string
    valid_from: string | null
    valid_to: string | null
    created_by: string | null
    organizations?: Array<{ organization_id: string; organization: { name: string } }>
    items?: Array<{ item_id: string; item: { title: string } }>
  }>>([])
  const [loadingRecommendations, setLoadingRecommendations] = useState(false)
  const [deletingRecommendation, setDeletingRecommendation] = useState<string | null>(null)

  useEffect(() => {
    loadCategories()
    loadOrganizations()
  }, [])

  async function loadOrganizations() {
    setLoadingOrganizations(true)
    try {
      const items = await getOrganizations()
      const sorted = [...items].sort((a, b) =>
        (a.name ?? '').localeCompare(b.name ?? '', 'ru'),
      )
      setOrganizations(sorted.map((o) => ({ id: o.id, name: o.name ?? '' })))
    } catch (err: any) {
      console.error('Error loading organizations:', err)
    } finally {
      setLoadingOrganizations(false)
    }
  }

  async function loadRecommendations(categoryId: string) {
    setLoadingRecommendations(true)
    try {
      const raw = await apiClient.getWithParams<BackendListResponse<any>>(
        '/functions/v1/category-recommendations',
        { category_id: categoryId },
      )
      const norm = normalizeList<any>(raw)
      setRecommendations(
        norm.items.map((r) => ({
          id: r.id,
          category_id: r.category_id,
          message: r.message ?? '',
          priority: r.priority ?? 0,
          status: r.status ?? 'active',
          created_at: r.created_at ?? '',
          valid_from: r.valid_from ?? null,
          valid_to: r.valid_to ?? null,
          created_by: r.created_by ?? null,
          organizations: r.organizations ?? [],
          items: r.items ?? [],
        })),
      )
    } catch (err: any) {
      handleApiError(err, 'Ошибка загрузки рекомендаций')
      setRecommendations([])
    } finally {
      setLoadingRecommendations(false)
    }
  }

  async function handleDeleteRecommendation(recommendationId: string) {
    if (!confirm('Вы уверены, что хотите удалить эту рекомендацию?')) return

    setDeletingRecommendation(recommendationId)
    try {
      await apiClient.delete(`/functions/v1/category-recommendations/${recommendationId}`)
      notify.success('Рекомендация удалена')
      setRecommendations((prev) => prev.filter((r) => r.id !== recommendationId))
    } catch (err: any) {
      handleApiError(err, 'Ошибка удаления рекомендации')
    } finally {
      setDeletingRecommendation(null)
    }
  }

  function openViewRecommendationsModal(category: Category) {
    setSelectedCategoryForRecommendations(category)
    setIsViewRecommendationsModalOpen(true)
    loadRecommendations(category.id)
  }

  async function loadCategories() {
    setLoading(true)
    setError(null)
    try {
      const [categoriesData, items] = await Promise.all([
        getMarketplaceCategories(),
        getMarketplaceItemsList(),
      ])

      const sortedCats = [...(categoriesData ?? [])].sort(
        (a: any, b: any) => (a.position ?? 0) - (b.position ?? 0),
      )

      const categoryCounts: Record<string, number> = {}
      ;(items ?? []).forEach((item: any) => {
        if (item.category) {
          categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1
        }
      })

      const categoriesWithCounts = sortedCats.map((cat: any) => ({
        ...cat,
        item_count: categoryCounts[cat.name] || 0,
      })) as Category[]

      setCategories(categoriesWithCounts)
    } catch (err: any) {
      console.error('Error loading categories:', err)
      setError(err?.message || 'Ошибка загрузки категорий')
      setCategories([])
    } finally {
      setLoading(false)
    }
  }

  function openCreateModal() {
    setFormData({ 
      name: '', 
      description: '',
      status: 'active',
      position: 0
    })
    setIsCreateModalOpen(true)
  }

  function openEditModal(category: Category) {
    setSelectedCategory(category)
    setFormData({
      name: category.name,
      description: category.description || '',
      status: category.status,
      position: category.position,
    })
    setIsEditModalOpen(true)
  }

  async function handleCreate() {
    if (!formData.name.trim()) {
      notify.warn('Введите название категории')
      return
    }

    setSaving(true)
    try {
      await apiClient.post('/functions/v1/marketplace-categories', {
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        status: formData.status,
        position: formData.position,
        icon: getCategoryIcon(formData.name.trim()),
      })
      notify.success('Категория создана')
      setIsCreateModalOpen(false)
      await loadCategories()
    } catch (err: any) {
      handleApiError(err, 'Ошибка создания категории')
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate() {
    if (!selectedCategory) return

    if (!formData.name.trim()) {
      notify.warn('Введите название категории')
      return
    }

    setSaving(true)
    try {
      await apiClient.patch(`/functions/v1/marketplace-categories/${selectedCategory.id}`, {
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        status: formData.status,
        position: formData.position,
      })
      notify.success('Категория обновлена')
      setIsEditModalOpen(false)
      setSelectedCategory(null)
      await loadCategories()
    } catch (err: any) {
      handleApiError(err, 'Ошибка обновления категории')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(categoryId: string, categoryName: string) {
    if (!confirm(`Удалить категорию "${categoryName}"? Все товары с этой категорией будут без категории.`)) return

    setDeleting(categoryId)
    try {
      await apiClient.delete(`/functions/v1/marketplace-categories/${categoryId}`)
      notify.success(`Категория "${categoryName}" удалена`)
      setCategories((prev) => prev.filter((c) => c.id !== categoryId))
    } catch (err: any) {
      handleApiError(err, 'Ошибка удаления категории')
    } finally {
      setDeleting(null)
    }
  }

  function toggleCategorySelection(categoryId: string) {
    const newSelected = new Set(selectedCategories)
    if (newSelected.has(categoryId)) {
      newSelected.delete(categoryId)
    } else {
      newSelected.add(categoryId)
    }
    setSelectedCategories(newSelected)
  }

  function toggleSelectAll() {
    if (selectedCategories.size === filteredCategories.length) {
      setSelectedCategories(new Set())
    } else {
      setSelectedCategories(new Set(filteredCategories.map(cat => cat.id)))
    }
  }

  // Функция для автоматической генерации текста рекомендации на основе категории и товаров
  function generateRecommendationText(categoryName: string, selectedItemIds: string[]): string {
    const selectedItems = categoryItems.filter(item => selectedItemIds.includes(item.id))
    const itemsText = selectedItems.length > 0 
      ? selectedItems.map(item => item.title).join(', ')
      : ''

    const templates: { [key: string]: string } = {
      'Пожарная безопасность': 'Сейчас идут проверки по пожарной безопасности. Рекомендуем обратить внимание на товары этой категории для обеспечения соответствия требованиям пожарной безопасности.',
      'Охрана труда': 'В настоящее время актуальны проверки по охране труда. Сейчас самое время приобрести необходимые товары и материалы из этой категории для соблюдения требований охраны труда.',
      'СЭЗ': 'Проводятся проверки санитарно-эпидемиологического состояния. Рекомендуем приобрести товары из этой категории для поддержания санитарных норм и требований.',
      'Антитеррор': 'Актуальны мероприятия по антитеррористической защищённости. Сейчас важно обеспечить объект необходимыми средствами из этой категории.',
      'Оснащение для инвалидов ': 'Требуется обеспечение доступной среды для людей с ограниченными возможностями. Рекомендуем приобрести товары из этой категории для создания безбарьерной среды.',
      'Курсы': 'Доступны новые обучающие курсы по актуальным темам. Рекомендуем обратить внимание на курсы из этой категории для повышения квалификации сотрудников.',
      'Обучающие материалы': 'Появились новые обучающие материалы. Сейчас актуально использовать материалы из этой категории для обучения персонала.',
      'Сертификация': 'Требуется прохождение сертификации. Рекомендуем обратить внимание на услуги и товары из этой категории для получения необходимых сертификатов.',
      'Консультации': 'Доступны консультации по актуальным вопросам. Рекомендуем воспользоваться услугами из этой категории для получения профессиональных консультаций.',
    }

    let baseText = templates[categoryName] || 
      `Сейчас актуально обратить внимание на товары категории "${categoryName}". Рекомендуем рассмотреть возможность приобретения товаров из этой категории для обеспечения соответствия требованиям и повышения эффективности работы.`

    // Если выбраны конкретные товары, добавляем информацию о них
    if (itemsText) {
      baseText += ` Особенно актуальны сейчас следующие товары: ${itemsText}.`
    }

    return baseText
  }

  async function loadCategoryItems(categoryName: string) {
    if (!categoryName) {
      setCategoryItems([])
      return
    }

    setLoadingItems(true)
    try {
      const data = await getMarketplaceItemsList({ category: categoryName, status: 'active' })
      const sorted = [...(data ?? [])].sort((a: any, b: any) =>
        (a.title ?? '').localeCompare(b.title ?? '', 'ru'),
      )
      setCategoryItems(
        sorted.map((d: any) => ({
          id: d.id,
          title: d.title ?? '',
          price: Number(d.price ?? 0),
          currency: d.currency ?? 'RUB',
        })),
      )
    } catch (err) {
      console.error('Error loading category items:', err)
      setCategoryItems([])
    } finally {
      setLoadingItems(false)
    }
  }

  function handleCategoryChange(categoryId: string) {
    const selectedCategory = categories.find(cat => cat.id === categoryId)
    
    // Загружаем товары категории
    if (selectedCategory) {
      loadCategoryItems(selectedCategory.name)
    } else {
      setCategoryItems([])
    }
    
    // Автоматически генерируем текст, если категория выбрана и поле текста пустое
    if (selectedCategory && !recommendationFormData.message.trim()) {
      const generatedText = generateRecommendationText(selectedCategory.name, [])
      setRecommendationFormData({ 
        ...recommendationFormData, 
        category_id: categoryId, 
        message: generatedText,
        item_ids: []
      })
    } else {
      setRecommendationFormData({ ...recommendationFormData, category_id: categoryId, item_ids: [] })
    }
  }

  function handleGenerateText() {
    const selectedCategory = categories.find(cat => cat.id === recommendationFormData.category_id)
    if (selectedCategory) {
      const generatedText = generateRecommendationText(selectedCategory.name, recommendationFormData.item_ids)
      setRecommendationFormData({ ...recommendationFormData, message: generatedText })
    } else {
      notify.warn('Сначала выберите категорию')
    }
  }

  function handleItemToggle(itemId: string) {
    const currentIds = recommendationFormData.item_ids
    const newIds = currentIds.includes(itemId)
      ? currentIds.filter(id => id !== itemId)
      : [...currentIds, itemId]
    
    setRecommendationFormData({ ...recommendationFormData, item_ids: newIds })
    
    // Автоматически обновляем текст, если категория выбрана
    const selectedCategory = categories.find(cat => cat.id === recommendationFormData.category_id)
    if (selectedCategory) {
      const generatedText = generateRecommendationText(selectedCategory.name, newIds)
      setRecommendationFormData({ ...recommendationFormData, item_ids: newIds, message: generatedText })
    }
  }

  async function handleCreateRecommendation() {
    if (!recommendationFormData.category_id || !recommendationFormData.message.trim()) {
      notify.warn('Выберите категорию и введите текст рекомендации')
      return
    }

    setSavingRecommendation(true)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        notify.error('Пользователь не авторизован')
        return
      }

      await apiClient.post('/functions/v1/category-recommendations', {
        category_id: recommendationFormData.category_id,
        message: recommendationFormData.message.trim(),
        status: recommendationFormData.status,
        priority: recommendationFormData.priority,
        valid_from: recommendationFormData.isTimeLimited && recommendationFormData.valid_from
          ? recommendationFormData.valid_from
          : null,
        valid_to: recommendationFormData.isTimeLimited && recommendationFormData.valid_to
          ? recommendationFormData.valid_to
          : null,
      })
      notify.success('Рекомендация создана')
      setIsRecommendationModalOpen(false)
      setRecommendationFormData({
        category_id: '',
        message: '',
        priority: 0,
        status: 'active',
        item_ids: [],
        valid_from: '',
        valid_to: '',
        isTimeLimited: false,
        organization_ids: [],
        isForAllOrganizations: true,
      })
    } catch (err: any) {
      handleApiError(err, 'Ошибка создания рекомендации')
    } finally {
      setSavingRecommendation(false)
    }
  }

  const filteredCategories = categories.filter((cat) =>
    cat.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="h2 mb-2">Категории товаров</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Управление категориями товаров маркетплейса
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIsRecommendationModalOpen(true)}>
            💡 Добавить рекомендацию
          </Button>
          <Button onClick={openCreateModal}>
            + Добавить категорию
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-6 flex gap-4">
        <div className="flex-1">
          <Input
            type="text"
            placeholder="Поиск категорий..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Ошибка */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Categories Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-6 py-4 text-left">
                  <input
                    type="checkbox"
                    checked={selectedCategories.size === filteredCategories.length && filteredCategories.length > 0}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                  />
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Категория
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Статус
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Товаров
                </th>
                <th className="px-6 py-4 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    Загрузка...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-red-500"
                  >
                    {error}
                  </td>
                </tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    {searchQuery
                      ? 'Категории не найдены'
                      : 'Категорий пока нет'}
                  </td>
                </tr>
              ) : (
                filteredCategories.map((category) => (
                  <tr
                    key={category.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedCategories.has(category.id)}
                        onChange={() => toggleCategorySelection(category.id)}
                        className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{getCategoryIcon(category.name)}</span>
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            {category.name}
                          </p>
                          {category.description && (
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {category.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge
                        variant={
                          category.status === 'active' || category.status === 'recommended'
                            ? category.status === 'recommended'
                              ? 'success'
                              : 'success'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {category.status === 'active'
                          ? 'Активный'
                          : category.status === 'recommended'
                          ? 'Рекомендуемый'
                          : 'Неактивный'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="text-sm text-gray-900 dark:text-white">
                        {category.item_count || 0}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openViewRecommendationsModal(category)}
                          title="Просмотр рекомендаций"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                            />
                          </svg>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(category)}
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(category.id, category.name)}
                          disabled={deleting === category.id}
                        >
                          {deleting === category.id ? (
                            <span className="text-xs">Удаление...</span>
                          ) : (
                            <svg
                              className="w-4 h-4 text-red-600 dark:text-red-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Модальное окно создания */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false)
          setFormData({ name: '', description: '', status: 'active', position: 0 })
        }}
        title="Добавить категорию"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Название категории *
            </label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Введите название..."
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Описание
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Описание категории..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Статус
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' | 'recommended' })}
            >
              <option value="active">Активный</option>
              <option value="recommended">Рекомендуемый</option>
              <option value="inactive">Неактивный</option>
            </select>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsCreateModalOpen(false)
              setFormData({ name: '', description: '', status: 'active', position: 0 })
            }}
            disabled={saving}
          >
            Отмена
          </Button>
          <Button onClick={handleCreate} disabled={saving}>
            {saving ? 'Создание...' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно редактирования */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false)
          setSelectedCategory(null)
          setFormData({ name: '', description: '', status: 'active', position: 0 })
        }}
        title="Редактировать категорию"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Название категории *
            </label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Введите название..."
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Описание
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Описание категории..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Статус
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' | 'recommended' })}
            >
              <option value="active">Активный</option>
              <option value="recommended">Рекомендуемый</option>
              <option value="inactive">Неактивный</option>
            </select>
          </div>
          <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-700 dark:text-yellow-300">
              ⚠️ При изменении названия категории все товары с этой категорией будут обновлены
            </p>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsEditModalOpen(false)
              setSelectedCategory(null)
              setFormData({ name: '', description: '', status: 'active', position: 0 })
            }}
            disabled={saving}
          >
            Отмена
          </Button>
          <Button onClick={handleUpdate} disabled={saving}>
            {saving ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно создания рекомендации */}
      <Modal
        isOpen={isRecommendationModalOpen}
        onClose={() => {
          setIsRecommendationModalOpen(false)
      setRecommendationFormData({
        category_id: '',
        message: '',
        priority: 0,
        status: 'active',
        item_ids: [],
        valid_from: '',
        valid_to: '',
        isTimeLimited: false,
        organization_ids: [],
        isForAllOrganizations: true
      })
          setCategoryItems([])
        }}
        title="Добавить рекомендацию для категории"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Категория *
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={recommendationFormData.category_id}
              onChange={(e) => handleCategoryChange(e.target.value)}
              required
            >
              <option value="">Выберите категорию...</option>
              {categories
                .filter(cat => cat.status === 'active' || cat.status === 'recommended')
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
            </select>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              💡 Текст рекомендации будет автоматически сгенерирован при выборе категории
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Текст рекомендации *
              </label>
              {recommendationFormData.category_id && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleGenerateText}
                  className="text-xs"
                >
                  🔄 Сгенерировать текст
                </Button>
              )}
            </div>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              rows={4}
              value={recommendationFormData.message}
              onChange={(e) => setRecommendationFormData({ ...recommendationFormData, message: e.target.value })}
              placeholder="Выберите категорию, и текст будет автоматически сгенерирован. Или введите свой текст вручную."
              required
            />
            {recommendationFormData.message && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                ✓ Вы можете отредактировать сгенерированный текст по необходимости
              </p>
            )}
          </div>

          {/* Выбор товаров из категории */}
          {recommendationFormData.category_id && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Выберите актуальные товары 
              </label>
              {loadingItems ? (
                <div className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center">
                  Загрузка товаров...
                </div>
              ) : categoryItems.length === 0 ? (
                <div className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center border border-gray-200 dark:border-gray-700 rounded-lg">
                  В этой категории пока нет активных товаров
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2">
                  {categoryItems.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={recommendationFormData.item_ids.includes(item.id)}
                        onChange={() => handleItemToggle(item.id)}
                        className="mt-1 h-4 w-4 text-primary border-gray-300 rounded focus:ring-primary"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {item.price} {item.currency}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                💡 Выбранные товары будут автоматически добавлены в текст рекомендации
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Приоритет
              </label>
              <Input
                type="number"
                value={recommendationFormData.priority}
                onChange={(e) => setRecommendationFormData({ ...recommendationFormData, priority: parseInt(e.target.value) || 0 })}
                placeholder="0"
                min="0"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Чем выше число, тем выше приоритет отображения
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Статус
              </label>
              <select
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                value={recommendationFormData.status}
                onChange={(e) => setRecommendationFormData({ ...recommendationFormData, status: e.target.value as 'active' | 'inactive' })}
              >
                <option value="active">Активный</option>
                <option value="inactive">Неактивный</option>
              </select>
            </div>
          </div>

          {/* Период действия рекомендации */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <div className="flex items-center gap-3 mb-3">
              <input
                type="checkbox"
                id="isTimeLimited"
                checked={recommendationFormData.isTimeLimited}
                onChange={(e) => setRecommendationFormData({ ...recommendationFormData, isTimeLimited: e.target.checked })}
                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
              />
              <label htmlFor="isTimeLimited" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Ограничить период действия
              </label>
            </div>
            {recommendationFormData.isTimeLimited && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Дата начала
                  </label>
                  <input
                    type="datetime-local"
                    value={recommendationFormData.valid_from}
                    onChange={(e) => setRecommendationFormData({ ...recommendationFormData, valid_from: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Если не указано, рекомендация действует с момента создания
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Дата окончания
                  </label>
                  <input
                    type="datetime-local"
                    value={recommendationFormData.valid_to}
                    onChange={(e) => setRecommendationFormData({ ...recommendationFormData, valid_to: e.target.value })}
                    min={recommendationFormData.valid_from || undefined}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Если не указано, рекомендация действует бессрочно
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Выбор организаций */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <div className="flex items-center gap-3 mb-3">
              <input
                type="checkbox"
                id="isForAllOrganizations"
                checked={recommendationFormData.isForAllOrganizations}
                onChange={(e) => setRecommendationFormData({ 
                  ...recommendationFormData, 
                  isForAllOrganizations: e.target.checked,
                  organization_ids: e.target.checked ? [] : recommendationFormData.organization_ids
                })}
                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
              />
              <label htmlFor="isForAllOrganizations" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Для всех организаций
              </label>
            </div>
            {!recommendationFormData.isForAllOrganizations && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Выберите организации
                </label>
                {loadingOrganizations ? (
                  <div className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center">
                    Загрузка организаций...
                  </div>
                ) : organizations.length === 0 ? (
                  <div className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center border border-gray-200 dark:border-gray-700 rounded-lg">
                    Нет доступных организаций
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2">
                    {organizations.map((org) => (
                      <label
                        key={org.id}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={recommendationFormData.organization_ids.includes(org.id)}
                          onChange={(e) => {
                            const newIds = e.target.checked
                              ? [...recommendationFormData.organization_ids, org.id]
                              : recommendationFormData.organization_ids.filter(id => id !== org.id)
                            setRecommendationFormData({ ...recommendationFormData, organization_ids: newIds })
                          }}
                          className="h-4 w-4 text-primary border-gray-300 rounded focus:ring-primary"
                        />
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {org.name}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  💡 Если ни одна организация не выбрана, рекомендация будет видна всем
                </p>
              </div>
            )}
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsRecommendationModalOpen(false)
      setRecommendationFormData({
        category_id: '',
        message: '',
        priority: 0,
        status: 'active',
        item_ids: [],
        valid_from: '',
        valid_to: '',
        isTimeLimited: false,
        organization_ids: [],
        isForAllOrganizations: true
      })
              setCategoryItems([])
            }}
            disabled={savingRecommendation}
          >
            Отмена
          </Button>
          <Button onClick={handleCreateRecommendation} disabled={savingRecommendation}>
            {savingRecommendation ? 'Создание...' : 'Создать рекомендацию'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно просмотра рекомендаций */}
      <Modal
        isOpen={isViewRecommendationsModalOpen}
        onClose={() => {
          setIsViewRecommendationsModalOpen(false)
          setSelectedCategoryForRecommendations(null)
          setRecommendations([])
        }}
        title={`Рекомендации для категории: ${selectedCategoryForRecommendations?.name || ''}`}
        size="lg"
      >
        <div className="space-y-4">
          {loadingRecommendations ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              Загрузка рекомендаций...
            </div>
          ) : recommendations.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              Для этой категории пока нет рекомендаций
            </div>
          ) : (
            <div className="space-y-4 max-h-[600px] overflow-y-auto">
              {recommendations.map((rec) => (
                <Card
                  key={rec.id}
                  padding="md"
                  className="border-l-4 border-l-primary"
                >
                  <div className="space-y-3">
                    {/* Заголовок и статус */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge
                            variant={rec.status === 'active' ? 'success' : 'warning'}
                            size="sm"
                          >
                            {rec.status === 'active' ? 'Активный' : 'Неактивный'}
                          </Badge>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            Приоритет: {rec.priority}
                          </span>
                        </div>
                        <p className="text-sm text-gray-900 dark:text-white leading-relaxed">
                          {rec.message}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteRecommendation(rec.id)}
                        disabled={deletingRecommendation === rec.id}
                        className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                      >
                        {deletingRecommendation === rec.id ? (
                          <span className="text-xs">Удаление...</span>
                        ) : (
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        )}
                      </Button>
                    </div>

                    {/* Товары */}
                    {rec.items && rec.items.length > 0 && (
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                          📦 Связанные товары:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {rec.items.map((item: any, idx: number) => (
                            <Badge key={idx} variant="info" size="sm">
                              {item.item?.title || 'Неизвестный товар'}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Организации */}
                    {rec.organizations && rec.organizations.length > 0 && (
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                          🏢 Для организаций:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {rec.organizations.map((org: any, idx: number) => (
                            <Badge key={idx} variant="neutral" size="sm">
                              {org.organization?.name || 'Неизвестная организация'}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Период действия */}
                    {(rec.valid_from || rec.valid_to) && (
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          📅 Период действия:
                          {rec.valid_from && (
                            <span className="ml-1">
                              с {new Date(rec.valid_from).toLocaleDateString('ru-RU')}
                            </span>
                          )}
                          {rec.valid_to && (
                            <span className="ml-1">
                              по {new Date(rec.valid_to).toLocaleDateString('ru-RU')}
                            </span>
                          )}
                          {!rec.valid_from && !rec.valid_to && (
                            <span className="ml-1">бессрочно</span>
                          )}
                        </p>
                      </div>
                    )}

                    {/* Дата создания */}
                    <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Создано: {new Date(rec.created_at).toLocaleDateString('ru-RU', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsViewRecommendationsModalOpen(false)
              setSelectedCategoryForRecommendations(null)
              setRecommendations([])
            }}
          >
            Закрыть
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
