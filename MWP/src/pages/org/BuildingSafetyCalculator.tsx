import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Badge from '@/shared/ui/Badge'
import { calcSafetyNeeds } from '@/features/checklist/calcSafetyNeeds'
import { getOrganizations } from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'

interface BuildingSafetyCalculatorProps {
  organizationId: string | null
}

export default function BuildingSafetyCalculator({ organizationId }: BuildingSafetyCalculatorProps) {
  const [area, setArea] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Загружаем площадь здания при монтировании
  useEffect(() => {
    if (organizationId) {
      loadBuildingArea()
    } else {
      setLoading(false)
    }
  }, [organizationId])

  async function loadBuildingArea() {
    setLoading(true)
    setError(null)
    try {
      const orgs = await getOrganizations({})
      const org = (orgs ?? []).find((o: any) => o.id === organizationId) as any
      if (org?.building_area_m2) {
        setArea(String(org.building_area_m2))
      }
    } catch (err) {
      console.error('Ошибка загрузки площади здания:', err)
      setError('Ошибка загрузки данных')
    } finally {
      setLoading(false)
    }
  }

  async function handleSave() {
    if (!organizationId) return

    const areaNum = parseFloat(area)
    if (area && (isNaN(areaNum) || areaNum < 0)) {
      setError('Площадь должна быть положительным числом')
      return
    }

    setSaving(true)
    setError(null)

    try {
      await apiClient.patch(`/functions/v1/organizations/${organizationId}`, {
        building_area_m2: area ? areaNum : null,
      })
      setError(null)
    } catch (err: any) {
      handleApiError(err, 'Ошибка сохранения площади здания')
      setError(err?.message || 'Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  // Рассчитываем значения
  const areaNum = parseFloat(area)
  const isValidArea = !isNaN(areaNum) && areaNum > 0
  const { extinguishers, evacuationPlans } = isValidArea 
    ? calcSafetyNeeds(areaNum)
    : { extinguishers: 0, evacuationPlans: 0 }

  return (
    <Card padding="lg" className="mb-6">
      <h3 className="h4 mb-4">Калькулятор безопасности</h3>
      
      <div className="space-y-4">
        <div>
          <Input
            label="Площадь здания (м²)"
            type="number"
            step="0.01"
            min="0"
            placeholder="Введите площадь здания..."
            value={area}
            onChange={(e) => {
              setArea(e.target.value)
              setError(null)
            }}
            disabled={loading}
          />
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
          </div>
        ) : isValidArea ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Огнетушители (каждые 50 м):
              </span>
              <Badge variant="primary" size="md">
                {extinguishers}
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Планы эвакуации:
              </span>
              <Badge variant="success" size="md">
                {evacuationPlans}
              </Badge>
            </div>
          </div>
        ) : area ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Введите корректную площадь здания для расчёта
          </p>
        ) : null}

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Расчёт носит рекомендательный характер
          </p>
          <Button
            onClick={handleSave}
            disabled={saving || loading}
            size="sm"
          >
            {saving ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </div>
      </div>
    </Card>
  )
}

