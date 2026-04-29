/**
 * Страница «Журнал учета несчастных случаев» (ОТ): /org/journals/labor/incidents
 */
import { useNavigate } from 'react-router-dom'
import { OrgLaborIncidentsView } from '@/pages/org/components/OrgLaborIncidentsView'
import { useOrganization } from '@/contexts/OrganizationContext'

export default function OrgLaborIncidentsPage() {
  const navigate = useNavigate()
  const { currentOrganization, isLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null
  const organizationName = currentOrganization?.name ?? null

  const onBack = () => navigate('/org/dashboard', { state: { openJournalsTab: true } })

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[200px]">
        <div className="animate-pulse text-gray-500 dark:text-gray-400">Загрузка...</div>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <OrgLaborIncidentsView
        organizationId={organizationId}
        organizationName={organizationName}
        onBack={onBack}
      />
    </div>
  )
}
