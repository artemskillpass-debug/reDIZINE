import { useState, useEffect } from 'react'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { authService } from '@/lib/authService'
import { getMyProfile, getOrganizations } from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'

type Organization = {
  id: string
  name: string
  email: string | null
  bin: string | null
  responsible_person_phone?: string | null
  responsible_person_email?: string | null
  accountant_phone?: string | null
  accountant_email?: string | null
  tech_specialist_phone?: string | null
  tech_specialist_email?: string | null
  manager_phone?: string | null
  manager_email?: string | null
  office_phone?: string | null
  office_email?: string | null
}

const EMPTY_FORM = {
  name: '',
  email: '',
  bin: '',
  responsible_person_phone: '',
  responsible_person_email: '',
  accountant_phone: '',
  accountant_email: '',
  tech_specialist_phone: '',
  tech_specialist_email: '',
  manager_phone: '',
  manager_email: '',
  office_phone: '',
  office_email: '',
}

export default function VendorProfile() {
  const { loading, email } = useAuthInfo()
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [loadingOrg, setLoadingOrg] = useState(true)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState(EMPTY_FORM)

  useEffect(() => {
    if (!loading) {
      loadOrganization()
    }
  }, [loading])

  async function loadOrganization() {
    setLoadingOrg(true)
    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const profiles = await getMyProfile()
      const orgId = profiles[0]?.organization_id
      if (!orgId) {
        setLoadingOrg(false)
        return
      }

      // Бэкенд /organizations не возвращает контактные поля и bin — UI пока заполнит null'ами.
      const orgs = await getOrganizations()
      const org = orgs.find((o) => o.id === orgId)
      if (!org) {
        setLoadingOrg(false)
        return
      }

      const normalized: Organization = {
        id: org.id,
        name: org.name ?? '',
        email: org.email ?? null,
        bin: null,
      }
      setOrganization(normalized)

      setFormData({
        name: normalized.name,
        email: normalized.email || '',
        bin: normalized.bin || '',
        responsible_person_phone: '',
        responsible_person_email: '',
        accountant_phone: '',
        accountant_email: '',
        tech_specialist_phone: '',
        tech_specialist_email: '',
        manager_phone: '',
        manager_email: '',
        office_phone: '',
        office_email: '',
      })
    } catch (err) {
      console.error('Ошибка загрузки организации:', err)
    } finally {
      setLoadingOrg(false)
    }
  }

  async function handleSave() {
    if (!organization) return
    if (!formData.name.trim()) {
      notify.warn('Введите название организации')
      return
    }

    setSaving(true)
    try {
      await apiClient.patch(`/functions/v1/organizations/${organization.id}`, {
        name: formData.name.trim(),
        email: formData.email.trim() || null,
        bin: formData.bin.trim() || null,
        responsible_person_phone: formData.responsible_person_phone || null,
        responsible_person_email: formData.responsible_person_email || null,
        accountant_phone: formData.accountant_phone || null,
        accountant_email: formData.accountant_email || null,
        tech_specialist_phone: formData.tech_specialist_phone || null,
        tech_specialist_email: formData.tech_specialist_email || null,
        manager_phone: formData.manager_phone || null,
        manager_email: formData.manager_email || null,
        office_phone: formData.office_phone || null,
        office_email: formData.office_email || null,
      })
      notify.success('Организация обновлена')
      setIsEditModalOpen(false)
      await loadOrganization()
    } catch (err) {
      handleApiError(err, 'Ошибка сохранения организации')
    } finally {
      setSaving(false)
    }
  }

  const contactGroups = organization
    ? [
        {
          label: 'Ответственное лицо',
          phone: organization.responsible_person_phone,
          email: organization.responsible_person_email,
        },
        {
          label: 'Бухгалтерия',
          phone: organization.accountant_phone,
          email: organization.accountant_email,
        },
        {
          label: 'Технический специалист',
          phone: organization.tech_specialist_phone,
          email: organization.tech_specialist_email,
        },
        {
          label: 'Менеджер',
          phone: organization.manager_phone,
          email: organization.manager_email,
        },
        {
          label: 'Канцелярия',
          phone: organization.office_phone,
          email: organization.office_email,
        },
      ].filter((g) => g.phone || g.email)
    : []

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto">
      <h1 className="h2 mb-8">Профиль</h1>

      {/* User card */}
      <Card padding="lg" className="mb-6">
        <div className="flex flex-col items-center text-center">
          <div className="w-24 h-24 bg-primary rounded-full flex items-center justify-center mb-4">
            <span className="text-4xl font-bold text-white">
              {email ? email.charAt(0).toUpperCase() : 'V'}
            </span>
          </div>
          <h2 className="h3 mb-2 break-words">{email || 'Продавец'}</h2>
          <span className="px-3 py-1 bg-primary-light text-primary rounded-full text-sm font-semibold mb-4">
            Продавец
          </span>
          <div className="space-y-1 text-gray-600 dark:text-gray-400">
            <p className="break-all">
              <span className="font-medium">Email:</span> {email || 'Не указан'}
            </p>
            <p>
              <span className="font-medium">Роль:</span> Продавец
            </p>
          </div>
        </div>
      </Card>

      {/* Organization info */}
      <Card padding="lg" className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="h4">Информация об организации</h3>
          {organization && (
            <Button variant="ghost" size="sm" onClick={() => setIsEditModalOpen(true)}>
              Редактировать
            </Button>
          )}
        </div>

        {loadingOrg ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3" />
          </div>
        ) : organization ? (
          <>
            {/* Основные данные */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Название</p>
                <p className="text-gray-900 dark:text-white font-medium">{organization.name}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Email</p>
                <p className="text-gray-900 dark:text-white">{organization.email || '—'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">ИНН / БИН</p>
                <p className="text-gray-900 dark:text-white">{organization.bin || '—'}</p>
              </div>
            </div>

            {/* Контактная информация */}
            {contactGroups.length > 0 && (
              <div className="mt-6 pt-5 border-t border-gray-200 dark:border-gray-700">
                <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                  Контактная информация
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {contactGroups.map((g) => (
                    <div
                      key={g.label}
                      className="rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4"
                    >
                      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                        {g.label}
                      </p>
                      {g.phone && (
                        <p className="text-sm text-gray-900 dark:text-white">
                          <span className="text-gray-400 mr-1.5">📞</span>{g.phone}
                        </p>
                      )}
                      {g.email && (
                        <p className="text-sm text-gray-900 dark:text-white mt-0.5">
                          <span className="text-gray-400 mr-1.5">📧</span>{g.email}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {contactGroups.length === 0 && (
              <p className="mt-4 text-sm text-gray-400 dark:text-gray-500">
                Контактная информация не заполнена.{' '}
                <button
                  className="text-primary underline hover:no-underline"
                  onClick={() => setIsEditModalOpen(true)}
                >
                  Добавить
                </button>
              </p>
            )}
          </>
        ) : (
          <p className="text-gray-500">Организация не найдена</p>
        )}
      </Card>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Редактировать информацию об организации"
        size="md"
      >
        <div className="space-y-4">
          {/* Основные поля */}
          <Input
            label="Название организации *"
            placeholder="Введите название..."
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <Input
            label="Email организации"
            type="email"
            placeholder="contact@example.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
          <Input
            label="ИНН / БИН"
            placeholder="000000000000"
            value={formData.bin}
            onChange={(e) => setFormData({ ...formData, bin: e.target.value })}
          />

          {/* Контактная информация */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
              Контактная информация
            </h3>
            <div className="space-y-4">
              {/* Ответственное лицо */}
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Ответственное лицо
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.responsible_person_phone}
                    onChange={(e) => setFormData({ ...formData, responsible_person_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="responsible@example.com"
                    value={formData.responsible_person_email}
                    onChange={(e) => setFormData({ ...formData, responsible_person_email: e.target.value })}
                  />
                </div>
              </div>

              {/* Бухгалтерия */}
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Бухгалтерия
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.accountant_phone}
                    onChange={(e) => setFormData({ ...formData, accountant_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="accountant@example.com"
                    value={formData.accountant_email}
                    onChange={(e) => setFormData({ ...formData, accountant_email: e.target.value })}
                  />
                </div>
              </div>

              {/* Технический специалист */}
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Технический специалист
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.tech_specialist_phone}
                    onChange={(e) => setFormData({ ...formData, tech_specialist_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="tech@example.com"
                    value={formData.tech_specialist_email}
                    onChange={(e) => setFormData({ ...formData, tech_specialist_email: e.target.value })}
                  />
                </div>
              </div>

              {/* Менеджер */}
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Менеджер
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.manager_phone}
                    onChange={(e) => setFormData({ ...formData, manager_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="manager@example.com"
                    value={formData.manager_email}
                    onChange={(e) => setFormData({ ...formData, manager_email: e.target.value })}
                  />
                </div>
              </div>

              {/* Канцелярия */}
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Канцелярия
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.office_phone}
                    onChange={(e) => setFormData({ ...formData, office_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="office@example.com"
                    value={formData.office_email}
                    onChange={(e) => setFormData({ ...formData, office_email: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsEditModalOpen(false)}
            disabled={saving}
          >
            Отмена
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}
