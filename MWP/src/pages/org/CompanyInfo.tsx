import { useState, useEffect, useCallback, useMemo } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfDay,
  isAfter,
} from "date-fns";
import { ru } from "date-fns/locale";
import Card from "@/shared/ui/Card";
import Button from "@/shared/ui/Button";
import Modal, { ModalFooter } from "@/shared/ui/Modal";
import Input from "@/shared/ui/Input";
import Badge from "@/shared/ui/Badge";
import { authService } from "@/lib/authService";
import { useAuthInfo } from "@/hooks/useAuthInfo";
import { useOrganization } from "@/contexts/OrganizationContext";
import {
  getProfiles,
  getAssignments,
  getCoursesList,
  getTrainingEvents,
  getCategoryRecommendations,
  getMarketplaceCategories,
  getRecommendationItems,
  getMarketplaceItemsList,
} from "@/shared/api/backendReads";
import { apiClient } from "@/lib/apiClient";
import { handleApiError } from "@/lib/handleNotImplemented";
import { notify } from "@/lib/notify";

// Все категории безопасности (используются для вычисления статистики и пула добавления)
const SAFETY_CATEGORIES = [
  { id: "fire_safety", name: "Пожарная безопасность", icon: "🔥" },
  { id: "labor_protection", name: "Охрана труда", icon: "🦺" },
  { id: "antiterror", name: "Антитеррор", icon: "🛡️" },
  { id: "sez", name: "СЭЗ", icon: "🏥" },
  { id: "sk", name: "Согласительная комиссия", icon: "⚖️" },
  { id: "bullying", name: "Буллинг", icon: "🚫" },
  { id: "inclusivity", name: "Инклюзивность", icon: "♿" },
  { id: "cybersecurity", name: "Кибербезопасность", icon: "🔒" },
  { id: "paramedic", name: "Парамедика", icon: "🚑" },
  { id: "civil_defense", name: "Гражданская оборона", icon: "🏛️" },
  { id: "anticorruption", name: "Антикор", icon: "💼" },
  { id: "industrial_safety", name: "Промышленная безопасность", icon: "🏭" },
  { id: "electrical_safety", name: "Электро безопасность", icon: "⚡" },
];

// Статичные карточки — всегда отображаются, не удаляются
const STATIC_CATEGORY_IDS = new Set(["fire_safety", "labor_protection", "antiterror"]);

// Ключ для localStorage (будет дополнен org-id)
const DYNAMIC_CATS_STORAGE_KEY = "responsible_dynamic_cats_";

type DynamicCategory = {
  id: string;
  name: string;
  icon: string;
  isCustom?: boolean;
};

type EmployeeRecord = {
  id: string;
  full_name: string | null;
  email: string | null;
  hire_date: string | null;
  created_at: string | null;
};

type ResponsiblePerson = {
  category_id: string;
  category_name: string;
  person_id: string | null;
  person_name: string | null;
  person_email: string | null;
  person_phone: string | null;
  total_employees: number;
  completed_training: number;
  not_completed_training: number;
  completion_percent: number;
};

type Employee = {
  id: string;
  full_name: string | null;
  email: string | null;
};

type CompanyStats = {
  totalEmployees: number;
  totalCourses: number;
  completedTraining: number;
  notCompletedTraining: number;
  completionPercent: number;
  responsiblePersonsCount: number;
};

type CalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  start_at: string;
  end_at: string;
  repeat_annually: boolean;
  course: {
    id: string;
    title: string | null;
  } | null;
  event_type?: string | null;
  status?: string | null;
};

type CalendarOccurrence = {
  event: CalendarEvent;
  start: Date;
  end: Date;
};

type CategoryRecommendation = {
  id: string;
  category_id: string;
  message: string;
  priority: number;
  created_at: string;
  valid_from: string | null;
  valid_to: string | null;
  category: {
    name: string;
  } | null;
  items?: Array<{
    id: string;
    title: string;
    price: number;
    currency: string;
  }>;
};

// Функции для работы с календарём
function cloneWithYear(date: Date, year: number) {
  const cloned = new Date(date.getTime());
  const month = cloned.getMonth();
  cloned.setFullYear(year);
  if (cloned.getMonth() !== month) {
    cloned.setDate(0);
  }
  return cloned;
}

function generateOccurrencesForRange(
  event: CalendarEvent,
  rangeStart: Date,
  rangeEnd: Date
): CalendarOccurrence[] {
  const occurrences: CalendarOccurrence[] = [];
  const originalStart = parseISO(event.start_at);
  const originalEnd = parseISO(event.end_at);

  // Для повторяющихся событий проверяем все годы в диапазоне + 1 год в обе стороны
  // Для обычных событий проверяем только год самого события
  if (event.repeat_annually) {
    const startYear = rangeStart.getFullYear() - 1;
    const endYear = rangeEnd.getFullYear() + 1;

    for (let year = startYear; year <= endYear; year++) {
      const occurrenceStart = cloneWithYear(originalStart, year);
      const occurrenceEnd = cloneWithYear(originalEnd, year);

      // Проверяем, попадает ли событие в диапазон
      if (occurrenceStart <= rangeEnd && occurrenceEnd >= rangeStart) {
        occurrences.push({
          event,
          start: occurrenceStart,
          end: occurrenceEnd,
        });
      }
    }
  } else {
    // Для обычных событий проверяем только если они попадают в диапазон
    if (originalStart <= rangeEnd && originalEnd >= rangeStart) {
      occurrences.push({
        event,
        start: originalStart,
        end: originalEnd,
      });
    }
  }

  return occurrences;
}

