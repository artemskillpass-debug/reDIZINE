import { FC } from 'react'
import { OrgJournalsTab } from './OrgJournalsTab'

export interface DashboardJournalsSectionProps {
  organizationId: string | null
}

/**
 * Секция «Журналы» на дашборде организации.
 * Оборачивает OrgJournalsTab (карточки журналов вводный/первичный/повторный, таблица записей, подпись инструктора).
 */
const DashboardJournalsSection: FC<DashboardJournalsSectionProps> = ({ organizationId }) => {
  return <OrgJournalsTab organizationId={organizationId} />
}

export default DashboardJournalsSection
