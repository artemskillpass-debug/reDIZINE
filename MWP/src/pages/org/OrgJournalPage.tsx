/**
 * Страница одного журнала для org-admin: /org/journals/:domain/:variant.
 * ПБ — отдельно /org/journals/fire (OrgFireJournalPage).
 * ОТ — variant: intro | workplace (два журнала).
 * АТЗ — variant: intro | primary | repeat.
 */
import { useNavigate, useParams } from 'react-router-dom'
import { OrgLaborJournalView } from '@/pages/org/components/OrgLaborJournalView'
import { getJournalVariantTitle, isJournalDomain, isJournalVariant, isLaborOrgVariant } from '@/shared/config/journalVariants'
import { useOrganization } from '@/contexts/OrganizationContext'

export default function OrgJournalPage() {
  const navigate = useNavigate()
  const { domain, variant } = useParams<{ domain: string; variant: string }>()
  const { currentOrganization, isLoading } = useOrganization()
  const organizationId = currentOrganization?.id ?? null

  const domainVal = domain ?? ''
  const variantVal = variant ?? ''
  const isLabor = domainVal === 'labor'
  const isValid =
    isJournalDomain(domainVal) &&
    (isLabor ? isLaborOrgVariant(variantVal) : isJournalVariant(variantVal))

  if (!isValid) {
    navigate('/org/dashboard', { replace: true })
    return null
  }

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[200px]">
        <div className="animate-pulse text-gray-500 dark:text-gray-400">Загрузка...</div>
      </div>
    )
  }

  const onBack = () => navigate('/org/dashboard', { state: { openJournalsTab: true } })

  // ОТ: два журнала (intro, workplace); АТЗ: три (intro, primary, repeat)
  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <OrgLaborJournalView
        organizationId={organizationId}
        variant={variantVal as 'intro' | 'workplace' | 'primary' | 'repeat'}
        title={getJournalVariantTitle(domainVal as 'labor' | 'antiterror', variantVal as 'intro' | 'workplace' | 'primary' | 'repeat')}
        onBack={onBack}
        journalDomain={domainVal as 'labor' | 'antiterror'}
      />
    </div>
  )
}