// Компонент для отображения дашборда с процентами (donut chart)
function DonutChart({
  percent,
  size = 120,
  darkMode = false,
}: {
  percent: number;
  size?: number;
  darkMode?: boolean;
}) {
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  const normalizedPercent = Math.min(100, Math.max(0, percent));

  return (
    <div className="relative mx-auto donut-chart-inner" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90" preserveAspectRatio="xMidYMid meet">
        {/* Фоновый круг */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth="14"
          fill="none"
          className={
            darkMode ? "text-slate-700" : "text-gray-200 dark:text-gray-700"
          }
        />
        {/* Прогресс */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth="14"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={`transition-all duration-700 ease-out ${
            darkMode ? "text-emerald-400" : "text-emerald-500"
          }`}
        />
      </svg>
      {/* Процент в центре */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center">
          <div
            className={`font-bold ${
              darkMode ? "text-white" : "text-gray-900 dark:text-white"
            }`}
            style={{ fontSize: `${size * 0.15}px` }}
          >
            {Math.round(normalizedPercent)}%
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CompanyInfo() {
  const { loading: authLoading } = useAuthInfo();
  const { currentOrganization, isLoading: orgLoading } = useOrganization();
  const organizationId = currentOrganization?.id ?? null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [companyStats, setCompanyStats] = useState<CompanyStats>({
    totalEmployees: 0,
    totalCourses: 0,
    completedTraining: 0,
    notCompletedTraining: 0,
    completionPercent: 0,
    responsiblePersonsCount: 0,
  });
  const [responsiblePersons, setResponsiblePersons] = useState<
    ResponsiblePerson[]
  >([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [recommendations, setRecommendations] = useState<
    CategoryRecommendation[]
  >([]);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [responsibilityArea, setResponsibilityArea] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [isResetStatsModalOpen, setIsResetStatsModalOpen] = useState(false);
  const [resettingStats, setResettingStats] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    () => new Date()
  );
  const [eventTypeFilter, setEventTypeFilter] = useState<string | null>(null);
  const [hoveredEvent, setHoveredEvent] = useState<CalendarOccurrence | null>(null);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);

  // Динамические категории (добавляются/удаляются пользователем, хранятся в localStorage)
  const [activeDynamicCategories, setActiveDynamicCategories] = useState<DynamicCategory[]>([]);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [customCatName, setCustomCatName] = useState("");
  const [customCatIcon, setCustomCatIcon] = useState("📌");

  const loadCompanyData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const user = await authService.getCurrentUser();

      if (!user) {
        throw new Error("Не авторизован");
      }

      const orgId = organizationId;
      if (!orgId) {
        throw new Error("Организация не найдена");
      }

      // Загружаем всех сотрудников организации
      let employeesData: any[] = [];
      try {
        const profiles = await getProfiles({ organization_id: orgId });
        employeesData = profiles
          .filter((p) => p.role === "employee" || p.role === "org_admin")
          .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? "", "ru"));
      } catch (e) {
        console.error("Ошибка загрузки сотрудников:", e);
        throw new Error("Ошибка загрузки сотрудников");
      }

      const employeeRecords = employeesData as EmployeeRecord[];
      const employeeIds = employeeRecords.map((e) => e.id);

      // Маппинг категорий курсов к категориям безопасности
      const categoryMapping: { [key: string]: string } = {
        "Пожарная безопасность": "fire_safety",
        "Охрана труда": "labor_protection",
        Антитеррор: "antiterror",
        "Санитарно-эпидемиологическая защищенность": "sez",
        СЭЗ: "sez",
        СК: "sk",
        "Согласительная комиссия": "sk",
        Буллинг: "bullying",
        Инклюзивность: "inclusivity",
        "Оснащение для инвалидов ": "inclusivity",
        Кибербезопасность: "cybersecurity",
        Парамедика: "paramedic",
        "Гражданская оборона": "civil_defense",
        Антикор: "anticorruption",
        "Промышленная безопасность": "industrial_safety",
        "Электро безопасность": "electrical_safety",
      };

      // Статистика по категориям
      const categoryStats = new Map<
        string,
        {
          total_employees: Set<string>;
          completed_training: Set<string>;
          not_completed_training: Set<string>;
        }
      >();

      // Инициализируем статистику для всех категорий
      SAFETY_CATEGORIES.forEach((cat) => {
        categoryStats.set(cat.id, {
          total_employees: new Set(),
          completed_training: new Set(),
          not_completed_training: new Set(),
        });
      });

      // Статистика по сотрудникам: для каждого сотрудника считаем назначения
      const employeeAssignmentsMap = new Map<
        string,
        {
          total: number;
          completed: number;
          notCompleted: number;
        }
      >();

      // Инициализируем для всех сотрудников
      employeeIds.forEach((id) => {
        employeeAssignmentsMap.set(id, {
          total: 0,
          completed: 0,
          notCompleted: 0,
        });
      });

      if (employeeIds.length > 0) {
        try {
          const [allAssignments, allCourses] = await Promise.all([
            getAssignments({}),
            getCoursesList({}),
          ]);
          const employeeIdSet = new Set(employeeIds);
          const courseMap = new Map<string, any>(allCourses.map((c: any) => [c.id, c]));
          const assignments = (allAssignments ?? [])
            .filter((a: any) => employeeIdSet.has(a.user_id))
            .map((a: any) => ({
              ...a,
              courses: courseMap.get(a.course_id)
                ? {
                    title: courseMap.get(a.course_id)!.title,
                    category: courseMap.get(a.course_id)!.category,
                  }
                : null,
            }));

          assignments.forEach((assignment: any) => {
            const progress = assignment.progress ?? 0;
            const status = assignment.status?.toLowerCase() ?? "";
            const isCompleted =
              progress >= 100 ||
              status === "completed" ||
              status === "complete" ||
              status === "done";

            // Обновляем статистику по сотруднику
            const employeeStats = employeeAssignmentsMap.get(
              assignment.user_id
            );
            if (employeeStats) {
              employeeStats.total++;
              if (isCompleted) {
                employeeStats.completed++;
              } else {
                employeeStats.notCompleted++;
              }
            }

            // Определяем категорию курса
            const courseCategory = assignment.courses?.category || null;
            let mappedCategoryId: string | null = null;

            if (courseCategory) {
              // Ищем точное совпадение
              mappedCategoryId = categoryMapping[courseCategory] || null;

              // Если не нашли, ищем частичное совпадение
              if (!mappedCategoryId) {
                const categoryLower = courseCategory.toLowerCase();
                for (const [key, value] of Object.entries(categoryMapping)) {
                  if (
                    categoryLower.includes(key.toLowerCase()) ||
                    key.toLowerCase().includes(categoryLower)
                  ) {
                    mappedCategoryId = value;
                    break;
                  }
                }
              }
            }

            // Статистика по категориям
            if (mappedCategoryId && categoryStats.has(mappedCategoryId)) {
              const stats = categoryStats.get(mappedCategoryId)!;
              stats.total_employees.add(assignment.user_id);
              if (isCompleted) {
                stats.completed_training.add(assignment.user_id);
              } else {
                stats.not_completed_training.add(assignment.user_id);
              }
            }
          });
        } catch (err) {
          console.error("Ошибка загрузки назначений:", err);
        }
      }

      // Подсчитываем статистику компании по сотрудникам
      // Примечание: статистика теперь считается на основе курсов, а не сотрудников

      // Считаем сотрудников, которые завершили ВСЕ свои назначения
      let completedTraining = 0; // Сотрудники, у которых все назначения завершены
      let notCompletedTraining = 0; // Сотрудники, у которых есть хотя бы одно незавершенное назначение или нет назначений

      // Проходим по всем сотрудникам организации
      employeeIds.forEach((employeeId) => {
        const stats = employeeAssignmentsMap.get(employeeId) || {
          total: 0,
          completed: 0,
          notCompleted: 0,
        };

        if (stats.total === 0) {
          // У сотрудника нет назначений - считаем как не прошедшим
          notCompletedTraining++;
        } else if (stats.notCompleted === 0 && stats.completed > 0) {
          // Все назначения завершены
          completedTraining++;
        } else {
          // Есть незавершенные назначения
          notCompletedTraining++;
        }
      });

      // Процент прохождения считаем по сотрудникам
      // Процент = (Сотрудники, прошедшие обучение / Всего сотрудников) * 100
      // Примечание: процент теперь вычисляется на основе курсов, а не сотрудников

      // Загружаем всех сотрудников организации для назначения ответственных
      // Исключаем только текущего пользователя (org-admin, который открывает модальное окно)
      if (!orgId) {
        console.error("Organization ID не установлен");
        setEmployees([]);
      } else {
        let allEmployeesInOrg: any[] | null = null;
        try {
          const profiles = await getProfiles({ organization_id: orgId });
          allEmployeesInOrg = profiles
            .filter((p: any) => p.id !== user.id)
            .sort((a: any, b: any) =>
              (a.full_name ?? "").localeCompare(b.full_name ?? "", "ru")
            );
        } catch (employeesForResponsibleError: any) {
          console.error(
            "Ошибка загрузки сотрудников для назначения:",
            employeesForResponsibleError
          );
          setEmployees([]);
        }

        if (allEmployeesInOrg !== null) {
          // Сотрудники уже отфильтрованы на уровне запроса (neq('id', user.id))
          const employeesForResponsible = allEmployeesInOrg || [];

          // Логируем для отладки
          console.log(
            "Всего сотрудников в организации (исключая текущего пользователя):",
            employeesForResponsible.length
          );
          console.log(
            "Загружено сотрудников для назначения:",
            employeesForResponsible.length
          );
          console.log("ID текущего пользователя (исключается):", user.id);
          console.log("Organization ID:", orgId);
          if (allEmployeesInOrg && allEmployeesInOrg.length > 0) {
            console.log(
              "Примеры сотрудников:",
              allEmployeesInOrg.slice(0, 3).map((e: any) => ({
                id: e.id,
                name: e.full_name,
                email: e.email,
                role: e.role,
              }))
            );
          }

          setEmployees(employeesForResponsible as Employee[]);
        }
      }

      // Загружаем ответственных лиц по категориям из БД
      // Используем поле responsibility_area для хранения category_id
      let responsiblePersonsFromDb: any[] | null = null;
      try {
        const profiles = await getProfiles({ organization_id: orgId });
        responsiblePersonsFromDb = profiles.filter(
          (p: any) =>
            (p.role === "employee" || p.role === "org_admin") &&
            p.responsibility_area != null
        );
      } catch (e) {
        console.error("Ошибка загрузки ответственных лиц:", e);
      }

      // Создаем мапу ответственных лиц по категориям
      const responsibleMap = new Map<
        string,
        {
          person_id: string;
          person_name: string | null;
          person_email: string | null;
          person_phone: string | null;
        }
      >();

      if (responsiblePersonsFromDb) {
        responsiblePersonsFromDb.forEach((person: any) => {
          const responsibilityArea = person.responsibility_area;
          if (responsibilityArea) {
            // Извлекаем category_id (может быть в формате "category_id" или "category_id:area")
            const categoryId = responsibilityArea.includes(":")
              ? responsibilityArea.split(":")[0]
              : responsibilityArea;
            if (categoryId) {
              responsibleMap.set(categoryId, {
                person_id: person.id,
                person_name: person.full_name,
                person_email: person.email,
                person_phone: null, // Поле phone не существует в таблице profiles
              });
            }
          }
        });
      }

      // Формируем данные ответственных лиц по категориям
      const responsiblePersonsData: ResponsiblePerson[] = SAFETY_CATEGORIES.map(
        (category) => {
          const stats = categoryStats.get(category.id) || {
            total_employees: new Set<string>(),
            completed_training: new Set<string>(),
            not_completed_training: new Set<string>(),
          };

          // Для категории считаем только сотрудников, у которых есть назначения по этой категории
          const total = stats.total_employees.size;
          const completed = stats.completed_training.size;
          const notCompleted = stats.not_completed_training.size;
          const completionPercent =
            total > 0 ? Math.round((completed / total) * 100) : 0;

          const responsible = responsibleMap.get(category.id);

          return {
            category_id: category.id,
            category_name: category.name,
            person_id: responsible?.person_id || null,
            person_name: responsible?.person_name || null,
            person_email: responsible?.person_email || null,
            person_phone: responsible?.person_phone || null,
            total_employees: total,
            completed_training: completed,
            not_completed_training: notCompleted,
            completion_percent: completionPercent,
          };
        }
      );

      setResponsiblePersons(responsiblePersonsData);

      // Подсчитываем количество ответственных лиц (тех, у кого назначено хотя бы одно ответственное лицо)
      // TODO: В реальном приложении здесь будет запрос к таблице responsible_persons
      // Пока считаем количество категорий, где есть ответственные лица
      const responsiblePersonsCount = responsiblePersonsData.filter(
        (p) => p.person_name !== null
      ).length;

      // Подсчитываем статистику по всем доступным курсам в организации
      // Используем ту же логику, что и в Dashboard.tsx
      let totalCourses = 0;
      let completedCourses = 0;
      let notCompletedCourses = 0;
      let coursesToCheck: string[] = [];

      if (orgId) {
        // TODO(backend): нет эндпоинта organization_courses — используем все опубликованные курсы
        try {
          const allPublishedCourses = await getCoursesList({});
          coursesToCheck = (allPublishedCourses ?? [])
            .filter((c: any) => c.status === "published")
            .map((c: any) => c.id);
        } catch (publishedError) {
          console.error("Ошибка загрузки опубликованных курсов:", publishedError);
        }

        totalCourses = coursesToCheck.length;

        // Для каждого курса проверяем, есть ли хотя бы одно завершенное назначение
        if (totalCourses > 0 && employeeIds.length > 0) {
          let allAssignments: any[] | null = null;
          try {
            const all = await getAssignments({});
            const employeeIdSet = new Set(employeeIds);
            const courseIdSet = new Set(coursesToCheck);
            allAssignments = (all ?? []).filter(
              (a: any) => employeeIdSet.has(a.user_id) && courseIdSet.has(a.course_id)
            );
          } catch (e) {
            console.error("Ошибка загрузки назначений по курсам:", e);
          }

          if (allAssignments) {
            // Группируем назначения по курсам
            const coursesCompletionMap = new Map<string, boolean>();

            allAssignments.forEach((a: any) => {
              const courseId = a.course_id;
              if (!courseId) return;

              const progress = a.progress ?? 0;
              const status = a.status?.toLowerCase() ?? "";
              const isCompleted =
                progress >= 100 ||
                status === "completed" ||
                status === "complete" ||
                status === "done";

              // Если курс еще не был помечен как завершенный, проверяем текущее назначение
              if (!coursesCompletionMap.has(courseId)) {
                coursesCompletionMap.set(courseId, isCompleted);
              } else {
                // Если уже есть завершенное назначение для этого курса, оставляем true
                if (isCompleted) {
                  coursesCompletionMap.set(courseId, true);
                }
              }
            });

            // Считаем завершенные курсы (те, у которых есть хотя бы одно завершенное назначение)
            coursesCompletionMap.forEach((hasCompleted) => {
              if (hasCompleted) {
                completedCourses++;
              }
            });

            // Не завершенные = всего курсов - завершенные
            notCompletedCourses = totalCourses - completedCourses;
          } else {
            // Если нет назначений, все курсы не завершены
            notCompletedCourses = totalCourses;
          }
        } else {
          // Если нет курсов или сотрудников, все курсы не завершены
          notCompletedCourses = totalCourses;
        }
      }

      // Логируем для отладки
      console.log("Статистика курсов:", {
        totalCourses,
        completedCourses,
        notCompletedCourses,
        orgId,
        employeeIdsCount: employeeIds.length,
        coursesToCheckCount: coursesToCheck.length,
      });

      // Вычисляем общий процент прохождения на основе курсов
      const overallCompletionPercent =
        totalCourses > 0
          ? Math.round((completedCourses / totalCourses) * 100)
          : 0;

      // Используем статистику по курсам для общего блока
      // Используем ту же логику, что и на панели управления (Dashboard)
      setCompanyStats({
        totalEmployees: employeeRecords.length, // Всего сотрудников в организации (employee + org_admin)
        totalCourses: totalCourses, // Всего доступных курсов (как в Dashboard)
        completedTraining: completedCourses, // Количество завершенных курсов
        notCompletedTraining: notCompletedCourses, // Количество не завершенных курсов
        completionPercent: overallCompletionPercent, // Общий процент на основе курсов
        responsiblePersonsCount,
      });

      // Загружаем рекомендации для категорий с товарами
      try {
        const [recsRaw, marketplaceCats, recItems, marketplaceItems] = await Promise.all([
          getCategoryRecommendations({}),
          getMarketplaceCategories({}),
          getRecommendationItems({}),
          getMarketplaceItemsList({}),
        ]);

        const catNameMap = new Map<string, string>(
          (marketplaceCats ?? []).map((c: any) => [c.id, c.name])
        );
        const itemMap = new Map<string, any>(
          (marketplaceItems ?? []).map((i: any) => [
            i.id,
            { id: i.id, title: i.title, price: i.price, currency: i.currency },
          ])
        );
        const recItemsByRec = new Map<string, any[]>();
        (recItems ?? []).forEach((ri: any) => {
          const item = itemMap.get(ri.item_id);
          if (!item) return;
          const arr = recItemsByRec.get(ri.recommendation_id) ?? [];
          arr.push(item);
          recItemsByRec.set(ri.recommendation_id, arr);
        });

        const activeRecs = (recsRaw ?? [])
          .filter((r: any) => r.status === "active")
          .sort((a: any, b: any) => {
            const p = (b.priority ?? 0) - (a.priority ?? 0);
            if (p !== 0) return p;
            return (
              new Date(b.created_at ?? 0).getTime() -
              new Date(a.created_at ?? 0).getTime()
            );
          });

        const processedRecommendations = activeRecs.map((rec: any) => ({
          ...rec,
          category: catNameMap.has(rec.category_id)
            ? { name: catNameMap.get(rec.category_id) }
            : null,
          items: recItemsByRec.get(rec.id) ?? [],
        })) as CategoryRecommendation[];
        setRecommendations(processedRecommendations);
      } catch (recommendationsError) {
        console.warn("Ошибка загрузки рекомендаций:", recommendationsError);
      }

      // Загружаем события календаря
      await loadCalendarEvents(orgId);
    } catch (err) {
      console.error("Ошибка загрузки данных компании:", err);
      setError(err instanceof Error ? err.message : "Ошибка загрузки данных");
      setRecommendations([]);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    if (!authLoading && !orgLoading) {
      loadCompanyData();
    }
  }, [authLoading, orgLoading, loadCompanyData]);

  // Загружаем динамические категории из localStorage когда известен org-id
  useEffect(() => {
    if (!organizationId) return;
    const stored = localStorage.getItem(DYNAMIC_CATS_STORAGE_KEY + organizationId);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          // Обратная совместимость: старый формат был string[]
          if (typeof parsed[0] === "string") {
            const migrated: DynamicCategory[] = (parsed as string[])
              .map((id) => SAFETY_CATEGORIES.find((c) => c.id === id))
              .filter(Boolean) as DynamicCategory[];
            setActiveDynamicCategories(migrated);
          } else {
            setActiveDynamicCategories(parsed as DynamicCategory[]);
          }
        }
      } catch {
        // невалидный JSON — игнорируем
      }
    }
  }, [organizationId]);

  function saveDynamicCategories(cats: DynamicCategory[]) {
    if (organizationId) {
      localStorage.setItem(DYNAMIC_CATS_STORAGE_KEY + organizationId, JSON.stringify(cats));
    }
  }

  function addDynamicCategory(cat: DynamicCategory) {
    if (STATIC_CATEGORY_IDS.has(cat.id)) return;
    setActiveDynamicCategories((prev) => {
      if (prev.some((c) => c.id === cat.id)) return prev;
      const next = [...prev, cat];
      saveDynamicCategories(next);
      return next;
    });
    setIsAddCategoryModalOpen(false);
    setCustomCatName("");
    setCustomCatIcon("📌");
  }

  function removeDynamicCategory(categoryId: string) {
    setActiveDynamicCategories((prev) => {
      const next = prev.filter((c) => c.id !== categoryId);
      saveDynamicCategories(next);
      return next;
    });
  }

  async function loadCalendarEvents(orgId: string) {
    try {
      // Загружаем все события организации, включая повторяющиеся
      let data: any[] = [];
      try {
        const [events, courses] = await Promise.all([
          getTrainingEvents({ organization_id: orgId }),
          getCoursesList({}),
        ]);
        const courseMap = new Map<string, any>(courses.map((c: any) => [c.id, c]));
        data = (events ?? [])
          .slice()
          .sort(
            (a: any, b: any) =>
              new Date(a.start_at ?? 0).getTime() - new Date(b.start_at ?? 0).getTime()
          )
          .map((e: any) => ({
            ...e,
            course: e.course_id && courseMap.has(e.course_id)
              ? { id: e.course_id, title: courseMap.get(e.course_id)!.title }
              : null,
          }));
      } catch (eventsError) {
        console.error("Ошибка загрузки событий календаря:", eventsError);
        setCalendarEvents([]);
        return;
      }

      const normalized = (data || []).map((event: any) => ({
        id: event.id,
        title: event.title,
        description: event.description,
        location: event.location,
        start_at: event.start_at,
        end_at: event.end_at,
        repeat_annually: Boolean(event.repeat_annually),
        event_type: event.event_type || null,
        status: event.status || null,
        course: Array.isArray(event.course) ? event.course[0] : event.course,
      }));

      setCalendarEvents(normalized);
    } catch (err) {
      console.error("Ошибка загрузки событий:", err);
      setCalendarEvents([]);
    }
  }

  // Функция сброса статистики
  // Вычисляемые значения для календаря
  const calendarRangeStart = useMemo(
    () => startOfWeek(startOfMonth(calendarDate), { locale: ru }),
    [calendarDate]
  );
  const calendarRangeEnd = useMemo(
    () => endOfWeek(endOfMonth(calendarDate), { locale: ru }),
    [calendarDate]
  );

  const monthDays = useMemo(() => {
    return eachDayOfInterval({
      start: calendarRangeStart,
      end: calendarRangeEnd,
    });
  }, [calendarRangeStart, calendarRangeEnd]);

  const calendarOccurrences = useMemo(() => {
    const list: CalendarOccurrence[] = [];
    const filteredEvents = eventTypeFilter
      ? calendarEvents.filter((e) => e.event_type === eventTypeFilter)
      : calendarEvents;
    filteredEvents.forEach((event) => {
      list.push(
        ...generateOccurrencesForRange(
          event,
          calendarRangeStart,
          calendarRangeEnd
        )
      );
    });
    return list;
  }, [calendarEvents, calendarRangeStart, calendarRangeEnd, eventTypeFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, CalendarOccurrence[]>();
    calendarOccurrences.forEach((occurrence) => {
      const key = format(occurrence.start, "yyyy-MM-dd");
      const arr = map.get(key) ?? [];
      arr.push(occurrence);
      arr.sort((a, b) => a.start.getTime() - b.start.getTime());
      map.set(key, arr);
    });
    return map;
  }, [calendarOccurrences]);

  const selectedDateEvents = useMemo(() => {
    if (!selectedDate) return [];
    const key = format(selectedDate, "yyyy-MM-dd");
    return groupedByDate.get(key) || [];
  }, [selectedDate, groupedByDate]);

  const calendarKPIs = useMemo(() => {
    const now = startOfDay(new Date());
    const upcoming = calendarOccurrences.filter((occ) =>
      isAfter(occ.start, now)
    ).length;
    const today = calendarOccurrences.filter((occ) =>
      isSameDay(occ.start, now)
    ).length;
    const total = calendarOccurrences.length;

    // Подсчёт перегрузок (даты с более чем 3 событиями одновременно)
    const overloadedDates = new Set<string>();
    groupedByDate.forEach((events, dateKey) => {
      // Группируем события по времени начала для поиска пересечений
      const timeSlots = new Map<string, number>();
      events.forEach((occ) => {
        const timeKey = format(occ.start, "HH:mm");
        timeSlots.set(timeKey, (timeSlots.get(timeKey) || 0) + 1);
      });
      // Если в одном временном слоте больше 2 событий - это перегрузка
      if (Array.from(timeSlots.values()).some((count) => count > 2)) {
        overloadedDates.add(dateKey);
      }
    });

    return { upcoming, today, total, overloaded: overloadedDates.size };
  }, [calendarOccurrences, groupedByDate]);

  const nextEvent = useMemo(() => {
    const now = new Date();
    const upcoming = calendarOccurrences
      .filter((occ) => isAfter(occ.start, now))
      .sort((a, b) => a.start.getTime() - b.start.getTime())[0];

    if (!upcoming) return null;

    const hoursUntil = Math.round(
      (upcoming.start.getTime() - now.getTime()) / (1000 * 60 * 60)
    );
    return { occurrence: upcoming, hoursUntil };
  }, [calendarOccurrences]);

  async function handleResetStats() {
    if (!organizationId) {
      notify.error("Организация не найдена");
      return;
    }

    if (
      !confirm(
        "Вы уверены, что хотите сбросить всю статистику прохождения обучения? Все прогрессы будут обнулены, и статистика начнет считаться заново."
      )
    ) {
      return;
    }

    setResettingStats(true);
    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error("Не авторизован");
      }

      // Получаем всех сотрудников организации
      const profiles = await getProfiles({ organization_id: organizationId });
      const employeeIds = profiles
        .filter((p: any) => p.role === "employee" || p.role === "org_admin")
        .map((p: any) => p.id);

      if (employeeIds.length === 0) {
        notify.warn("В организации нет сотрудников");
        return;
      }

      await apiClient.patch("/functions/v1/assignments/bulk-reset", {
        user_ids: employeeIds,
        progress: 0,
        status: "assigned",
      });

      notify.success("Статистика успешно сброшена. Все прогрессы обнулены.");
      await loadCompanyData();
      setIsResetStatsModalOpen(false);
    } catch (err: any) {
      handleApiError(err, "Ошибка сброса статистики");
    } finally {
      setResettingStats(false);
    }
  }

  async function handleAssignResponsible(categoryId: string) {
    setSelectedCategoryId(categoryId);
    const category = responsiblePersons.find(
      (p) => p.category_id === categoryId
    );
    setSelectedPersonId(category?.person_id || null);
    setIsAssignModalOpen(true);

    // Перезагружаем сотрудников при открытии модального окна
    setLoadingEmployees(true);

    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        console.error("❌ Пользователь не авторизован");
        setEmployees([]);
        setLoadingEmployees(false);
        return;
      }

      console.log("🔍 Начинаем загрузку сотрудников...");
      console.log("👤 ID текущего пользователя:", user.id);

      if (!organizationId) {
        setEmployees([]);
        setLoadingEmployees(false);
        return;
      }

      const currentOrgId = organizationId;
      console.log("🏢 Organization ID:", currentOrgId);

      // Пробуем загрузить ВСЕХ сотрудников организации
      console.log("📥 Загрузка всех сотрудников организации...");

      // Загружаем ВСЕХ сотрудников организации (без фильтра по id)
      let allEmployeesInOrg: any[] = [];
      try {
        allEmployeesInOrg = await getProfiles({ organization_id: currentOrgId });
        console.log("📊 Результат загрузки:", {
          count: allEmployeesInOrg.length,
          sample: allEmployeesInOrg.slice(0, 3),
        });
      } catch (employeesError: any) {
        handleApiError(employeesError, "Ошибка загрузки сотрудников");
        setEmployees([]);
        return;
      }

      {
        // Фильтруем на клиенте, исключая текущего пользователя
        const employeesForResponsible = (allEmployeesInOrg || []).filter(
          (emp: any) => emp.id !== user.id
        );

        console.log(
          "✅ Успешно загружено сотрудников:",
          employeesForResponsible.length
        );
        console.log(
          "📊 Всего сотрудников в организации:",
          allEmployeesInOrg?.length || 0
        );
        console.log("👤 Исключено (текущий пользователь):", user.id);
        console.log(
          "📋 Список всех сотрудников:",
          allEmployeesInOrg?.map((e: any) => ({
            id: e.id,
            name: e.full_name || "Без имени",
            email: e.email || "Без email",
            role: e.role,
            org_id: e.organization_id,
          }))
        );

        if (
          employeesForResponsible.length === 0 &&
          allEmployeesInOrg.length > 0
        ) {
          console.warn(
            "⚠️ Все сотрудники были исключены (возможно, вы единственный сотрудник)"
          );
        }

        setEmployees(employeesForResponsible as Employee[]);
      }
    } catch (err) {
      console.error("❌ Критическая ошибка при загрузке сотрудников:", err);
      setEmployees([]);
    } finally {
      setLoadingEmployees(false);
    }

    // Извлекаем область ответственности из responsibility_area, если она есть
    let area = "";
    if (category?.person_id && organizationId) {
      try {
        const profiles = await getProfiles({ organization_id: organizationId });
        const personData = profiles.find((p: any) => p.id === category.person_id) || null;

        if (personData?.responsibility_area) {
          const responsibilityArea = personData.responsibility_area;
          // Если формат "category_id:area", извлекаем area
          if (
            responsibilityArea.includes(":") &&
            responsibilityArea.startsWith(`${categoryId}:`)
          ) {
            area = responsibilityArea.split(":").slice(1).join(":");
          }
        }
      } catch (err) {
        console.error("Ошибка загрузки области ответственности:", err);
      }
    }
    setResponsibilityArea(area);
    setIsAssignModalOpen(true);
  }

  async function handleSaveResponsible() {
    if (!selectedCategoryId || !organizationId) return;

    setSaving(true);
    try {
      // Сначала очищаем предыдущее назначение этой категории у всех сотрудников
      const profiles = await getProfiles({ organization_id: organizationId });
      const currentResponsible = profiles
        .filter((p: any) => p.responsibility_area != null)
        .slice(0, 100);

      if (currentResponsible.length > 0) {
        const toClear = currentResponsible.filter((p: any) => {
          const area = p.responsibility_area;
          return (
            (area === selectedCategoryId ||
              area?.startsWith(`${selectedCategoryId}:`)) &&
            (!selectedPersonId || p.id !== selectedPersonId)
          );
        });

        if (toClear.length > 0) {
          try {
            await apiClient.patch("/functions/v1/profiles/bulk-update", {
              profile_ids: toClear.map((p: any) => p.id),
              responsibility_area: "",
            });
          } catch (clearError) {
            console.error("Ошибка очистки предыдущего назначения:", clearError);
          }
        }
      }

      if (selectedPersonId) {
        const responsibilityValue = responsibilityArea.trim()
          ? `${selectedCategoryId}:${responsibilityArea.trim()}`
          : selectedCategoryId;

        await apiClient.patch(`/functions/v1/profiles/${selectedPersonId}`, {
          responsibility_area: responsibilityValue,
        });
      } else {
        const toClear = currentResponsible.filter((p: any) => {
          const area = p.responsibility_area;
          return (
            area === selectedCategoryId ||
            area?.startsWith(`${selectedCategoryId}:`)
          );
        });

        if (toClear.length > 0) {
          await apiClient.patch("/functions/v1/profiles/bulk-update", {
            profile_ids: toClear.map((p: any) => p.id),
            responsibility_area: "",
          });
        }
      }

      setIsAssignModalOpen(false);
      setSelectedCategoryId(null);
      setSelectedPersonId(null);
      setResponsibilityArea("");
      await loadCompanyData();
    } catch (err) {
      handleApiError(err, "Ошибка назначения ответственного лица");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      <div className="mb-8">
        <h1 className="h2 mb-2">О компании</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Общая информация и статистика по обучению сотрудников
        </p>
      </div>

      {error && (
        <Card
          padding="md"
          className="mb-8 border border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300 dark:bg-red-900/10"
        >
          <p className="font-medium">Ошибка: {error}</p>
          <button
            type="button"
            className="mt-3 inline-flex items-center text-sm text-red-600 underline underline-offset-2 dark:text-red-300"
            onClick={loadCompanyData}
          >
            Попробовать снова
          </button>
        </Card>
      )}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse rounded-lg border border-gray-200/40 dark:border-gray-700/40 p-6"
            >
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/5 mb-4" />
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Верхняя секция: Две карточки в ряд */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card padding="lg" className="relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent opacity-80" />
              <div className="relative">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <svg
                      className="w-6 h-6 text-white"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                      />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">
                      Всего сотрудников
                    </p>
                    <p className="text-4xl font-semibold text-gray-900 dark:text-white">
                      {companyStats.totalEmployees}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                      Всего в организации
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            <Card padding="lg" className="relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-yellow-300/25 via-yellow-200/15 to-yellow-100/10" />
              <div className="relative">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-yellow-400/30 to-yellow-300/20 flex items-center justify-center flex-shrink-0 relative">
                    <svg
                      className="w-6 h-6 text-white"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                    <svg
                      className="w-3 h-3 text-white absolute bottom-0 right-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={3}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">
                      Ответственных лиц
                    </p>
                    <p className="text-4xl font-semibold text-gray-900 dark:text-white">
                      {companyStats.responsiblePersonsCount}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                      Назначено ответственных лиц
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Дашборд + Календарь — идеальная высота: 600px */}
          <div className="grid grid-cols-1 lg:grid-cols-[65%_35%] gap-6">
            {/* Левая — Дашборд (увеличенная высота для красоты) */}
            <Card
              padding="md"
              className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 flex flex-col"
            >
              <div className="flex flex-col h-full justify-between">
                {/* Заголовок */}
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-sm font-medium text-white/90 uppercase tracking-wider">
                    Общий процент прохождения обучения
                  </h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsResetStatsModalOpen(true)}
                    className="text-white/70 hover:text-white hover:bg-white/10 border border-white/20"
                  >
                    <svg
                      className="w-4 h-4 mr-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                    Сбросить
                  </Button>
                </div>

                {/* Большой донат */}
                <div className="flex items-center justify-center py-6">
                  <DonutChart percent={companyStats.completionPercent} size={240} darkMode={true} />
                </div>

                {/* Нижняя статистика — теперь с воздухом и шикарно смотрится */}
                <div className="grid grid-cols-3 gap-8 pt-6 pb-4 border-t border-white/10 text-center">
                  <div>
                    <p className="text-3xl font-bold text-white leading-tight">
                      {companyStats.totalCourses}
                    </p>
                    <p className="text-sm text-white/70 mt-2 uppercase tracking-wider">
                      Всего курсов
                    </p>
                  </div>
                  <div>
                    <p className="text-3xl font-bold text-emerald-400 leading-tight">
                      {companyStats.completedTraining}
                    </p>
                    <p className="text-sm text-white/70 mt-2 uppercase tracking-wider">
                      Прошли
                    </p>
                  </div>
                  <div>
                    <p className="text-3xl font-bold text-amber-400 leading-tight">
                      {companyStats.notCompletedTraining}
                    </p>
                    <p className="text-sm text-white/70 mt-2 uppercase tracking-wider">
                      Не прошли
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Правая — Календарь (та же высота 600px) */}
            <Card
              padding="md"
              className="bg-[#0E1626] border-slate-700"
            >
              <div className="flex flex-col h-full">
                {/* Заголовок */}
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-medium text-white/90 uppercase tracking-wider">
                    Календарь мероприятий
                  </h3>
                  <button className="text-xs text-white/70 hover:text-white flex items-center gap-1">
                    Смотреть всё
                    <svg
                      className="w-3 h-3"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                </div>

                {/* KPI — чуть крупнее и красивее */}
                <div className="grid grid-cols-3 gap-3 mb-5 text-center">
                  <div className="bg-gradient-to-br from-[#5CA7FF]/20 to-[#5CA7FF]/10 rounded-xl p-3 border border-[#5CA7FF]/30">
                    <p className="text-2xl font-bold text-[#5CA7FF]">
                      {calendarKPIs.total}
                    </p>
                    <p className="text-xs text-white/70 mt-1">Всего</p>
                  </div>
                  <div className="bg-gradient-to-br from-emerald-500/20 to-emerald-500/10 rounded-xl p-3 border border-emerald-500/30">
                    <p className="text-2xl font-bold text-emerald-400">
                      {calendarKPIs.today}
                    </p>
                    <p className="text-xs text-white/70 mt-1">Сегодня</p>
                  </div>
                  <div className="bg-gradient-to-br from-amber-500/20 to-amber-500/10 rounded-xl p-3 border border-amber-500/30">
                    <p className="text-2xl font-bold text-amber-400">
                      {calendarKPIs.upcoming}
                    </p>
                    <p className="text-xs text-white/70 mt-1">Предстоит</p>
                  </div>
                </div>

                {/* Навигация */}
                <div className="flex items-center justify-between mb-4">
                  <button
                    onClick={() => setCalendarDate(addMonths(calendarDate, -1))}
                    className="p-2 hover:bg-white/10 rounded-lg"
                  >
                    <svg
                      className="w-5 h-5 text-white/70"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                  </button>
                  <h4 className="text-lg font-semibold text-white">
                    {format(calendarDate, "LLLL yyyy", { locale: ru })}
                  </h4>
                  <button
                    onClick={() => setCalendarDate(addMonths(calendarDate, 1))}
                    className="p-2 hover:bg-white/10 rounded-lg"
                  >
                    <svg
                      className="w-5 h-5 text-white/70"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                </div>

                {/* Календарь */}
                <div className="flex-1 mb-4">
                  <div className="grid grid-cols-7 gap-1 text-xs text-white/60 text-center mb-2 font-medium">
                    {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
                      <div key={d}>{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 text-sm">
                    {monthDays.map((date) => {
                      const isCurrentMonth = isSameMonth(date, calendarDate);
                      const isSelected =
                        selectedDate && isSameDay(date, selectedDate);
                      const dateKey = format(date, "yyyy-MM-dd");
                      const dayEvents = groupedByDate.get(dateKey) || [];
                      const hasEvents = dayEvents.length > 0;

                      return (
                        <button
                          key={date.toISOString()}
                          onClick={() => {
                            setSelectedDate(date);
                            if (dayEvents.length > 0) {
                              setHoveredEvent(dayEvents[0]);
                              setIsEventModalOpen(true);
                            }
                          }}
                          className={`
                  aspect-square rounded-xl flex flex-col items-center justify-center transition-all
                  ${!isCurrentMonth ? "text-white/30" : "text-white"}
                  ${
                    isSelected
                      ? "bg-orange-500 text-white font-bold shadow-lg"
                      : hasEvents
                      ? "bg-white/10 hover:bg-white/20"
                      : "hover:bg-white/5"
                  }
                `}
                        >
                          <span className="text-lg">{format(date, "d")}</span>
                          {hasEvents && (
                            <div className="flex gap-1 mt-1">
                              {dayEvents.slice(0, 3).map((_, i) => (
                                <div
                                  key={i}
                                  className="w-1.5 h-1.5 bg-cyan-400 rounded-full"
                                />
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>
            </Card>
          </div>

          {/* Рекомендации по категориям */}
          {recommendations.length > 0 && (
            <div className="space-y-3">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                  💡 Актуальные рекомендации
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Рекомендации по категориям безопасности и актуальным товарам
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {recommendations.map((rec) => (
                  <Card
                    key={rec.id}
                    padding="md"
                    className="border-l-4 border-l-primary bg-primary/5 dark:bg-primary/10"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-sm">
                        💡
                      </div>
                      <div className="flex-1">
                        {rec.category && (
                          <Badge variant="info" size="sm" className="mb-2">
                            {rec.category.name}
                          </Badge>
                        )}
                        <p className="text-sm text-gray-900 dark:text-white leading-relaxed">
                          {rec.message}
                        </p>

                        {/* Отображение связанных товаров */}
                        {rec.items && rec.items.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                            <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                              📦 Актуальные товары:
                            </p>
                            <div className="space-y-1">
                              {rec.items.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center justify-between text-xs bg-white dark:bg-gray-800 rounded px-2 py-1"
                                >
                                  <span className="text-gray-900 dark:text-white">
                                    {item.title}
                                  </span>
                                  <span className="text-gray-500 dark:text-gray-400 font-medium">
                                    {item.price} {item.currency}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                          {new Date(rec.created_at).toLocaleDateString(
                            "ru-RU",
                            {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            }
                          )}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Назначение ответственных лиц */}
          <div className="space-y-3 mt-8">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                👤 Назначение ответственных лиц
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Управление ответственными лицами по категориям безопасности
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[
                // Статичные и предустановленные динамические (с реальной статистикой)
                ...responsiblePersons.filter(
                  (rp) =>
                    STATIC_CATEGORY_IDS.has(rp.category_id) ||
                    activeDynamicCategories.some(
                      (dc) => dc.id === rp.category_id && !dc.isCustom
                    )
                ),
                // Кастомные категории — стаб с нулевой статистикой
                ...activeDynamicCategories
                  .filter((dc) => dc.isCustom)
                  .map(
                    (dc): ResponsiblePerson => ({
                      category_id: dc.id,
                      category_name: dc.name,
                      person_id: null,
                      person_name: null,
                      person_email: null,
                      person_phone: null,
                      total_employees: 0,
                      completed_training: 0,
                      not_completed_training: 0,
                      completion_percent: 0,
                    })
                  ),
              ].map((responsible) => {
                  const predefined = SAFETY_CATEGORIES.find(
                    (c) => c.id === responsible.category_id
                  );
                  const dynamic = activeDynamicCategories.find(
                    (dc) => dc.id === responsible.category_id
                  );
                  const icon = predefined?.icon ?? dynamic?.icon ?? "📋";
                  const hasResponsible = responsible.person_id !== null;
                  const isStatic = STATIC_CATEGORY_IDS.has(responsible.category_id);

                  return (
                    <Card
                      key={responsible.category_id}
                      padding="lg"
                      className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 dark:border-slate-700 relative"
                    >
                      {/* Кнопка удаления для динамических карточек */}
                      {!isStatic && (
                        <button
                          onClick={() => removeDynamicCategory(responsible.category_id)}
                          className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-full bg-slate-700 hover:bg-red-600 text-gray-400 hover:text-white transition-colors text-xs font-bold"
                          title="Удалить категорию"
                        >
                          ✕
                        </button>
                      )}

                      <div className="flex flex-col gap-4">
                        {/* Заголовок категории */}
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{icon}</span>
                          <h3 className="text-lg font-bold text-white">
                            {responsible.category_name}
                          </h3>
                        </div>

                        {/* Поле ответственного лица */}
                        <div className="bg-slate-700/50 dark:bg-slate-700/50 rounded-lg p-3 border border-slate-600 dark:border-slate-600">
                          <p className="text-sm text-gray-300 dark:text-gray-300">
                            {hasResponsible
                              ? responsible.person_name || "Не указано"
                              : "Не назначено"}
                          </p>
                        </div>

                        {/* Ссылка на назначение */}
                        <button
                          onClick={() => handleAssignResponsible(responsible.category_id)}
                          className="text-sm text-white hover:text-primary transition-colors text-left"
                        >
                          Назначить ответственного
                        </button>

                        {/* Круговой индикатор прогресса */}
                        <div className="flex items-center justify-center py-4">
                          <DonutChart
                            percent={responsible.completion_percent}
                            size={180}
                            darkMode={true}
                          />
                        </div>

                        {/* Статистика по обучению */}
                        <div className="space-y-2 pt-2 border-t border-slate-700 dark:border-slate-700">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-300 dark:text-gray-300">
                              Всего сотрудников:
                            </span>
                            <span className="font-semibold text-white">
                              {responsible.total_employees}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-300 dark:text-gray-300">
                              Прошли обучение:
                            </span>
                            <span className="font-semibold text-emerald-400">
                              {responsible.completed_training}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-300 dark:text-gray-300">
                              Не прошли обучение:
                            </span>
                            <span className="font-semibold text-amber-400">
                              {responsible.not_completed_training}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-700 dark:border-slate-700">
                            <span className="text-gray-300 dark:text-gray-300">
                              Процент прохождения:
                            </span>
                            <span className="font-bold text-white">
                              {responsible.completion_percent}%
                            </span>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}

              {/* Кнопка добавления новой категории */}
              <button
                onClick={() => setIsAddCategoryModalOpen(true)}
                className="flex flex-col items-center justify-center gap-3 min-h-[200px] rounded-xl border-2 border-dashed border-slate-600 hover:border-primary text-slate-400 hover:text-primary transition-colors bg-transparent cursor-pointer group"
              >
                <span className="text-3xl group-hover:scale-110 transition-transform">＋</span>
                <span className="text-sm font-medium">Добавить категорию</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно выбора категории для добавления */}
      <Modal
        isOpen={isAddCategoryModalOpen}
        onClose={() => {
          setIsAddCategoryModalOpen(false);
          setCustomCatName("");
          setCustomCatIcon("📌");
        }}
        title="Добавить категорию"
        size="md"
      >
        <div className="space-y-5">
          {/* Готовые категории */}
          {(() => {
            const availableToAdd = SAFETY_CATEGORIES.filter(
              (cat) =>
                !STATIC_CATEGORY_IDS.has(cat.id) &&
                !activeDynamicCategories.some((dc) => dc.id === cat.id)
            );
            if (availableToAdd.length > 0) {
              return (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    Готовые категории
                  </p>
                  <div className="grid grid-cols-1 gap-2 max-h-52 overflow-y-auto pr-1">
                    {availableToAdd.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => addDynamicCategory({ id: cat.id, name: cat.name, icon: cat.icon })}
                        className="flex items-center gap-3 w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-primary hover:bg-primary/5 text-left transition-colors group"
                      >
                        <span className="text-xl">{cat.icon}</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white group-hover:text-primary transition-colors">
                          {cat.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            }
            return (
              <div className="text-center py-4 text-gray-400 dark:text-gray-500 text-sm">
                Все готовые категории уже добавлены
              </div>
            );
          })()}

          {/* Разделитель */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200 dark:border-gray-700" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white dark:bg-gray-900 px-3 text-gray-400 dark:text-gray-500">
                или создайте свою
              </span>
            </div>
          </div>

          {/* Своя категория */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
              Своя категория
            </p>

            {/* Выбор иконки */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Иконка
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {["📋", "🎯", "⚙️", "🔑", "📊", "🛠️", "💡", "🏆", "📝", "🔐", "🌿", "🚀"].map(
                  (emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setCustomCatIcon(emoji)}
                      className={[
                        "w-9 h-9 text-xl rounded-lg border-2 transition-colors flex items-center justify-center",
                        customCatIcon === emoji
                          ? "border-primary bg-primary/10"
                          : "border-gray-200 dark:border-gray-700 hover:border-primary/50",
                      ].join(" ")}
                    >
                      {emoji}
                    </button>
                  )
                )}
                {/* Ввод произвольного emoji */}
                <input
                  type="text"
                  value={customCatIcon}
                  onChange={(e) => {
                    const val = [...e.target.value].slice(-1).join("");
                    if (val) setCustomCatIcon(val);
                  }}
                  className="w-9 h-9 text-center text-xl rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 bg-transparent focus:outline-none focus:border-primary cursor-text"
                  title="Введите свой emoji"
                  maxLength={2}
                />
              </div>
            </div>

            {/* Название */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Название категории
              </label>
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={customCatName}
                  onChange={(e) => setCustomCatName(e.target.value)}
                  placeholder="Например: Экологическая безопасность"
                  className="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && customCatName.trim()) {
                      addDynamicCategory({
                        id: `custom_${Date.now()}`,
                        name: customCatName.trim(),
                        icon: customCatIcon,
                        isCustom: true,
                      });
                    }
                  }}
                />
                <Button
                  onClick={() => {
                    if (!customCatName.trim()) return;
                    addDynamicCategory({
                      id: `custom_${Date.now()}`,
                      name: customCatName.trim(),
                      icon: customCatIcon,
                      isCustom: true,
                    });
                  }}
                  disabled={!customCatName.trim()}
                >
                  Добавить
                </Button>
              </div>
            </div>
          </div>
        </div>

        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsAddCategoryModalOpen(false);
              setCustomCatName("");
              setCustomCatIcon("📌");
            }}
          >
            Закрыть
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно для назначения ответственного лица */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => {
          setIsAssignModalOpen(false);
          setSelectedCategoryId(null);
          setSelectedPersonId(null);
        }}
        title={`Назначить ответственного: ${
          SAFETY_CATEGORIES.find((c) => c.id === selectedCategoryId)?.name || ""
        }`}
        size="md"
      >
        {selectedCategoryId && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Выберите ответственного сотрудника за категорию "
              {SAFETY_CATEGORIES.find((c) => c.id === selectedCategoryId)?.name}
              ":
            </p>

            <div className="w-full">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Ответственное лицо
              </label>
              {loadingEmployees ? (
                <div className="w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-center text-sm text-gray-500 dark:text-gray-400">
                  Загрузка сотрудников...
                </div>
              ) : (
                <select
                  value={selectedPersonId || ""}
                  onChange={(e) => setSelectedPersonId(e.target.value || null)}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                >
                  <option value="">Не назначен</option>
                  {employees.length > 0 ? (
                    employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.full_name || employee.email || "Без имени"}
                      </option>
                    ))
                  ) : (
                    <option value="" disabled>
                      Нет доступных сотрудников
                    </option>
                  )}
                </select>
              )}
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Ответственным может быть назначен любой сотрудник из вашей
                организации.
                {employees.length === 0 ? (
                  <span className="text-amber-600 dark:text-amber-400 block mt-1 font-medium">
                    В вашей организации нет других сотрудников для назначения
                    ответственным. Добавьте сотрудников в разделе "Сотрудники"
                    панели управления.
                  </span>
                ) : (
                  <span className="text-green-600 dark:text-green-400 block mt-1">
                    Доступно сотрудников для назначения: {employees.length}
                  </span>
                )}
              </p>
            </div>

            {selectedPersonId && (
              <div className="w-full">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Область ответственности
                </label>
                <Input
                  type="text"
                  value={responsibilityArea}
                  onChange={(e) => setResponsibilityArea(e.target.value)}
                  placeholder="Например: Пожарная безопасность, Охрана труда и т.д."
                  className="w-full"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Укажите, за какую часть/категорию отвечает этот сотрудник
                </p>
              </div>
            )}
          </div>
        )}

        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsAssignModalOpen(false);
              setSelectedCategoryId(null);
              setSelectedPersonId(null);
              setResponsibilityArea("");
            }}
            disabled={saving}
          >
            Отмена
          </Button>
          <Button
            onClick={handleSaveResponsible}
            disabled={saving || !selectedCategoryId}
          >
            {saving ? "Сохранение..." : "Сохранить"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно подтверждения сброса статистики */}
      <Modal
        isOpen={isResetStatsModalOpen}
        onClose={() => setIsResetStatsModalOpen(false)}
        title="Сбросить статистику прохождения обучения"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Вы уверены, что хотите сбросить всю статистику прохождения обучения?
          </p>
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
            <p className="text-sm text-amber-800 dark:text-amber-200 font-medium mb-2">
              ⚠️ Внимание!
            </p>
            <ul className="text-sm text-amber-700 dark:text-amber-300 space-y-1 list-disc list-inside">
              <li>Все прогрессы прохождения курсов будут обнулены</li>
              <li>Статусы всех назначений будут сброшены на "assigned"</li>
              <li>Статистика начнет считаться заново с нуля</li>
              <li>Это действие нельзя отменить</li>
            </ul>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => setIsResetStatsModalOpen(false)}
            disabled={resettingStats}
          >
            Отмена
          </Button>
          <Button
            variant="primary"
            onClick={handleResetStats}
            disabled={resettingStats}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {resettingStats ? "Сброс..." : "Да, сбросить статистику"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно с подробной информацией о мероприятии */}
      <Modal
        isOpen={isEventModalOpen}
        onClose={() => {
          setIsEventModalOpen(false);
          setHoveredEvent(null);
        }}
        title={hoveredEvent ? hoveredEvent.event.title : "Мероприятие"}
        size="md"
      >
        {hoveredEvent && (
          <div className="space-y-4">
            {/* Дата и время */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Дата начала
                  </p>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {format(hoveredEvent.start, "d MMMM yyyy", { locale: ru })}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {format(hoveredEvent.start, "HH:mm")}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Дата окончания
                  </p>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {format(hoveredEvent.end, "d MMMM yyyy", { locale: ru })}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {format(hoveredEvent.end, "HH:mm")}
                  </p>
                </div>
              </div>
            </div>

            {/* Тип мероприятия */}
            {hoveredEvent.event.event_type && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Тип мероприятия
                </p>
                <Badge variant="info" size="sm">
                  {hoveredEvent.event.event_type}
                </Badge>
              </div>
            )}

            {/* Курс */}
            {hoveredEvent.event.course && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Связанный курс
                </p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {hoveredEvent.event.course.title || "Не указан"}
                </p>
              </div>
            )}

            {/* Локация */}
            {hoveredEvent.event.location && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Локация
                </p>
                <p className="text-sm text-gray-900 dark:text-white">
                  📍 {hoveredEvent.event.location}
                </p>
              </div>
            )}

            {/* Описание */}
            {hoveredEvent.event.description && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Описание
                </p>
                <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
                  {hoveredEvent.event.description}
                </p>
              </div>
            )}

            {/* Повторение ежегодно */}
            {hoveredEvent.event.repeat_annually && (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Повторяется ежегодно</span>
              </div>
            )}

            {/* Статус */}
            {hoveredEvent.event.status && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Статус
                </p>
                <Badge
                  variant={
                    hoveredEvent.event.status === "completed"
                      ? "success"
                      : hoveredEvent.event.status === "cancelled"
                      ? "warning"
                      : "info"
                  }
                  size="sm"
                >
                  {hoveredEvent.event.status === "completed"
                    ? "Завершено"
                    : hoveredEvent.event.status === "cancelled"
                    ? "Отменено"
                    : "Запланировано"}
                </Badge>
              </div>
            )}
          </div>
        )}
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsEventModalOpen(false);
              setHoveredEvent(null);
            }}
          >
            Закрыть
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
