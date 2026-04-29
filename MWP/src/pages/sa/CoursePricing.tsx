import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Card from '@/shared/ui/Card';
import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';
import {
  getCoursePricing,
  getIndustrialSafetyPricing,
} from '@/shared/api/backendReads';
import { apiClient } from '@/lib/apiClient';
import { handleApiError } from '@/lib/handleNotImplemented';
import { notify } from '@/lib/notify';

// Константы из CoursesSection (для начальных значений)
const DEFAULT_COURSE_PRICES = [
  150000, 150000, 30000, 150000, 150000, 150000, 150000, 150000, 30000, 50000, 30000, 150000,
];

const DEFAULT_COURSE_PAYMENT_TYPES: ("company" | "employee")[] = [
  "company", // 1. Антикор
  "company", // 2. Антитеррор
  "employee", // 3. БиОТ
  "company", // 4. Буллинг
  "company", // 5. ГО
  "company", // 6. Инклюзивность
  "company", // 7. Кибербезопасность
  "company", // 8. Парамедика
  "employee", // 9. ПТМ
  "employee", // 10. Промышленная безопасность
  "employee", // 11. СЭЗ
  "company", // 12. Согласительная комиссия
];

const DEFAULT_INDUSTRIAL_SAFETY_PRICE = 50000;

type CoursePricing = {
  course_index: number;
  price: number;
  payment_type: "company" | "employee";
};

type IndustrialSafetyPricing = {
  general_price: number;
  electro_1_price: number;
  electro_2_price: number;
  electro_3_price: number;
  electro_4_price: number;
  electro_5_price: number;
};

