/**
 * Страница «Журнал ТО АПС»:
 * /org/journals/accounting/aps/:categoryId?
 */
import { useNavigate } from 'react-router-dom'
import { OrgApsView } from '@/pages/org/components/OrgApsView'
import { useOrganization } from '@/contexts/OrganizationContext'

export default function OrgApsPage() {
  const navigate = useNavigate()
  const { currentOrganization, isLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[200px]">
        <div className="animate-pulse text-gray-500 dark:text-gray-400">Загрузка...</div>
      </div>
    )
  }

  const onBack = () => navigate('/org/dashboard', { state: { openJournalsTab: true } })

  return (
    <div className="p-6 md:p-10 mx-auto overflow-x-hidden">
      <OrgApsView organizationId={organizationId} onBack={onBack} />
    </div>
  )
}
