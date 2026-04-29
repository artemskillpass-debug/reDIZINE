import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Input from '@/shared/ui/Input'
import { apiClient, normalizeActionResult } from '@/lib/apiClient'

export default function AccessRequest() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    phone: '',
    organization: '',
    comment: ''
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const newErrors: Record<string, string> = {}
    
    if (!formData.email.trim()) {
      newErrors.email = 'Обязательное поле'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Неверный формат email'
    }
    
    if (!formData.organization.trim()) {
      newErrors.organization = 'Обязательное поле'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validate()) {
      return
    }

    setLoading(true)
    try {
      // POST /functions/v1/access-requests — публичный endpoint (без авторизации)
      const raw = await apiClient.post<unknown>('/functions/v1/access-requests', {
        email: formData.email,
        phone: formData.phone.trim() || null,
        company_name: formData.organization,
        message: formData.comment || null,
      })

      const res = normalizeActionResult(raw)
      if (!res.ok) {
        throw new Error(res.error || 'Backend вернул ошибку при сохранении заявки')
      }

      navigate('/access-request/success')
    } catch (err: any) {
      const detail = err?.message || err?.error || String(err) || 'Неизвестная ошибка'
      console.error('Error submitting access request:', detail, err)
      setErrors({ submit: `Ошибка при отправке заявки: ${detail}` })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-20 px-4">
      <Card padding="lg" className="max-w-md w-full">
        <h1 className="font-bold text-2xl mb-2 text-neutral dark:text-white">
          {t('accessRequest.title')}
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          {t('accessRequest.subtitle')}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('accessRequest.email')}
            </label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder={t('accessRequest.email')}
              className={errors.email ? 'border-red-500' : ''}
            />
            {errors.email && (
              <p className="text-red-500 text-xs mt-1">{errors.email}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('accessRequest.phone')}
            </label>
            <Input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder={t('accessRequest.phonePlaceholder')}
              className={errors.phone ? 'border-red-500' : ''}
            />
            {errors.phone && (
              <p className="text-red-500 text-xs mt-1">{errors.phone}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('accessRequest.organization')}
            </label>
            <Input
              type="text"
              value={formData.organization}
              onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
              placeholder={t('accessRequest.organization')}
              className={errors.organization ? 'border-red-500' : ''}
            />
            {errors.organization && (
              <p className="text-red-500 text-xs mt-1">{errors.organization}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('accessRequest.comment')}
            </label>
            <textarea
              value={formData.comment}
              onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
              placeholder={t('accessRequest.comment')}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          {errors.submit && (
            <p className="text-red-500 text-sm">{errors.submit}</p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={loading}
          >
            {loading ? 'Отправка...' : t('accessRequest.submit')}
          </Button>
        </form>
      </Card>
    </div>
  )
}

