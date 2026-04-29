import { useState, useEffect } from 'react'
import { authService } from '@/lib/authService'
import { getMyProfile, getOrganizations } from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import Input from '@/shared/ui/Input'
import Button from '@/shared/ui/Button'
import { Building2, Phone, Mail, MapPin, Globe, User, FileText, Briefcase, CheckCircle } from 'lucide-react'

type CompanyForm = {
  name: string
  email: string
  bin: string
  phone: string
  address: string
  description: string
  industry: string
  website: string
  contact_person: string
  responsible_person_phone: string
  responsible_person_email: string
  accountant_phone: string
  accountant_email: string
  tech_specialist_phone: string
  tech_specialist_email: string
  manager_phone: string
  manager_email: string
  office_phone: string
  office_email: string
}

const EMPTY: CompanyForm = {
  name: '',
  email: '',
  bin: '',
  phone: '',
  address: '',
  description: '',
  industry: '',
  website: '',
  contact_person: '',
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

type FieldError = Partial<Record<keyof CompanyForm, string>>

const REQUIRED: Array<keyof CompanyForm> = ['name', 'email', 'phone', 'address', 'description']

export default function VendorCompany() {
  const [orgId, setOrgId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState<CompanyForm>(EMPTY)
  const [errors, setErrors] = useState<FieldError>({})

  useEffect(() => {
    loadCompany()
  }, [])

  async function loadCompany() {
    setLoading(true)
    try {
      const user = await authService.getCurrentUser()
      if (!user) return

      const profiles = await getMyProfile()
      const organizationId = profiles[0]?.organization_id
      if (!organizationId) return
      setOrgId(organizationId)

      // Бэкенд /organizations возвращает только базовые поля (id, name, email).
      // Контакты по отделам и расширенные поля пока не приходят — оставляем пустыми.
      const orgs = await getOrganizations()
      const org = orgs.find((o) => o.id === organizationId)
      if (!org) return

      setForm({
        name: org.name || '',
        email: org.email || '',
        bin: '',
        phone: '',
        address: '',
        description: '',
        industry: '',
        website: '',
        contact_person: '',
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
      console.error('Ошибка загрузки компании:', err)
    } finally {
      setLoading(false)
    }
  }

  function validate(): boolean {
    const newErrors: FieldError = {}
    REQUIRED.forEach((key) => {
      if (!form[key].trim()) {
        const labels: Record<string, string> = {
          name: 'Название организации',
          email: 'Email организации',
          phone: 'Телефон организации',
          address: 'Адрес организации',
          description: 'Описание организации',
        }
        newErrors[key] = `${labels[key]} обязательно для заполнения`
      }
    })
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function set(key: keyof CompanyForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
    setSaved(false)
  }

  async function handleSave() {
    if (!orgId || !validate()) return

    setSaving(true)
    try {
      await apiClient.patch(`/functions/v1/organizations/${orgId}`, {
        name: form.name.trim(),
        email: form.email.trim() || null,
        bin: form.bin.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        description: form.description.trim() || null,
        industry: form.industry.trim() || null,
        website: form.website.trim() || null,
        contact_person: form.contact_person.trim() || null,
        responsible_person_phone: form.responsible_person_phone || null,
        responsible_person_email: form.responsible_person_email || null,
        accountant_phone: form.accountant_phone || null,
        accountant_email: form.accountant_email || null,
        tech_specialist_phone: form.tech_specialist_phone || null,
        tech_specialist_email: form.tech_specialist_email || null,
        manager_phone: form.manager_phone || null,
        manager_email: form.manager_email || null,
        office_phone: form.office_phone || null,
        office_email: form.office_email || null,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      handleApiError(err, 'Ошибка сохранения компании')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-3xl mx-auto">
        <div className="space-y-4 animate-pulse">
          <div className="h-8 bg-gray-800 rounded w-48" />
          <div className="h-4 bg-gray-800 rounded w-72" />
          <div className="mt-8 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 bg-gray-800 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!orgId) {
    return (
      <div className="p-6 md:p-10 max-w-3xl mx-auto">
        <div className="py-20 text-center text-gray-500">
          <Building2 className="w-12 h-12 mx-auto mb-4 text-gray-600" />
          <p className="font-semibold text-gray-400">Организация не найдена</p>
          <p className="text-sm mt-1">Обратитесь к администратору</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="h2 mb-1">О компании</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Заполните информацию о вашей организации — она будет отображаться в маркетплейсе
          </p>
        </div>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="shrink-0"
        >
          {saved ? (
            <span className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-400" />
              Сохранено
            </span>
          ) : saving ? (
            'Сохранение...'
          ) : (
            'Сохранить'
          )}
        </Button>
      </div>

      <div className="space-y-8">
        {/* Основная информация */}
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <div className="flex items-center gap-2 mb-5">
            <Building2 className="w-5 h-5 text-blue-400 shrink-0" />
            <h2 className="text-base font-semibold text-white">Основная информация</h2>
          </div>
          <div className="space-y-4">
            <Input
              label="Название организации *"
              placeholder="ООО «Название компании»"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              error={errors.name}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Email организации *"
                type="email"
                placeholder="company@example.com"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
                error={errors.email}
                required
              />
              <Input
                label="ИНН / БИН"
                placeholder="000000000000"
                value={form.bin}
                onChange={(e) => set('bin', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Сфера деятельности"
                placeholder="Пожарная безопасность, охрана труда..."
                value={form.industry}
                onChange={(e) => set('industry', e.target.value)}
              />
              <Input
                label="Сайт"
                type="url"
                placeholder="https://example.com"
                value={form.website}
                onChange={(e) => set('website', e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Описание */}
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <div className="flex items-center gap-2 mb-5">
            <FileText className="w-5 h-5 text-purple-400 shrink-0" />
            <h2 className="text-base font-semibold text-white">Описание компании *</h2>
          </div>
          <div>
            <textarea
              placeholder="Расскажите о деятельности вашей компании, услугах и продуктах..."
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              rows={5}
              className={`w-full px-4 py-3 border rounded-xl bg-gray-800 text-white placeholder-gray-500 focus:outline-none focus:ring-2 transition-colors resize-none ${
                errors.description
                  ? 'border-red-500 focus:ring-red-500'
                  : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500/30'
              }`}
            />
            {errors.description && (
              <p className="mt-1 text-sm text-red-500">{errors.description}</p>
            )}
          </div>
        </section>

        {/* Адрес и телефон */}
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <div className="flex items-center gap-2 mb-5">
            <MapPin className="w-5 h-5 text-green-400 shrink-0" />
            <h2 className="text-base font-semibold text-white">Адрес и телефон</h2>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Адрес организации *
              </label>
              <textarea
                placeholder="г. Алматы, ул. Примерная, д. 1, офис 10"
                value={form.address}
                onChange={(e) => set('address', e.target.value)}
                rows={2}
                className={`w-full px-4 py-3 border rounded-xl bg-gray-800 text-white placeholder-gray-500 focus:outline-none focus:ring-2 transition-colors resize-none ${
                  errors.address
                    ? 'border-red-500 focus:ring-red-500'
                    : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500/30'
                }`}
              />
              {errors.address && (
                <p className="mt-1 text-sm text-red-500">{errors.address}</p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Телефон организации *"
                type="tel"
                placeholder="+7 (XXX) XXX-XX-XX"
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
                error={errors.phone}
                required
              />
              <Input
                label="Контактное лицо"
                placeholder="Иванов Иван Иванович"
                value={form.contact_person}
                onChange={(e) => set('contact_person', e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Контактные лица по отделам */}
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <div className="flex items-center gap-2 mb-5">
            <User className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="text-base font-semibold text-white">Контакты по отделам</h2>
            <span className="text-xs text-gray-500 ml-1">(отображаются после одобрения заявки)</span>
          </div>

          <div className="space-y-5">
            {/* Ответственное лицо */}
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                Ответственное лицо
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Телефон"
                  type="tel"
                  placeholder="+7 (XXX) XXX-XX-XX"
                  value={form.responsible_person_phone}
                  onChange={(e) => set('responsible_person_phone', e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  placeholder="responsible@example.com"
                  value={form.responsible_person_email}
                  onChange={(e) => set('responsible_person_email', e.target.value)}
                />
              </div>
            </div>

            {/* Бухгалтерия */}
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                Бухгалтерия
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Телефон"
                  type="tel"
                  placeholder="+7 (XXX) XXX-XX-XX"
                  value={form.accountant_phone}
                  onChange={(e) => set('accountant_phone', e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  placeholder="accountant@example.com"
                  value={form.accountant_email}
                  onChange={(e) => set('accountant_email', e.target.value)}
                />
              </div>
            </div>

            {/* Технический специалист */}
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                Технический специалист
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Телефон"
                  type="tel"
                  placeholder="+7 (XXX) XXX-XX-XX"
                  value={form.tech_specialist_phone}
                  onChange={(e) => set('tech_specialist_phone', e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  placeholder="tech@example.com"
                  value={form.tech_specialist_email}
                  onChange={(e) => set('tech_specialist_email', e.target.value)}
                />
              </div>
            </div>

            {/* Менеджер */}
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                Менеджер
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Телефон"
                  type="tel"
                  placeholder="+7 (XXX) XXX-XX-XX"
                  value={form.manager_phone}
                  onChange={(e) => set('manager_phone', e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  placeholder="manager@example.com"
                  value={form.manager_email}
                  onChange={(e) => set('manager_email', e.target.value)}
                />
              </div>
            </div>

            {/* Канцелярия */}
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                Канцелярия
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Телефон"
                  type="tel"
                  placeholder="+7 (XXX) XXX-XX-XX"
                  value={form.office_phone}
                  onChange={(e) => set('office_phone', e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  placeholder="office@example.com"
                  value={form.office_email}
                  onChange={(e) => set('office_email', e.target.value)}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Sticky save hint */}
        <div className="flex justify-end pb-4">
          <Button onClick={handleSave} disabled={saving}>
            {saved ? (
              <span className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-400" />
                Сохранено
              </span>
            ) : saving ? (
              'Сохранение...'
            ) : (
              'Сохранить изменения'
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
