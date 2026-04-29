import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getOrganizations, getAccessRequests } from '@/shared/api/backendReads'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import StatsCard from '@/shared/ui/StatsCard'
import GrowthChart from '@/shared/ui/GrowthChart'
import ActivityBlock, { ActivityItem } from '@/shared/ui/ActivityBlock'

// Иконки для карточек статистики
const BuildingIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
    />
  </svg>
)

const CheckCircleIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
)

const PlusCircleIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M12 4v16m8-8H4"
    />
  </svg>
)

const ClockIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
)

// Иконки для активности
const BuildingActivityIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
    />
  </svg>
)


const DocumentIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
    />
  </svg>
)

interface OrganizationStats {
  total: number
  active: number
  newLast30Days: number
  pendingApplications: number
  totalChange?: number
  activeChange?: number
}

interface GrowthData {
  month: string
  value: number
  isHighlighted?: boolean
}

export default function SuperAdminDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { email } = useAuthInfo()
  const [stats, setStats] = useState<OrganizationStats>({
    total: 0,
    active: 0,
    newLast30Days: 0,
    pendingApplications: 0,
  })
  const [statsLoading, setStatsLoading] = useState(true)
  const [growthData, setGrowthData] = useState<GrowthData[]>([])
  const [growthLoading, setGrowthLoading] = useState(true)
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [activitiesLoading, setActivitiesLoading] = useState(true)

  // Загрузка статистики организаций
  useEffect(() => {
    loadOrganizationStats()
    loadGrowthData()
    loadRecentActivity()
  }, [])

  async function loadOrganizationStats() {
    setStatsLoading(true)
    try {
      const [orgs, pendingRequests] = await Promise.all([
        getOrganizations(),
        getAccessRequests({ status: 'pending' }),
      ])

      const list = orgs ?? []
      const total = list.length
      const active = list.filter((o: any) => o.status === 'active').length

      const now = Date.now()
      const day = 24 * 60 * 60 * 1000
      const thirtyDaysAgo = now - 30 * day
      const sixtyDaysAgo = now - 60 * day

      const newLast30Days = list.filter(
        (o: any) => o.created_at && new Date(o.created_at).getTime() >= thirtyDaysAgo,
      ).length

      const newPrevPeriod = list.filter((o: any) => {
        if (!o.created_at) return false
        const t = new Date(o.created_at).getTime()
        return t >= sixtyDaysAgo && t < thirtyDaysAgo
      }).length

      const newActiveLast30 = list.filter(
        (o: any) =>
          o.status === 'active' &&
          o.created_at &&
          new Date(o.created_at).getTime() >= thirtyDaysAgo,
      ).length

      const activePrevPeriod = list.filter((o: any) => {
        if (o.status !== 'active' || !o.created_at) return false
        const t = new Date(o.created_at).getTime()
        return t >= sixtyDaysAgo && t < thirtyDaysAgo
      }).length

      let totalChange: number | undefined
      let activeChange: number | undefined

      if (newPrevPeriod > 0) {
        totalChange = Math.round(((newLast30Days - newPrevPeriod) / newPrevPeriod) * 100)
      } else if (newLast30Days > 0) {
        totalChange = 100
      }

      if (activePrevPeriod > 0) {
        activeChange = Math.round(((newActiveLast30 - activePrevPeriod) / activePrevPeriod) * 100)
      } else if (newActiveLast30 > 0) {
        activeChange = 100
      }

      setStats({
        total,
        active,
        newLast30Days,
        pendingApplications: (pendingRequests ?? []).length,
        totalChange,
        activeChange,
      })
    } catch (error) {
      console.error('Error loading organization stats:', error)
    } finally {
      setStatsLoading(false)
    }
  }

  async function loadGrowthData() {
    setGrowthLoading(true)
    try {
      const orgs = await getOrganizations()
      const now = new Date()

      const months: { month: string; start: number; end: number }[] = []
      for (let i = 6; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999)
        months.push({
          month: start.toLocaleDateString('en-US', { month: 'short' }),
          start: start.getTime(),
          end: end.getTime(),
        })
      }

      const data: GrowthData[] = months.map((m, idx) => {
        const value = (orgs ?? []).filter((o: any) => {
          if (!o.created_at) return false
          const t = new Date(o.created_at).getTime()
          return t >= m.start && t <= m.end
        }).length
        return {
          month: m.month,
          value,
          isHighlighted: idx === months.length - 1,
        }
      })

      setGrowthData(data)
    } catch (error) {
      console.error('Error loading growth data:', error)
      setGrowthData([
        { month: 'Jan', value: 0, isHighlighted: false },
        { month: 'Feb', value: 0, isHighlighted: false },
        { month: 'Mar', value: 0, isHighlighted: false },
        { month: 'Apr', value: 0, isHighlighted: false },
        { month: 'May', value: 0, isHighlighted: false },
        { month: 'Jun', value: 0, isHighlighted: false },
        { month: 'Jul', value: 0, isHighlighted: true },
      ])
    } finally {
      setGrowthLoading(false)
    }
  }

  async function loadRecentActivity() {
    setActivitiesLoading(true)
    try {
      const [accessRequests, organizations] = await Promise.all([
        getAccessRequests(),
        getOrganizations(),
      ])

      const sortedRequests = [...(accessRequests ?? [])]
        .sort((a: any, b: any) =>
          (a.created_at ?? '') < (b.created_at ?? '') ? 1 : -1,
        )
        .slice(0, 5)
      const sortedOrgs = [...(organizations ?? [])]
        .sort((a: any, b: any) =>
          (a.created_at ?? '') < (b.created_at ?? '') ? 1 : -1,
        )
        .slice(0, 5)

      const activities: (ActivityItem & { createdAt: string })[] = []

      sortedRequests.forEach((request: any) => {
        activities.push({
          id: `request-${request.id}`,
          title: t('dashboard.superAdmin.recentActivity.applicationCreated', {
            name: request.company_name || request.email,
          }),
          time: formatTimeAgo(request.created_at),
          createdAt: request.created_at,
          icon: <DocumentIcon />,
        })
      })

      sortedOrgs.forEach((org: any) => {
        activities.push({
          id: `org-${org.id}`,
          title: t('dashboard.superAdmin.recentActivity.organizationCreated', {
            name: org.name,
          }),
          time: formatTimeAgo(org.created_at),
          createdAt: org.created_at,
          icon: <BuildingActivityIcon />,
        })
      })

      activities.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )

      const finalActivities: ActivityItem[] = activities
        .slice(0, 4)
        .map(({ createdAt: _createdAt, ...rest }) => rest)
      setActivities(finalActivities)
    } catch (error) {
      console.error('Error loading recent activity:', error)
      setActivities([])
    } finally {
      setActivitiesLoading(false)
    }
  }

  function handleDeleteActivity(activityId: string) {
    setActivities((prev) => prev.filter((activity) => activity.id !== activityId))
  }

  function formatTimeAgo(dateString: string): string {
    const date = new Date(dateString)
    const now = new Date()
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

    if (diffInSeconds < 60) {
      return t('common.time.secondsAgo', { count: diffInSeconds })
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60)
      return t('common.time.minutesAgo', { count: minutes })
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600)
      return t('common.time.hoursAgo', { count: hours })
    } else {
      const days = Math.floor(diffInSeconds / 86400)
      return t('common.time.daysAgo', { count: days })
    }
  }

  const growthSubtitle = useMemo(() => {
    if (growthLoading || growthData.length === 0) return t('dashboard.superAdmin.recentActivity.loading')
    const totalNew = growthData.reduce((sum, d) => sum + d.value, 0)
    const lastValue = growthData[growthData.length - 1]?.value || 0
    const prevValue = growthData[growthData.length - 2]?.value || 0
    const percentage = prevValue > 0 
      ? (((lastValue - prevValue) / prevValue) * 100).toFixed(1)
      : lastValue > 0 ? '100' : '0'
    return t('dashboard.superAdmin.platformGrowth.subtitle', {
      count: totalNew,
      percentage,
    })
  }, [growthData, growthLoading, t])

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            {email?.split('@')[0]
              ? t('dashboard.superAdmin.welcome', { name: email.split('@')[0] })
              : t('dashboard.superAdmin.welcomeAdmin')}
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            {t('dashboard.superAdmin.overview')}
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div
            onClick={() => navigate('/sa/organizations')}
            className="cursor-pointer transition-transform hover:scale-105"
          >
            <StatsCard
              title={t('dashboard.superAdmin.stats.totalOrganizations')}
              value={statsLoading ? '...' : stats.total}
              change={
                stats.totalChange
                  ? {
                      value: `${stats.totalChange}%`,
                      isPositive: true,
                    }
                  : undefined
              }
              icon={<BuildingIcon />}
            />
          </div>
          <div
            onClick={() => navigate('/sa/organizations?status=active')}
            className="cursor-pointer transition-transform hover:scale-105"
          >
            <StatsCard
              title={t('dashboard.superAdmin.stats.activeOrganizations')}
              value={statsLoading ? '...' : stats.active}
              change={
                stats.activeChange
                  ? {
                      value: `${stats.activeChange}%`,
                      isPositive: true,
                    }
                  : undefined
              }
              icon={<CheckCircleIcon />}
            />
          </div>
          <div
            onClick={() => navigate('/sa/organizations?filter=new')}
            className="cursor-pointer transition-transform hover:scale-105"
          >
            <StatsCard
              title={t('dashboard.superAdmin.stats.newOrganizations')}
              value={statsLoading ? '...' : stats.newLast30Days}
              change={{
                value: t('dashboard.superAdmin.change.thisMonth'),
                isPositive: true,
              }}
              icon={<PlusCircleIcon />}
            />
          </div>
          <div
            onClick={() => navigate('/sa/access-requests')}
            className="cursor-pointer transition-transform hover:scale-105"
          >
            <StatsCard
              title={t('dashboard.superAdmin.stats.pendingApplications')}
              value={statsLoading ? '...' : stats.pendingApplications}
              change={{
                value: t('dashboard.superAdmin.change.today'),
                isPositive: false,
              }}
              icon={<ClockIcon />}
            />
          </div>
        </div>

        {/* Charts and Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GrowthChart
            title={t('dashboard.superAdmin.platformGrowth.title')}
            subtitle={growthSubtitle}
            data={growthData}
            timeframe={t('dashboard.superAdmin.platformGrowth.timeframe')}
          />
          <ActivityBlock
            title={t('dashboard.superAdmin.recentActivity.title')}
            subtitle={t('dashboard.superAdmin.recentActivity.subtitle')}
            activities={activities}
            loading={activitiesLoading}
            onViewAll={() => navigate('/sa/access-requests')}
            viewAllText={t('dashboard.superAdmin.recentActivity.viewAll')}
            onDelete={handleDeleteActivity}
          />
        </div>
      </div>
    </div>
  )
}
