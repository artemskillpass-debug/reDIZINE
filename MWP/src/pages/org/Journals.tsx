import { useOrganization } from '@/contexts/OrganizationContext'
import { OrgJournalsTab } from '@/pages/org/components/OrgJournalsTab'

export default function OrgJournalsPage() {
  const { currentOrganization, isLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[200px]">
        <div className="animate-pulse text-gray-500 dark:text-gray-400">Загрузка...</div>
      </div>
    )
  }

  if (!organizationId) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <p className="text-gray-500 dark:text-gray-400">Нет выбранной организации. Укажите организацию в профиле.</p>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <OrgJournalsTab organizationId={organizationId} />
    </div>
  )
}
