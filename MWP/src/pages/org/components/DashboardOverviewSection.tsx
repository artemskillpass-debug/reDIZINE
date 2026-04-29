import { FC } from "react";

export type SummaryStats = {
  employeesTotal: number;
  employeesActive: number;
  coursesTotal: number;
  assignmentsTotal: number;
  completedAssignments: number;
  inProgressAssignments: number;
  notStartedAssignments: number;
  averageProgress: number;
  employeesNotCompleted: number;
};

export interface DashboardOverviewSectionProps {
  summary: SummaryStats;
  t: (key: string, options?: Record<string, unknown>) => string;
}

const DashboardOverviewSection: FC<DashboardOverviewSectionProps> = ({
  summary,
  t,
}) => {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: t("dashboard.orgAdmin.cards.overview.employees.label"),
            value: summary.employeesTotal,
            hint: t("dashboard.orgAdmin.cards.overview.employees.hint", {
              count: summary.employeesActive,
            }),
            accent: "from-primary/20 via-primary/10 to-transparent",
            icon: "👥",
          },
          {
            label: t("dashboard.orgAdmin.cards.overview.courses.label"),
            value: summary.coursesTotal,
            hint: t("dashboard.orgAdmin.cards.overview.courses.hint", {
              count: summary.assignmentsTotal,
            }),
            accent: "from-emerald-400/20 via-emerald-400/10 to-transparent",
            icon: "📚",
          },
          {
            label: t("dashboard.orgAdmin.cards.overview.completed.label"),
            value: summary.completedAssignments,
            hint: t("dashboard.orgAdmin.cards.overview.completed.hint", {
              percent: summary.averageProgress,
            }),
            accent: "from-indigo-400/20 via-indigo-400/10 to-transparent",
            icon: "✅",
          },
          {
            label: t("dashboard.orgAdmin.cards.overview.notCompleted.label"),
            value:
              summary.employeesTotal > 0
                ? `${Math.round((summary.employeesNotCompleted / summary.employeesTotal) * 100)}%`
                : "0%",
            hint: t("dashboard.orgAdmin.cards.overview.notCompleted.hint", {
              notCompleted: summary.employeesNotCompleted,
              total: summary.employeesTotal,
            }),
            accent: "from-amber-400/20 via-amber-400/10 to-transparent",
            icon: "⚠️",
            isWarning: true,
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-xl border-2 p-5 relative overflow-hidden transition-all hover:shadow-lg ${
              card.isWarning
                ? "border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-900/20"
                : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
            }`}
          >
            <div
              className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${card.accent} opacity-60`}
            />
            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                <span className="text-2xl">{card.icon}</span>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {card.value}
                </p>
              </div>
              <p className="text-xs font-semibold uppercase text-gray-600 dark:text-gray-400 tracking-wider mb-2">
                {card.label}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                {card.hint}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DashboardOverviewSection;