export default function SuperAdminCoursePricing() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [courses, setCourses] = useState<CoursePricing[]>([]);
  const [industrialSafety, setIndustrialSafety] = useState<IndustrialSafetyPricing>({
    general_price: DEFAULT_INDUSTRIAL_SAFETY_PRICE,
    electro_1_price: DEFAULT_INDUSTRIAL_SAFETY_PRICE,
    electro_2_price: DEFAULT_INDUSTRIAL_SAFETY_PRICE,
    electro_3_price: DEFAULT_INDUSTRIAL_SAFETY_PRICE,
    electro_4_price: DEFAULT_INDUSTRIAL_SAFETY_PRICE,
    electro_5_price: DEFAULT_INDUSTRIAL_SAFETY_PRICE,
  });

  // Загружаем данные из базы или используем значения по умолчанию
  useEffect(() => {
    loadPricing();
  }, []);

  async function loadPricing() {
    setLoading(true);
    try {
      const [coursesData, industrialList] = await Promise.all([
        getCoursePricing(),
        getIndustrialSafetyPricing(),
      ]);

      if (coursesData && coursesData.length > 0) {
        const sorted = [...coursesData].sort(
          (a: any, b: any) => (a.course_index ?? 0) - (b.course_index ?? 0),
        );
        setCourses(sorted as CoursePricing[]);
      } else {
        const defaultCourses: CoursePricing[] = Array.from({ length: 12 }, (_, i) => ({
          course_index: i,
          price: DEFAULT_COURSE_PRICES[i],
          payment_type: DEFAULT_COURSE_PAYMENT_TYPES[i],
        }));
        setCourses(defaultCourses);
      }

      if (industrialList && industrialList.length > 0) {
        setIndustrialSafety(industrialList[0] as IndustrialSafetyPricing);
      }
    } catch (err) {
      console.error('Error loading pricing:', err);
      const defaultCourses: CoursePricing[] = Array.from({ length: 12 }, (_, i) => ({
        course_index: i,
        price: DEFAULT_COURSE_PRICES[i],
        payment_type: DEFAULT_COURSE_PAYMENT_TYPES[i],
      }));
      setCourses(defaultCourses);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      for (const c of courses) {
        await apiClient.post('/functions/v1/course-pricing', {
          course_index: c.course_index,
          price: c.price,
          payment_type: c.payment_type,
        });
      }
      await apiClient.post('/functions/v1/industrial-safety-pricing', {
        general_price: industrialSafety.general_price,
        electro_1_price: industrialSafety.electro_1_price,
        electro_2_price: industrialSafety.electro_2_price,
        electro_3_price: industrialSafety.electro_3_price,
        electro_4_price: industrialSafety.electro_4_price,
        electro_5_price: industrialSafety.electro_5_price,
      });
      notify.success('Цены успешно сохранены');
    } catch (err: any) {
      handleApiError(err, 'Ошибка сохранения цен');
    } finally {
      setSaving(false);
    }
  }

  function updateCoursePrice(index: number, price: number) {
    setCourses((prev) =>
      prev.map((c) => (c.course_index === index ? { ...c, price } : c))
    );
  }

  function updateCoursePaymentType(index: number, paymentType: "company" | "employee") {
    setCourses((prev) =>
      prev.map((c) => (c.course_index === index ? { ...c, payment_type: paymentType } : c))
    );
  }

  function updateIndustrialSafetyPrice(key: keyof IndustrialSafetyPricing, price: number) {
    setIndustrialSafety((prev) => ({ ...prev, [key]: price }));
  }

  if (loading) {
    return (
      <div className="p-6">
        <Card padding="lg">
          <div className="text-center py-8">
            <p className="text-gray-600 dark:text-gray-400">Загрузка...</p>
          </div>
        </Card>
      </div>
    );
  }

  const courseNames = [
    'Антикоррупция',
    'Антитеррор',
    'БиОТ',
    'Буллинг',
    'Гражданская оборона',
    'Инклюзивность',
    'Кибербезопасность',
    'Парамедика',
    'ПТМ',
    'Промышленная безопасность',
    'СЭЗ',
    'Согласительная комиссия',
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Управление курсами
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Управление ценами и типами оплаты курсов на лендинге
        </p>
      </div>

      <Card padding="lg" className="mb-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
          Основные курсы
        </h2>
        <div className="space-y-4">
          {courses.map((course) => (
            <div
              key={course.course_index}
              className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg"
            >
              <div className="md:col-span-1">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {courseNames[course.course_index] || `Курс ${course.course_index + 1}`}
                </p>
              </div>
              <div className="md:col-span-1">
                <Input
                  label="Цена (₸)"
                  type="number"
                  value={course.price}
                  onChange={(e) => updateCoursePrice(course.course_index, Number(e.target.value))}
                  min="0"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Тип оплаты
                </label>
                <select
                  value={course.payment_type}
                  onChange={(e) =>
                    updateCoursePaymentType(
                      course.course_index,
                      e.target.value as "company" | "employee"
                    )
                  }
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                >
                  <option value="company">На компанию</option>
                  <option value="employee">На сотрудника</option>
                </select>
              </div>
              <div className="md:col-span-1 flex items-end">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {course.payment_type === 'company' ? 'Оплата на компанию' : 'Оплата на сотрудника'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card padding="lg" className="mb-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
          Промышленная безопасность
        </h2>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                Общее требование
              </p>
            </div>
            <div>
              <Input
                label="Цена (₸)"
                type="number"
                value={industrialSafety.general_price}
                onChange={(e) =>
                  updateIndustrialSafetyPrice('general_price', Number(e.target.value))
                }
                min="0"
              />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              Электробезопасность
            </h3>
            {[
              { key: 'electro_1_price' as const, label: '1 категория (до 1000 В)' },
              { key: 'electro_2_price' as const, label: '2 категория (до 1000 В)' },
              { key: 'electro_3_price' as const, label: '3 категория (до 1000 В)' },
              { key: 'electro_4_price' as const, label: '4 категория (свыше 1000 В)' },
              { key: 'electro_5_price' as const, label: '5 категория (свыше 1000 В)' },
            ].map(({ key, label }) => (
              <div
                key={key}
                className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                    {label}
                  </p>
                </div>
                <div>
                  <Input
                    label="Цена (₸)"
                    type="number"
                    value={industrialSafety[key]}
                    onChange={(e) => updateIndustrialSafetyPrice(key, Number(e.target.value))}
                    min="0"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="flex justify-end gap-4">
        <Button variant="ghost" onClick={loadPricing} disabled={saving}>
          Отмена
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? 'Сохранение...' : 'Сохранить изменения'}
        </Button>
      </div>
    </div>
  );
}













