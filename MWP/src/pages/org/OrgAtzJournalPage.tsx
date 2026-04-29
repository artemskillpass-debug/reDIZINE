/**
 * Страница единого журнала АТЗ для org-admin: /org/journals/antiterror
 */
import { useNavigate } from 'react-router-dom'
import { OrgAtzJournalView } from '@/pages/org/components/OrgAtzJournalView'
import { useOrganization } from '@/contexts/OrganizationContext'

export default function OrgAtzJournalPage() {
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
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <OrgAtzJournalView organizationId={organizationId} onBack={onBack} />
    </div>
  )
}
