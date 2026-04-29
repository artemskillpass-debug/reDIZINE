import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import StatsCard from '@/shared/ui/StatsCard'
import { apiClient, normalizeList, type BackendListResponse } from '@/lib/apiClient'
import { getMyProfile } from '@/shared/api/backendReads'
import { handleApiError } from '@/lib/handleNotImplemented'

type ProductStats = {
  total: number
  active: number
}

export default function VendorDashboard() {
  const [stats, setStats] = useState<ProductStats>({ total: 0, active: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadStats()
  }, [])

  async function loadStats() {
    setLoading(true)
    try {
      const profiles = await getMyProfile()
      const orgId = profiles[0]?.organization_id
      if (!orgId) {
        setStats({ total: 0, active: 0 })
        return
      }
      const raw = await apiClient.getWithParams<
        BackendListResponse<{ id: string; is_active: boolean }>
      >('/functions/v1/products', { vendor_org_id: orgId })
      const norm = normalizeList<{ id: string; is_active: boolean }>(raw)
      const total = norm.items.length
      const active = norm.items.filter((p) => p.is_active).length
      setStats({ total, active })
    } catch (err) {
      handleApiError(err, 'Ошибка загрузки статистики')
      setStats({ total: 0, active: 0 })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-8">
        <h1 className="h2 mb-2">Дашборд</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Обзор ваших товаров и статистика
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <StatsCard
          title="Всего товаров"
          value={loading ? '...' : stats.total}
          icon="📦"
        />
        <StatsCard
          title="Активных товаров"
          value={loading ? '...' : stats.active}
          icon="✅"
        />
      </div>

      <Card padding="lg">
        <h2 className="text-lg font-semibold mb-4">Быстрые действия</h2>
        <div className="space-y-2">
          <p className="text-gray-600 dark:text-gray-400">
            • Управляйте товарами в разделе <strong>Товары</strong>
          </p>
          <p className="text-gray-600 dark:text-gray-400">
            • Обновите информацию о компании в разделе <strong>Профиль</strong>
          </p>
        </div>
      </Card>
    </div>
  )
}




