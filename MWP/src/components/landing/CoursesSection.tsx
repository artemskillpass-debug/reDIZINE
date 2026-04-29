import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/shared/ui/Card";
import Badge from "@/shared/ui/Badge";
import Button from "@/shared/ui/Button";
import Modal, { ModalFooter } from "@/shared/ui/Modal";
import { PUBLIC_OFFER } from "@/shared/legal/publicOffer";
import { PRIVACY_POLICY_TEXT } from "@/shared/legal/privacyPolicy";
import { useReveal } from "@/hooks/useReveal";
import type { InvoiceData, InvoiceItem } from "@/entities/invoice/types";
import {
  generateInvoiceNumber,
  formatInvoiceDate,
} from "@/entities/invoice/utils";
import { generateInvoiceDocx } from "@/entities/invoice/lib/generateInvoiceDocx";
import { InvoicePreview } from "@/entities/invoice/ui/InvoicePreview";
import {
  getCoursePricing,
  getCoursesList,
  getIndustrialSafetyPricing,
} from "@/shared/api/backendReads";
import { apiClient, normalizeActionResult } from "@/lib/apiClient";
import { handleApiError } from "@/lib/handleNotImplemented";
import { notify } from "@/lib/notify";
import { getCourseTabsContent } from "./courseTabsContent";
import {
  getCertificateTemplateKeyByCourse,
  isPersonalCertificateTemplate,
  isOrganizationCertificateTemplate,
  type CertificateTemplateKey,
} from "@/config/courseCertificateConfig";

// Иконки как компоненты
const ShoppingCart = ({ className }: { className?: string }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
    />
  </svg>
);

// Изображения курсов
const courseImages = [
  "/assets/generated_images/rgb-anticorrypcia.jpeg",
  "/assets/generated_images/Antitero.jpg",
  "/assets/generated_images/ohranatrydaprombez.jpeg",
  "/assets/generated_images/buling.png",
  "/assets/generated_images/GO.png",
  "/assets/generated_images/Inclu.jpg",
  "/assets/generated_images/cyber.jpeg",
  "/assets/generated_images/paramedika.png",
  "/assets/generated_images/ptm.jpeg",
  "/assets/generated_images/ohranatrydaprombez.jpeg",
  "/assets/generated_images/Seez.jpg",
  "/assets/generated_images/Skk.jpg",
];

const coursePrices = [
  150000, 150000, 30000, 150000, 150000, 150000, 150000, 150000, 30000, 50000, 30000,
  150000,
];

// Временно скрыть блок «Банковские реквизиты» в форме заявки на курс
const SHOW_BANK_DETAILS = false;

// Словарь кодов банков Казахстана (код банка -> название)
// Формат IBAN: KZ + 2 цифры контрольной суммы + 3 ЦИФРЫ кода банка + остальные символы
// Код банка находится в позициях 4-6 (индексы 4, 5, 6) и всегда состоит из 3 ЦИФР
// Источник: Национальный Банк РК присваивает каждому банку уникальный 3-значный цифровой код
const KAZAKHSTAN_BANKS: Record<string, string> = {
  // Kaspi Bank - код 722
  "722": 'АО "Kaspi Bank"',

  // Народный Банк Казахстана (Halyk Bank) - код 861
  "861": 'АО "Народный Банк Казахстана"',
 
  // ForteBank - код 637
  "637": 'АО "ForteBank"',

  // Центральный Кредитный Банк
  "815": 'АО "Центральный Кредитный Банк"',

  // АТФБанк
  "816": 'АО "АТФБанк"',

  // Евразийский Банк
  "817": 'АО "Евразийский Банк"',

  // Альфа-Банк Казахстан
  "818": 'АО "Альфа-Банк Казахстан"',

  // Home Credit Bank
  "819": 'АО "Home Credit Bank"',

  // Банк ЦентрКредит
  "820": 'АО "Банк ЦентрКредит"',

  // Сбербанк
  "821": 'АО "Сбербанк"',

  // Банк ВТБ (Казахстан)
  "822": 'АО "Банк ВТБ (Казахстан)"',

  // Тенгри Банк
  "823": 'АО "Тенгри Банк"',

  // Казкоммерцбанк
  "824": 'АО "Казкоммерцбанк"',

  // Другие популярные банки
  "825": 'АО "Банк Развития Казахстана"',
  "826": 'АО "First Heartland Jusan Bank"',
  "827": 'АО "Банк "Bank RBK"',
  "828": 'АО "Банк "AsiaCredit Bank"',
  "829": 'АО "Банк "Eurasian Bank"',
  "949": 'АО "Altyn Bank"',
  "914": 'АО "Bereke Bank"',
};

// Тип оплаты для каждого курса: 'company' - на компанию, 'employee' - на человека
const coursePaymentTypes: ("company" | "employee")[] = [
  "company", // 1. Антикор - на компанию
  "company", // 2. Антитеррор - на компанию
  "employee", // 3. БиОТ - на человека
  "company", // 4. Буллинг - на компанию
  "company", // 5. ГО - на компаниюс
  "company", // 6. Инклюзивность - на компанию
  "company", // 7. Кибербезопасность - на компанию
  "company", // 8. Парамедика - на компанию
  "employee", // 9. ПТМ - на человека
  "employee", // 10. Промышленная безопасность - на человека
  "employee", // 11. СЭЗ - на человека
  "company", // 12. Согласительная комиссия - на компанию
];

interface CompanyForm {
  organizationName: string;
  bin: string;
  legalAddress: string;
  iban: string;
  bankName: string;
  bik: string;
  contactName: string;
  position?: string;
  phone: string;
  email: string;
  employeesCount: number;
  comment?: string;
  agreedToTerms: boolean;
  agreedToPrivacy: boolean;
}

type FormErrors = Partial<Record<keyof CompanyForm, string>>;

// Тип для выбранного курса в корзине
// Типы для категорий промышленной безопасности
type IndustrialSafetySubcategory = 'electro_1' | 'electro_2' | 'electro_3' | 'electro_4' | 'electro_5'

// Цена для каждой категории промышленной безопасности
const INDUSTRIAL_SAFETY_CATEGORY_PRICE = 50000;

// Тип для выбора категории с количеством сотрудников
type IndustrialSafetyCategorySelection = {
  selected: boolean;
  employeesCount: number;
};

// Тип для выбранных категорий промышленной безопасности
type SelectedIndustrialSafetyCategories = {
  general?: IndustrialSafetyCategorySelection; // Промышленная безопасность (общее требование)
  electro?: Partial<Record<IndustrialSafetySubcategory, IndustrialSafetyCategorySelection>>; // Подкатегории электробезопасности
};

// Тип для информации о категории с ценой и количеством сотрудников
type IndustrialSafetyCategoryInfoWithCount = {
  label: string;
  price: number;
  employeesCount: number;
  key: string; // уникальный ключ для идентификации категории
};

type SelectedCourse = {
  title: string;
  category: string;
  description: string;
  image: string;
  price: number;
  paymentType: "company" | "employee";
  employeesCount: number; // Количество сотрудников для этого курса
  // Поля для промышленной безопасности (только для курса "Промышленная безопасность")
  industrialSafetyCategories?: SelectedIndustrialSafetyCategories;
  industrialSafetyLabel?: string; // Человеческое название выбранных пунктов (для отображения)
  // Ключ шаблона сертификата для этого курса (null если сертификат недоступен)
  certificateTemplateKey?: CertificateTemplateKey;
  // courseNum для определения шаблона сертификата
  courseNum?: string;
};

export function CoursesSection() {
  useReveal();
  const { t, i18n } = useTranslation();

  // Состояние для цен и типов оплаты из базы данных
  const [loadedPrices, setLoadedPrices] = useState<number[]>(coursePrices);
  const [loadedPaymentTypes, setLoadedPaymentTypes] = useState<("company" | "employee")[]>(coursePaymentTypes);
  const [loadedIndustrialSafetyPrices, setLoadedIndustrialSafetyPrices] = useState<{
    general: number;
    electro_1: number;
    electro_2: number;
    electro_3: number;
    electro_4: number;
    electro_5: number;
  }>({
    general: INDUSTRIAL_SAFETY_CATEGORY_PRICE,
    electro_1: INDUSTRIAL_SAFETY_CATEGORY_PRICE,
    electro_2: INDUSTRIAL_SAFETY_CATEGORY_PRICE,
    electro_3: INDUSTRIAL_SAFETY_CATEGORY_PRICE,
    electro_4: INDUSTRIAL_SAFETY_CATEGORY_PRICE,
    electro_5: INDUSTRIAL_SAFETY_CATEGORY_PRICE,
  });

  // Загружаем цены из backend
  // Лендинг публичный: для анонимного посетителя backend требует JWT, поэтому
  // на ошибки не падаем — оставляем дефолтные значения и пишем в console.warn.
  useEffect(() => {
    async function loadPricing() {
      try {
        const coursesData = await getCoursePricing();

        if (coursesData && coursesData.length > 0) {
          const prices: number[] = [...coursePrices];
          const paymentTypes: ("company" | "employee")[] = [...coursePaymentTypes];

          coursesData.forEach((course) => {
            const idx =
              typeof course.course_index === 'number'
                ? course.course_index
                : Number(course.course_index);
            if (Number.isFinite(idx) && idx >= 0 && idx < 12) {
              if (typeof course.price === 'number') prices[idx] = course.price;
              if (course.payment_type === 'company' || course.payment_type === 'employee') {
                paymentTypes[idx] = course.payment_type;
              }
            }
          });

          setLoadedPrices(prices);
          setLoadedPaymentTypes(paymentTypes);
        }
      } catch (err) {
        console.warn('[CoursesSection] course-pricing fetch failed (fallback to defaults):', err);
      }

      try {
        const industrialRows = await getIndustrialSafetyPricing();
        const industrialData = industrialRows[0];

        if (industrialData) {
          setLoadedIndustrialSafetyPrices({
            general: industrialData.general_price || INDUSTRIAL_SAFETY_CATEGORY_PRICE,
            electro_1: industrialData.electro_1_price || INDUSTRIAL_SAFETY_CATEGORY_PRICE,
            electro_2: industrialData.electro_2_price || INDUSTRIAL_SAFETY_CATEGORY_PRICE,
            electro_3: industrialData.electro_3_price || INDUSTRIAL_SAFETY_CATEGORY_PRICE,
            electro_4: industrialData.electro_4_price || INDUSTRIAL_SAFETY_CATEGORY_PRICE,
            electro_5: industrialData.electro_5_price || INDUSTRIAL_SAFETY_CATEGORY_PRICE,
          });
        }
      } catch (err) {
        console.warn('[CoursesSection] industrial-safety-pricing fetch failed (fallback to defaults):', err);
      }
    }

    loadPricing();
  }, []);

  // Формируем массив курсов с переводами
  const courses = Array.from({ length: 12 }, (_, i) => {
    const courseNum = `course${i + 1}`;
    // Получаем краткое описание (для карточки)
    const description = t(`landing.courses.list.${courseNum}.description` as any);
    // Получаем подробное описание (для модального окна), если есть, иначе используем краткое
    const fullDescription = t(`landing.courses.list.${courseNum}.fullDescription` as any, {
      defaultValue: description, // Fallback на краткое описание, если подробное не указано
    });
    const title = t(`landing.courses.list.${courseNum}.title` as any);
    // Определяем ключ шаблона сертификата для курса
    const certificateTemplateKey = getCertificateTemplateKeyByCourse(courseNum);
    return {
      courseNum, // Уникальный ключ курса (course1, course2, ..., course12)
      title,
      category: t(`landing.courses.list.${courseNum}.category` as any),
      description, // Краткое описание для карточки
      fullDescription, // Подробное описание для модального окна
      image: courseImages[i],
      price: loadedPrices[i] || coursePrices[i], // Используем загруженную цену или значение по умолчанию
      paymentType: loadedPaymentTypes[i] || coursePaymentTypes[i], // Используем загруженный тип или значение по умолчанию
      certificateTemplateKey, // Ключ шаблона сертификата (или null)
    };
  });

  // Корзина: массив выбранных курсов
  const [selectedCourses, setSelectedCourses] = useState<SelectedCourse[]>([]);
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isCourseDetailModalOpen, setIsCourseDetailModalOpen] = useState(false);
  const [selectedCourseForDetail, setSelectedCourseForDetail] = useState<
    (typeof courses)[0] | null
  >(null);
  const [courseDescriptionFromDB, setCourseDescriptionFromDB] = useState<string | null>(null);
  const [loadingCourseDescription, setLoadingCourseDescription] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<'sample' | 'who' | 'requirements'>('sample');
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [offerLanguage, setOfferLanguage] = useState<'ru' | 'kz'>(() => {
    return i18n.language.startsWith('kz') ? 'kz' : 'ru';
  });
  
  // State для выбора категорий промышленной безопасности (только для курса "Промышленная безопасность")
  const [selectedIndustrialSafetyCategories, setSelectedIndustrialSafetyCategories] = useState<SelectedIndustrialSafetyCategories>({});
  const [industrialSafetyValidationError, setIndustrialSafetyValidationError] = useState<string | null>(null);
  // State для вкладок категорий промышленной безопасности
  const [industrialSafetyActiveTab, setIndustrialSafetyActiveTab] = useState<'general' | 'electro'>('general');
  // State для открытых элементов аккордеона электробезопасности
  const [expandedElectroCategories, setExpandedElectroCategories] = useState<Set<IndustrialSafetySubcategory>>(new Set());
  const [invoiceData, setInvoiceData] = useState<InvoiceData | null>(null);
  const [formData, setFormData] = useState<CompanyForm>({
    organizationName: "",
    bin: "",
    legalAddress: "",
    iban: "",
    bankName: "",
    bik: "",
    contactName: "",
    position: "",
    phone: "",
    email: "",
    employeesCount: 0,
    comment: "",
    agreedToTerms: false,
    agreedToPrivacy: false,
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isBankNameAutoFilled, setIsBankNameAutoFilled] = useState(false);
  
  // Данные для сертификатов: { [courseTitle]: [{ fullName: string, position: string }] }
  const [certificatesDraft, setCertificatesDraft] = useState<Record<string, Array<{ fullName: string; position: string }>>>({});

  useEffect(() => {
    const cards = document.querySelectorAll("[data-animate]");
    cards.forEach((card, index) => {
      card.setAttribute("style", `--stagger-index: ${index}`);
    });
  }, []);

  // Функция для автозаполнения названия банка по IBAN
  const autoFillBankName = (ibanValue: string) => {
    const iban = ibanValue.trim().toUpperCase();

    // Проверяем, что IBAN начинается с KZ и имеет длину 20 символов
    if (iban.startsWith("KZ") && iban.length === 20) {
      // Извлекаем код банка (символы с 4 по 6, индексы 4, 5, 6)
      const bankCode = iban.slice(4, 7);

      // Ищем банк в словаре
      const bankName = KAZAKHSTAN_BANKS[bankCode];

      if (bankName) {
        // Банк найден - автозаполняем
        setFormData((prev) => {
          // Если значение уже установлено и совпадает с автозаполненным, не меняем
          if (prev.bankName === bankName) {
            return prev;
          }
          return {
            ...prev,
            bankName: bankName,
          };
        });
        setIsBankNameAutoFilled(true);
        return true;
      } else {
        // Банк не найден - очищаем только если поле было автозаполнено
        setFormData((prev) => {
          // Проверяем, было ли значение автозаполнено (сравниваем с возможными значениями из словаря)
          const wasAutoFilled = Object.values(KAZAKHSTAN_BANKS).includes(
            prev.bankName
          );
          if (wasAutoFilled) {
            return {
              ...prev,
              bankName: "",
            };
          }
          return prev;
        });
        setIsBankNameAutoFilled(false);
        return false;
      }
    } else {
      // IBAN неполный или невалидный - очищаем только автозаполненные значения
      setFormData((prev) => {
        const wasAutoFilled = Object.values(KAZAKHSTAN_BANKS).includes(
          prev.bankName
        );
        if (wasAutoFilled) {
          return {
            ...prev,
            bankName: "",
          };
        }
        return prev;
      });
      setIsBankNameAutoFilled(false);
      return false;
    }
  };

  // Автозаполнение названия банка по IBAN
  useEffect(() => {
    autoFillBankName(formData.iban);
  }, [formData.iban]);

  // Проверяет, выбран ли курс
  const isCourseSelected = (courseTitle: string) => {
    return selectedCourses.some((c) => c.title === courseTitle);
  };

  // Переключает выбор курса (добавляет/удаляет из корзины)
  const toggleCourseSelection = (course: (typeof courses)[0]) => {
    setSelectedCourses((prev) => {
      const isSelected = prev.some((c) => c.title === course.title);
      if (isSelected) {
        // Удаляем из корзины
        return prev.filter((c) => c.title !== course.title);
      } else {
        // Добавляем в корзину с начальным количеством сотрудников = 1
        return [
          ...prev,
          {
            ...course,
            employeesCount: 1,
            certificateTemplateKey: course.certificateTemplateKey, // Сохраняем ключ шаблона сертификата
            courseNum: course.courseNum, // Сохраняем courseNum
          },
        ];
      }
    });
  };

  // Обновляет количество сотрудников для курса (разрешает пустое значение)
  const updateCourseEmployeesCount = (courseTitle: string, value: string) => {
    setSelectedCourses((prev) =>
      prev.map((c) => {
        if (c.title === courseTitle) {
          // Если поле пустое, разрешаем это для возможности удаления всех символов
          if (value === "" || value === null || value === undefined) {
            return { ...c, employeesCount: 0 }; // Временно 0, будет валидировано при blur
          }
          // Разрешаем ввод любых цифр, включая начинающиеся с нуля
          const numValue = Number(value);
          if (!isNaN(numValue) && isFinite(numValue)) {
            // Разрешаем любое положительное число, ограничим только максимумом
            // Во время ввода разрешаем даже 0, валидация будет при blur
            return {
              ...c,
              employeesCount: Math.min(Math.max(0, Math.floor(numValue)), 50000),
            };
          }
        }
        return c;
      })
    );
  };

  // Валидация количества сотрудников при потере фокуса
  const handleEmployeesCountBlur = (
    courseTitle: string,
    currentValue: number
  ) => {
    setSelectedCourses((prev) =>
      prev.map((c) => {
        if (c.title === courseTitle) {
          // Если значение меньше 1 или равно 0, устанавливаем 1
          if (currentValue < 1 || currentValue === 0 || isNaN(currentValue)) {
            return { ...c, employeesCount: 1 };
          }
        }
        return c;
      })
    );
  };

  // Удаляет курс из корзины
  const removeCourseFromCart = (courseTitle: string) => {
    setSelectedCourses((prev) => prev.filter((c) => c.title !== courseTitle));
  };
  
  // Обновляет количество сотрудников для категории промбезопасности в корзине (разрешает пустое значение)
  const updateIndustrialSafetyCategoryEmployeesCount = (
    courseTitle: string,
    categoryKey: string,
    value: string
  ) => {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.title === courseTitle && course.industrialSafetyCategories) {
          const updatedCategories = { ...course.industrialSafetyCategories };
          
          // Если поле пустое, разрешаем это для возможности удаления всех символов
          if (value === "" || value === null || value === undefined) {
            if (categoryKey === 'general' && updatedCategories.general) {
              updatedCategories.general = {
                ...updatedCategories.general,
                employeesCount: 0, // Временно 0, будет валидировано при blur
              };
            } else if (categoryKey.startsWith('electro_') && updatedCategories.electro) {
              const subcategory = categoryKey as IndustrialSafetySubcategory;
              if (updatedCategories.electro[subcategory]) {
                updatedCategories.electro = {
                  ...updatedCategories.electro,
                  [subcategory]: {
                    ...updatedCategories.electro[subcategory]!,
                    employeesCount: 0, // Временно 0, будет валидировано при blur
                  },
                };
              }
            }
          } else {
            // Разрешаем ввод любых цифр
            const numValue = Number(value);
            if (!isNaN(numValue) && isFinite(numValue)) {
              const validCount = Math.min(Math.max(0, Math.floor(numValue)), 50000);
              
              if (categoryKey === 'general' && updatedCategories.general) {
                updatedCategories.general = {
                  ...updatedCategories.general,
                  employeesCount: validCount,
                };
              } else if (categoryKey.startsWith('electro_') && updatedCategories.electro) {
                const subcategory = categoryKey as IndustrialSafetySubcategory;
                if (updatedCategories.electro[subcategory]) {
                  updatedCategories.electro = {
                    ...updatedCategories.electro,
                    [subcategory]: {
                      ...updatedCategories.electro[subcategory]!,
                      employeesCount: validCount,
                    },
                  };
                }
              }
            }
          }
          
          return {
            ...course,
            industrialSafetyCategories: updatedCategories,
          };
        }
        return course;
      })
    );
  };

  // Валидация количества сотрудников для категории промбезопасности при потере фокуса
  const handleIndustrialSafetyCategoryCountBlur = (
    courseTitle: string,
    categoryKey: string,
    currentValue: number
  ) => {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.title === courseTitle && course.industrialSafetyCategories) {
          const updatedCategories = { ...course.industrialSafetyCategories };
          
          // Если значение меньше 1 или равно 0, устанавливаем 1
          if (currentValue < 1 || currentValue === 0 || isNaN(currentValue)) {
            if (categoryKey === 'general' && updatedCategories.general) {
              updatedCategories.general = {
                ...updatedCategories.general,
                employeesCount: 1,
              };
            } else if (categoryKey.startsWith('electro_') && updatedCategories.electro) {
              const subcategory = categoryKey as IndustrialSafetySubcategory;
              if (updatedCategories.electro[subcategory]) {
                updatedCategories.electro = {
                  ...updatedCategories.electro,
                  [subcategory]: {
                    ...updatedCategories.electro[subcategory]!,
                    employeesCount: 1,
                  },
                };
              }
            }
          }
          
          return {
            ...course,
            industrialSafetyCategories: updatedCategories,
          };
        }
        return course;
      })
    );
  };

  // Вычисляет общую сумму корзины
  const getCartTotal = () => {
    return selectedCourses.reduce((total, course) => {
      // Для курса промышленной безопасности учитываем цены категорий (уже с количеством сотрудников)
      if (isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories) {
        const categoriesPrice = getIndustrialSafetyTotalPrice(course.industrialSafetyCategories);
        return total + categoriesPrice;
      }
      
      // Для остальных курсов используем обычную логику
      if (course.paymentType === "company") {
        return total + course.price;
      }
      return total + course.price * Math.max(1, course.employeesCount);
    }, 0);
  };

  // Открывает модальное окно корзины
  const handleOpenCart = () => {
    if (selectedCourses.length > 0) {
      setIsCartModalOpen(true);
    }
  };

  // Открывает модальное окно с детальной информацией о курсе
  const handleOpenCourseDetail = async (course: (typeof courses)[0]) => {
    setSelectedCourseForDetail(course);
    setIsCourseDetailModalOpen(true);
    setActiveTab('sample'); // Сбрасываем активную вкладку на первую
    setLoadingCourseDescription(true);
    setCourseDescriptionFromDB(null);
    
    // Загружаем описание курса из backend по названию.
    // GET /functions/v1/courses?status=published — фильтр по title делаем на клиенте,
    // т.к. backend не принимает такой параметр. Лендинг публичный → ошибки тихо логируем.
    try {
      const courses = await getCoursesList({ status: 'published' });
      const found = courses.find((c) => c.title === course.title);
      if (found?.description) {
        setCourseDescriptionFromDB(found.description);
      }
    } catch (err) {
      console.warn('[CoursesSection] courses fetch failed:', err);
    } finally {
      setLoadingCourseDescription(false);
    }
  };

  // Закрывает модальное окно детальной информации
  const handleCloseCourseDetail = () => {
    setIsCourseDetailModalOpen(false);
    setSelectedCourseForDetail(null);
    setCourseDescriptionFromDB(null);
    // Сбрасываем выбор категорий промышленной безопасности
    setSelectedIndustrialSafetyCategories({});
    setIndustrialSafetyValidationError(null);
    setIndustrialSafetyActiveTab('general');
    setExpandedElectroCategories(new Set());
  };
  
  // Данные категорий электробезопасности
  const electroCategoriesData: Array<{
    key: IndustrialSafetySubcategory;
    label: string;
    level: number;
    voltageInfo: string;
    categoryClass: string;
  }> = [
    { key: 'electro_1', label: '1 категория', level: 1, voltageInfo: 'до 1000 В', categoryClass: 'category-level-1' },
    { key: 'electro_2', label: '2 категория', level: 2, voltageInfo: 'до 1000 В', categoryClass: 'category-level-2' },
    { key: 'electro_3', label: '3 категория', level: 3, voltageInfo: 'до 1000 В', categoryClass: 'category-level-3' },
    { key: 'electro_4', label: '4 категория', level: 4, voltageInfo: 'свыше 1000 В', categoryClass: 'category-level-4' },
    { key: 'electro_5', label: '5 категория', level: 5, voltageInfo: 'свыше 1000 В', categoryClass: 'category-level-5' },
  ];
  
  // Переключает раскрытие элемента аккордеона
  const toggleElectroCategoryExpand = (key: IndustrialSafetySubcategory) => {
    setExpandedElectroCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.clear(); // Single-open режим
        newSet.add(key);
      }
      return newSet;
    });
  };
  
  // Проверяет, является ли курс "Промышленная безопасность"
  const isIndustrialSafetyCourse = (courseTitle: string) => {
    // Проверяем по переводам (курс может быть на разных языках)
    const industrialSafetyTitles = [
      'Промышленная Безопасность',
      'Промышленная безопасность',
      'Industrial Safety',
      'Өнеркәсіптік қауіпсіздік'
    ];
    return industrialSafetyTitles.includes(courseTitle);
  };
  
  // Получает список выбранных категорий с информацией (название, цена, количество сотрудников)
  const getIndustrialSafetyCategoriesInfo = (categories: SelectedIndustrialSafetyCategories): IndustrialSafetyCategoryInfoWithCount[] => {
    const categoriesInfo: IndustrialSafetyCategoryInfoWithCount[] = [];
    
    if (categories.general?.selected) {
      categoriesInfo.push({
        label: 'Промышленная безопасность (общее требование)',
        price: loadedIndustrialSafetyPrices.general,
        employeesCount: categories.general.employeesCount ?? 1, // Разрешаем 0 для пустого поля
        key: 'general',
      });
    }
    
    if (categories.electro) {
      const categoryLabels: Record<IndustrialSafetySubcategory, string> = {
        'electro_1': 'Электробезопасность — 1 категория',
        'electro_2': 'Электробезопасность — 2 категория',
        'electro_3': 'Электробезопасность — 3 категория',
        'electro_4': 'Электробезопасность — 4 категория',
        'electro_5': 'Электробезопасность — 5 категория',
      };
      
      const priceMap: Record<IndustrialSafetySubcategory, number> = {
        'electro_1': loadedIndustrialSafetyPrices.electro_1,
        'electro_2': loadedIndustrialSafetyPrices.electro_2,
        'electro_3': loadedIndustrialSafetyPrices.electro_3,
        'electro_4': loadedIndustrialSafetyPrices.electro_4,
        'electro_5': loadedIndustrialSafetyPrices.electro_5,
      };
      
      (['electro_1', 'electro_2', 'electro_3', 'electro_4', 'electro_5'] as IndustrialSafetySubcategory[]).forEach((subcategory) => {
        if (categories.electro?.[subcategory]?.selected) {
          const selection = categories.electro[subcategory];
          categoriesInfo.push({
            label: categoryLabels[subcategory],
            price: priceMap[subcategory],
            employeesCount: selection?.employeesCount ?? 1, // Разрешаем 0 для пустого поля
            key: subcategory,
          });
        }
      });
    }
    
    return categoriesInfo;
  };
  
  // Получает человеческое название выбранных категорий/подкатегорий (для совместимости)
  const getIndustrialSafetyLabel = (categories: SelectedIndustrialSafetyCategories): string => {
    return getIndustrialSafetyCategoriesInfo(categories).map(c => c.label).join(', ');
  };
  
  // Вычисляет общую стоимость выбранных категорий промышленной безопасности
  const getIndustrialSafetyTotalPrice = (categories: SelectedIndustrialSafetyCategories): number => {
    return getIndustrialSafetyCategoriesInfo(categories).reduce((sum, cat) => sum + (cat.price * Math.max(1, cat.employeesCount)), 0);
  };
  
  // Переключает выбор категории "общее требование"
  const toggleGeneralCategory = () => {
    setSelectedIndustrialSafetyCategories(prev => ({
      ...prev,
      general: prev.general?.selected 
        ? undefined 
        : { selected: true, employeesCount: 1 },
    }));
    setIndustrialSafetyValidationError(null);
  };
  
  // Переключает выбор подкатегории электробезопасности
  const toggleElectroSubcategory = (subcategory: IndustrialSafetySubcategory) => {
    setSelectedIndustrialSafetyCategories(prev => {
      const currentElectro = prev.electro || {};
      const isSelected = currentElectro[subcategory]?.selected || false;
      
      return {
        ...prev,
        electro: isSelected
          ? { ...currentElectro, [subcategory]: undefined } as any
          : { ...currentElectro, [subcategory]: { selected: true, employeesCount: 1 } },
      };
    });
    setIndustrialSafetyValidationError(null);
  };

  // Обработчик покупки из модального окна детальной информации
  const handleBuyFromDetail = (course: (typeof courses)[0]) => {
    // Валидация для курса "Промышленная безопасность"
    if (isIndustrialSafetyCourse(course.title)) {
      const hasGeneral = selectedIndustrialSafetyCategories.general?.selected;
      const hasElectro = selectedIndustrialSafetyCategories.electro && 
        Object.values(selectedIndustrialSafetyCategories.electro).some(sel => sel?.selected);
      
      if (!hasGeneral && !hasElectro) {
        setIndustrialSafetyValidationError('Выберите хотя бы одну категорию');
        return;
      }
    }
    
    // Очищаем ошибку валидации
    setIndustrialSafetyValidationError(null);
    
    // Проверяем, выбран ли курс
    const isAlreadySelected = selectedCourses.some(
      (c) => c.title === course.title
    );

    if (!isAlreadySelected) {
      // Формируем объект курса для корзины
      const courseToAdd: SelectedCourse = {
        ...course,
        employeesCount: 1,
        certificateTemplateKey: course.certificateTemplateKey, // Сохраняем ключ шаблона сертификата
        courseNum: course.courseNum, // Сохраняем courseNum для дальнейшего использования
      };
      
      // Добавляем данные о промышленной безопасности, если это соответствующий курс
      if (isIndustrialSafetyCourse(course.title)) {
        const hasAnyCategory = selectedIndustrialSafetyCategories.general?.selected || 
          (selectedIndustrialSafetyCategories.electro && Object.values(selectedIndustrialSafetyCategories.electro).some(sel => sel?.selected));
        
        if (hasAnyCategory) {
          courseToAdd.industrialSafetyCategories = selectedIndustrialSafetyCategories;
          courseToAdd.industrialSafetyLabel = getIndustrialSafetyLabel(selectedIndustrialSafetyCategories);
        }
      }
      
      // Добавляем курс в корзину
      setSelectedCourses((prev) => [...prev, courseToAdd]);
    }

    // Закрываем модальное окно детальной информации
    handleCloseCourseDetail();

    // Всегда открываем корзину после покупки
    // Пользователь может выбрать еще курсы или сразу оформить заказ
    setTimeout(() => {
      setIsCartModalOpen(true);
    }, 200);
  };

  // Переход к форме покупки
  const handleProceedToCheckout = () => {
    setIsCartModalOpen(false);
    setIsFormModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsCartModalOpen(false);
    setIsFormModalOpen(false);
    setFormData({
      organizationName: "",
      bin: "",
      legalAddress: "",
      iban: "",
      bankName: "",
      bik: "",
      contactName: "",
      position: "",
      phone: "",
      email: "",
      employeesCount: 0,
      comment: "",
      agreedToTerms: false,
      agreedToPrivacy: false,
    });
    setFormErrors({});
    setSubmitSuccess(false);
    setInvoiceData(null);
    setIsBankNameAutoFilled(false);
  };

  // Ограничение ввода для разных типов полей
  const handleInputChange = (
    field: keyof CompanyForm,
    value: string | number | boolean
  ) => {
    let processedValue: string | number | boolean = value;
    const previousValue = formData[field];

    switch (field) {
      case "bin": {
        // Только цифры, максимум 12
        const filtered = String(value).replace(/\D/g, "");
        processedValue =
          filtered.length > 12 ? filtered.slice(0, 12) : filtered;
        break;
      }
      case "iban": {
        // Только латиница и цифры, максимум 20
        let filtered = String(value)
          .replace(/[^A-Z0-9]/gi, "")
          .toUpperCase();
        // Добавляем KZ автоматически только если поле было полностью пустым (null/undefined/пустая строка)
        // и пользователь начинает вводить символ, который не начинается с KZ
        const wasEmpty = !previousValue || String(previousValue) === "";
        if (filtered.length > 0 && !filtered.startsWith("KZ") && wasEmpty) {
          filtered = "KZ" + filtered;
        }
        // Если пользователь редактирует существующее значение, разрешаем полное редактирование
        processedValue =
          filtered.length > 20 ? filtered.slice(0, 20) : filtered;
        // Немедленно пытаемся автозаполнить банк
        setTimeout(() => {
          autoFillBankName(String(processedValue));
        }, 0);
        break;
      }
      case "bankName": {
        // Если пользователь вручную изменяет название банка, сбрасываем флаг автозаполнения
        setIsBankNameAutoFilled(false);
        processedValue = typeof value === "string" ? value : String(value);
        break;
      }
      case "bik": {
        // Только латиница верхний регистр и цифры, 8-9 символов
        const filtered = String(value)
          .replace(/[^A-Z0-9]/gi, "")
          .toUpperCase();
        processedValue = filtered.length > 9 ? filtered.slice(0, 9) : filtered;
        break;
      }
      case "phone": {
        // Только цифры, максимум 11
        const filtered = String(value).replace(/\D/g, "");
        processedValue =
          filtered.length > 11 ? filtered.slice(0, 11) : filtered;
        break;
      }
      case "contactName":
        // Только буквы и пробелы
        processedValue = String(value).replace(/[^А-Яа-яЁёA-Za-z\s]/g, "");
        break;
      case "organizationName":
        // Текст, цифры и кавычки
        processedValue = String(value).replace(
          /[^А-Яа-яЁёA-Za-z0-9\s""«»'']/g,
          ""
        );
        break;
      case "employeesCount": {
        // Только числа, от 1 до 50000
        const num = parseInt(String(value).replace(/\D/g, ""), 10);
        if (!isNaN(num)) {
          processedValue = Math.min(Math.max(1, num), 50000);
        } else if (String(value) === "" || String(value) === "0") {
          // Разрешаем пустое значение для возможности удаления
          processedValue = 0;
        } else {
          // Сохраняем предыдущее значение если ввод невалидный
          processedValue = formData.employeesCount || 0;
        }
        break;
      }
      case "comment": {
        // Максимум 500 символов
        const text = String(value);
        processedValue = text.length > 500 ? text.slice(0, 500) : text;
        break;
      }
      default:
        processedValue = String(value);
    }

    setFormData((prev) => ({ ...prev, [field]: processedValue }));
    // Очищаем ошибку при изменении поля
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  // Инициализация данных сертификатов при открытии формы или изменении выбранных курсов
  useEffect(() => {
    if (isFormModalOpen && !submitSuccess) {
      setCertificatesDraft((prev) => {
        const newCertificatesDraft: Record<string, Array<{ fullName: string; position: string }>> = { ...prev };
        let hasChanges = false;
        
        selectedCourses.forEach((course) => {
          // Инициализируем данные только для курсов с именными сертификатами (certificate_template)
          // Проверяем, что сертификат доступен и это именной шаблон (требует ФИО и должность)
          const isPersonalCert = course.certificateTemplateKey != null &&
            isPersonalCertificateTemplate(course.certificateTemplateKey);
          
          if (course.paymentType === "employee" && isPersonalCert) {
            if (isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories) {
              // Для промбезопасности создаем отдельные записи для каждой категории
              const categoriesInfo = getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories);
              categoriesInfo.forEach((catInfo) => {
                const categoryKey = `${course.title}_${catInfo.key}`;
                const existing = newCertificatesDraft[categoryKey] || [];
                const targetLength = catInfo.employeesCount;
                
                if (targetLength > 0) {
                  // Если данных еще нет, создаем пустые записи
                  if (existing.length === 0) {
                    newCertificatesDraft[categoryKey] = Array.from({ length: targetLength }, () => ({
                      fullName: "",
                      position: "",
                    }));
                    hasChanges = true;
                  } else if (existing.length !== targetLength) {
                    // Если количество изменилось - обновляем массив
                    if (targetLength > existing.length) {
                      // Добавляем пустые записи
                      newCertificatesDraft[categoryKey] = [
                        ...existing,
                        ...Array.from({ length: targetLength - existing.length }, () => ({
                          fullName: "",
                          position: "",
                        })),
                      ];
                    } else {
                      // Удаляем лишние записи
                      newCertificatesDraft[categoryKey] = existing.slice(0, targetLength);
                    }
                    hasChanges = true;
                  }
                }
              });
              
              // Удаляем старые записи для этого курса (если они были без разделения по категориям)
              if (newCertificatesDraft[course.title]) {
                delete newCertificatesDraft[course.title];
                hasChanges = true;
              }
            } else {
              // Для обычных курсов используем employeesCount
              const targetLength = course.employeesCount > 0 ? course.employeesCount : 0;
              
              if (targetLength > 0) {
                const existing = newCertificatesDraft[course.title] || [];
                
                // Если данных еще нет, создаем пустые записи
                if (existing.length === 0) {
                  newCertificatesDraft[course.title] = Array.from({ length: targetLength }, () => ({
                    fullName: "",
                    position: "",
                  }));
                  hasChanges = true;
                } else if (existing.length !== targetLength) {
                  // Если количество изменилось - обновляем массив
                  if (targetLength > existing.length) {
                    // Добавляем пустые записи
                    newCertificatesDraft[course.title] = [
                      ...existing,
                      ...Array.from({ length: targetLength - existing.length }, () => ({
                        fullName: "",
                        position: "",
                      })),
                    ];
                  } else {
                    // Удаляем лишние записи
                    newCertificatesDraft[course.title] = existing.slice(0, targetLength);
                  }
                  hasChanges = true;
                }
              }
            }
          }
        });
        
        // Удаляем данные для курсов, которых больше нет в selectedCourses
        Object.keys(newCertificatesDraft).forEach((key) => {
          const isRemoved = selectedCourses.every((course) => {
            if (isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories) {
              // Для промбезопасности проверяем все категории
              const categoriesInfo = getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories);
              return !categoriesInfo.some(cat => `${course.title}_${cat.key}` === key);
            } else {
              return course.title !== key;
            }
          });
          
          if (isRemoved) {
            delete newCertificatesDraft[key];
            hasChanges = true;
          }
        });
        
        return hasChanges ? newCertificatesDraft : prev;
      });
    }
  }, [selectedCourses.map(c => `${c.title}-${c.employeesCount}-${JSON.stringify(c.industrialSafetyCategories)}`).join(','), isFormModalOpen, submitSuccess]);

  // Обновление данных сотрудника для сертификата
  const updateCertificateEmployee = (
    courseTitle: string,
    index: number,
    field: "fullName" | "position",
    value: string
  ) => {
    setCertificatesDraft((prev) => {
      const courseData = prev[courseTitle] || [];
      const updated = [...courseData];
      if (updated[index]) {
        updated[index] = { ...updated[index], [field]: value };
      }
      return { ...prev, [courseTitle]: updated };
    });
  };

  // Валидация данных сертификатов
  const validateCertificatesDraft = (): boolean => {
    // Валидируем только курсы с именными сертификатами (certificate_template)
    // Проверяем, что сертификат доступен и это именной шаблон (требует ФИО и должность)
    for (const course of selectedCourses) {
      const isPersonalCert = course.certificateTemplateKey != null &&
        isPersonalCertificateTemplate(course.certificateTemplateKey);
      
      if (course.paymentType === "employee" && isPersonalCert) {
        if (isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories) {
          // Для промбезопасности валидируем каждую категорию отдельно
          const categoriesInfo = getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories);
          for (const catInfo of categoriesInfo) {
            const categoryKey = `${course.title}_${catInfo.key}`;
            const employees = certificatesDraft[categoryKey] || [];
            if (employees.length !== catInfo.employeesCount) {
              return false;
            }
            for (const employee of employees) {
              if (!employee.fullName.trim() || !employee.position.trim()) {
                return false;
              }
            }
          }
        } else {
          // Для обычных курсов
          const expectedCount = course.employeesCount > 0 ? course.employeesCount : 0;
          if (expectedCount > 0) {
            const employees = certificatesDraft[course.title] || [];
            if (employees.length !== expectedCount) {
              return false;
            }
            for (const employee of employees) {
              if (!employee.fullName.trim() || !employee.position.trim()) {
                return false;
              }
            }
          }
        }
      }
    }
    return true;
  };

  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    // organizationName
    if (!formData.organizationName.trim()) {
      errors.organizationName = t("landing.courses.form.errors.required");
    } else if (formData.organizationName.trim().length < 3) {
      errors.organizationName = t("landing.courses.form.errors.min3");
    } else if (
      !/^[А-Яа-яЁёA-Za-z0-9\s""«»'']+$/.test(formData.organizationName)
    ) {
      errors.organizationName = t("landing.courses.form.errors.onlyText");
    }

    // bin
    if (!formData.bin) {
      errors.bin = t("landing.courses.form.errors.required");
    } else if (formData.bin.length !== 12) {
      errors.bin = t("landing.courses.form.errors.bin12");
    }

    // legalAddress
    if (!formData.legalAddress.trim()) {
      errors.legalAddress = t("landing.courses.form.errors.required");
    } else if (formData.legalAddress.trim().length < 5) {
      errors.legalAddress = t("landing.courses.form.errors.min5");
    }

    // iban, bankName, bik — проверяем только если блок банковских реквизитов включён
    if (SHOW_BANK_DETAILS) {
      if (!formData.iban.trim()) {
        errors.iban = t("landing.courses.form.errors.required");
      } else if (!formData.iban.startsWith("KZ")) {
        errors.iban = t("landing.courses.form.errors.ibanKZ");
      } else if (formData.iban.length !== 20) {
        errors.iban = t("landing.courses.form.errors.iban20");
      } else if (!/^KZ[A-Z0-9]{18}$/.test(formData.iban)) {
        errors.iban = t("landing.courses.form.errors.ibanFormat");
      }

      if (!formData.bankName.trim()) {
        errors.bankName = t("landing.courses.form.errors.required");
      } else if (formData.bankName.trim().length < 3) {
        errors.bankName = t("landing.courses.form.errors.min3");
      }

      if (!formData.bik.trim()) {
        errors.bik = t("landing.courses.form.errors.required");
      } else if (formData.bik.length < 8 || formData.bik.length > 9) {
        errors.bik = t("landing.courses.form.errors.bikLength");
      } else if (!/^[A-Z0-9]{8,9}$/.test(formData.bik)) {
        errors.bik = t("landing.courses.form.errors.bikFormat");
      }
    }

    // contactName (ФИО контактного лица — без минимума символов)
    if (!formData.contactName.trim()) {
      errors.contactName = t("landing.courses.form.errors.required");
    } else if (!/^[А-Яа-яЁёA-Za-z\s]+$/.test(formData.contactName)) {
      errors.contactName = t("landing.courses.form.errors.onlyLetters");
    }

    // phone
    if (!formData.phone) {
      errors.phone = t("landing.courses.form.errors.required");
    } else if (formData.phone.length !== 11) {
      errors.phone = t("landing.courses.form.errors.phone11");
    } else if (formData.phone[0] !== "8" && formData.phone[0] !== "7") {
      errors.phone = t("landing.courses.form.errors.phoneStart");
    }

    // email
    if (!formData.email.trim()) {
      errors.email = t("landing.courses.form.errors.required");
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = t("landing.courses.form.errors.emailInvalid");
    }

    // agreedToTerms
    if (!formData.agreedToTerms) {
      errors.agreedToTerms = t("landing.courses.form.errors.agreedToTermsRequired");
    }

    // agreedToPrivacy
    if (!formData.agreedToPrivacy) {
      errors.agreedToPrivacy = t("landing.courses.form.errors.agreedToPrivacyRequired");
    }

    // employeesCount - теперь не требуется, т.к. количество задается для каждого курса в корзине

    // comment
    if (formData.comment && formData.comment.length > 500) {
      errors.comment = t("landing.courses.form.errors.commentMax");
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Валидируем количество сотрудников для всех курсов
    const hasInvalidCount = selectedCourses.some(
      (course) => course.employeesCount < 1
    );
    if (hasInvalidCount) {
      // Автоматически устанавливаем минимум 1 для всех курсов с невалидным количеством
      setSelectedCourses((prev) =>
        prev.map((c) => ({
          ...c,
          employeesCount: Math.max(1, c.employeesCount),
        }))
      );
    }

    if (!validateForm() || selectedCourses.length === 0) {
      return;
    }

    // Валидация данных сертификатов (только для курсов с доступными именными сертификатами)
    if (!validateCertificatesDraft()) {
      notify.warn(
        "Пожалуйста, заполните все поля для сертификатов (ФИО и должность для каждого сотрудника)"
      );
      return;
    }

    setIsSubmitting(true);
    setFormErrors({});

    // Формируем элементы счета для каждого курса
    const items: InvoiceItem[] = selectedCourses.map((course) => {
      const qty =
        course.paymentType === "company"
          ? 1
          : Math.max(1, course.employeesCount);

      // Для курса промышленной безопасности используем сумму цен категорий
      let pricePerItem = course.price;
      if (isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories) {
        pricePerItem = getIndustrialSafetyTotalPrice(course.industrialSafetyCategories);
      }

      const totalAmount =
        course.paymentType === "company" ? pricePerItem : pricePerItem * qty;

      return {
        courseName: course.title,
        courseCategory: course.category || null,
        pricePerEmployee: pricePerItem,
        employeesCount: qty, // 🔴 ВАЖНО: для company = 1
        paymentType: course.paymentType,
        totalAmount,
      };
    });

    // Вычисляем общую сумму
    const totalAmount = items.reduce((sum, item) => sum + item.totalAmount, 0);

    const invoice: InvoiceData = {
      invoiceNumber: generateInvoiceNumber(),
      invoiceDate: formatInvoiceDate(),
      items,
      totalAmount,
      currency: "KZT",
      companyName: formData.organizationName,
      bin: formData.bin,
      legalAddress: formData.legalAddress,
      iban: formData.iban,
      bankName: formData.bankName,
      bik: formData.bik,
      contactFullName: formData.contactName,
      contactPosition: formData.position || null,
      contactPhone: formData.phone,
      contactEmail: formData.email,
      comment: formData.comment || null,
    };

    setInvoiceData(invoice);
    setIsSubmitting(false);
    setSubmitSuccess(true);

    // Сохранение заявки на покупку курса.
    // TODO(backend): POST /functions/v1/course-purchase-requests — пока эндпоинта
    // нет, бросаем NotImplementedError, обрабатываем тихо: счёт уже сформирован,
    // пользователю достаточно invoice'а. См. report/PENDING_BACKEND_ENDPOINTS.md.
    try {
      // Полезная нагрузка собирается заранее, чтобы payload был виден в console.warn
      // и его легко было перенести в реальный POST, когда он появится.
      const firstCourse = selectedCourses[0];
      const payload = {
        course_title: firstCourse.title,
        course_category: firstCourse.category,
        employees_count: firstCourse.employeesCount,

        company_name: formData.organizationName,
        bin: formData.bin,
        legal_address: formData.legalAddress,
        iban: formData.iban,
        bank_name: formData.bankName,
        bic: formData.bik,

        contact_person: formData.contactName,
        contact_position: formData.position || null,
        contact_email: formData.email,
        contact_phone: formData.phone,

        comment: formData.comment || null,
        invoice_data: invoice,

        courses_data: selectedCourses.map((course) => ({
          title: course.title,
          category: course.category,
          description: course.description,
          price: course.price,
          paymentType: course.paymentType,
          employeesCount: Math.max(1, course.employeesCount),
          certificateTemplateKey: course.certificateTemplateKey ?? null,
          courseNum: course.courseNum,
          ...(course.industrialSafetyCategories && {
            industrialSafetyCategories: course.industrialSafetyCategories,
            industrialSafetyLabel: course.industrialSafetyLabel,
          }),
        })),

        certificates_draft:
          Object.keys(certificatesDraft).length > 0 ? certificatesDraft : null,

        organization_certificates_draft: (() => {
          const orgCertificates: Record<
            string,
            {
              required: boolean;
              status?: 'pending' | 'issued';
              certificate_id?: string;
              issued_at?: string;
              pdf_path?: string;
            }
          > = {};
          selectedCourses.forEach((course) => {
            const isOrgCert =
              course.certificateTemplateKey != null &&
              isOrganizationCertificateTemplate(course.certificateTemplateKey);
            if (isOrgCert) {
              orgCertificates[course.title] = {
                required: true,
                status: 'pending',
              };
            }
          });
          return Object.keys(orgCertificates).length > 0 ? orgCertificates : null;
        })(),

        status: 'pending',
      };

      const raw = await apiClient.post<unknown>(
        '/functions/v1/course-purchase-requests',
        payload,
      );
      const res = normalizeActionResult(raw);
      if (!res.ok) {
        throw new Error(res.error || 'Backend вернул ошибку при сохранении заявки');
      }
    } catch (err) {
      handleApiError(err, 'Не удалось сохранить заявку');
    }
  };

  return (
    <section
      id="courses"
      className="py-20 md:py-28 bg-gray-50 dark:bg-gray-800/50"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div
          data-animate="fade-up"
          className="text-center max-w-3xl mx-auto mb-16 md:mb-20"
        >
          <h2 className="font-bold text-3xl md:text-4xl lg:text-5xl mb-4 text-neutral dark:text-white">
            {t("landing.courses.title")}
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            {t("landing.courses.subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 max-w-7xl mx-auto">
          {courses.map((course, index) => (
            <div
              key={index}
              data-animate="fade-up"
              style={{ "--stagger-index": index } as any}
              className="flex"
            >
              <Card
                hover
                padding="none"
                className="overflow-hidden transition-all duration-300 ease-out transform hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] hover:shadow-blue-500/50 dark:hover:shadow-[0_0_40px_rgba(59,130,246,0.6)] flex flex-col w-full h-full cursor-pointer"
                data-testid={`card-course-${index + 1}`}
                onClick={() => handleOpenCourseDetail(course)}
              >
                <div className="relative w-full h-48 overflow-hidden">
                  <img
                    src={course.image}
                    alt={course.title}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      // Fallback на градиент, если изображение не загрузилось
                      const target = e.target as HTMLImageElement;
                      target.style.display = "none";
                      target.parentElement!.style.background =
                        "linear-gradient(135deg, #667eea 0%, #764ba2 100%)";
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent dark:from-gray-900 dark:via-transparent dark:to-transparent" />
                </div>

                <div className="flex-1 p-5 flex flex-col">
                  <Badge variant="neutral" className="mb-3 w-fit">
                    {course.category}
                  </Badge>

                  <h3 className="font-semibold text-base md:text-lg mb-2 line-clamp-2 text-neutral dark:text-white">
                    {course.title}
                  </h3>

                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-3 flex-1 line-clamp-2">
                    {course.description}
                  </p>

                  {/* Цена курса */}
                  <div className="mb-3">
                    <p className="text-lg font-bold text-primary">
                      {course.price
                        ? `${course.price.toLocaleString("ru-RU")} ₸`
                        : t("landing.courses.free")}
                    </p>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-gray-200 dark:border-gray-700 items-center">
                    <label
                      className="flex items-center gap-2 cursor-pointer flex-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isCourseSelected(course.title)}
                        onChange={() => toggleCourseSelection(course)}
                        className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary focus:ring-2"
                        data-testid={`checkbox-course-${index + 1}`}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {isCourseSelected(course.title) ? "Выбрано" : "Выбрать"}
                      </span>
                    </label>
                  </div>
                </div>
              </Card>
            </div>
          ))}
        </div>
      </div>

      {/* Плавающая кнопка корзины */}
      {selectedCourses.length > 0 && (
        <div
          className="fixed bottom-24 right-6 z-[10000]"
          data-cart-button="true"
        >
          <Button
            variant="primary"
            size="lg"
            className="shadow-lg gap-3 px-6 py-4 rounded-full"
            onClick={handleOpenCart}
          >
            <div className="relative">
              <ShoppingCart className="w-6 h-6" />
              {selectedCourses.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                  {selectedCourses.length}
                </span>
              )}
            </div>
            <div className="flex flex-col items-start">
              <span className="text-sm font-semibold">
                {selectedCourses.length}{" "}
                {selectedCourses.length === 1
                  ? "курс"
                  : selectedCourses.length < 5
                  ? "курса"
                  : "курсов"}
              </span>
              <span className="text-xs opacity-90">
                {getCartTotal().toLocaleString("ru-RU")} ₸
              </span>
            </div>
          </Button>
        </div>
      )}

      {/* Модальное окно корзины */}
      <Modal
        isOpen={isCartModalOpen}
        onClose={() => setIsCartModalOpen(false)}
        title="Корзина курсов"
        size="lg"
      >
        {selectedCourses.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-600 dark:text-gray-400">Корзина пуста</p>
          </div>
        ) : (
          <div className="space-y-4">
            {selectedCourses.map((course, index) => (
              <div
                key={index}
                className="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-3 gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 sm:block">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-gray-900 dark:text-white mb-1 break-words">
                          {course.title}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 break-words">
                          {course.category}
                        </p>
                      </div>
                      <button
                        onClick={() => removeCourseFromCart(course.title)}
                        className="text-red-500 hover:text-red-700 sm:ml-4 flex-shrink-0"
                        aria-label="Удалить из корзины"
                      >
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                    
                    {/* Отображение категорий промбезопасности с полями ввода количества сотрудников */}
                    {course.industrialSafetyCategories && (
                      <div className="mb-2 space-y-2">
                        {getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories).map((catInfo) => (
                          <div key={catInfo.key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs bg-gray-100 dark:bg-gray-800/50 rounded px-2 py-2 gap-2 sm:gap-0">
                            <div className="flex-1 min-w-0">
                              <span className="text-gray-700 dark:text-gray-300 break-words">
                                {catInfo.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 sm:ml-3">
                              <label className="text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                Кол-во:
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  catInfo.employeesCount === 0 || catInfo.employeesCount === null || catInfo.employeesCount === undefined
                                    ? ""
                                    : String(catInfo.employeesCount)
                                }
                                onChange={(e) => {
                                  const value = e.target.value;
                                  // Разрешаем пустую строку и только цифры
                                  if (value === "" || /^\d*$/.test(value)) {
                                    updateIndustrialSafetyCategoryEmployeesCount(course.title, catInfo.key, value);
                                  }
                                }}
                                onBlur={() => {
                                  const catData = getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories || {}).find(c => c.key === catInfo.key);
                                  if (catData) {
                                    handleIndustrialSafetyCategoryCountBlur(course.title, catInfo.key, catData.employeesCount);
                                  }
                                }}
                                className="w-16 px-2 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                              />
                              <span className="font-semibold text-gray-900 dark:text-white tabular-nums whitespace-nowrap">
                                {(catInfo.price * Math.max(1, catInfo.employeesCount)).toLocaleString("ru-RU")} ₸
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    <p className="text-sm text-gray-500 dark:text-gray-500">
                      Оплата:{" "}
                      {course.paymentType === "company"
                        ? "на организацию"
                        : "на сотрудника"}
                    </p>
                  </div>
                </div>
                {/* Поле количества сотрудников не показываем для промбезопасности, т.к. количество задается для каждой категории */}
                {!isIndustrialSafetyCourse(course.title) && (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
                    <div className="flex items-center gap-3">
                      <label className="text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        {course.paymentType === "company"
                          ? "Кол-во:"
                          : "Кол-во сотрудников:"}
                      </label>

                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          course.paymentType === "company"
                            ? "1"
                            : course.employeesCount === 0 || course.employeesCount === null || course.employeesCount === undefined
                            ? ""
                            : String(course.employeesCount)
                        }
                        disabled={course.paymentType === "company"}
                        onChange={(e) => {
                          if (course.paymentType === "employee") {
                            const value = e.target.value;
                            // Разрешаем пустую строку и только цифры
                            if (value === "" || /^\d*$/.test(value)) {
                              updateCourseEmployeesCount(course.title, value);
                            }
                          }
                        }}
                        onBlur={() => {
                          if (course.paymentType === "employee") {
                            handleEmployeesCountBlur(
                              course.title,
                              course.employeesCount
                            );
                          }
                        }}
                        className="w-20 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary disabled:opacity-50 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div className="text-left sm:text-right">
                      <>
                        <p className="text-lg font-bold text-primary tabular-nums whitespace-nowrap">
                          {(
                            course.price * Math.max(1, course.employeesCount)
                          ).toLocaleString("ru-RU")}{" "}
                          ₸
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {course.price.toLocaleString("ru-RU")} ₸ ×{" "}
                          {Math.max(1, course.employeesCount)}
                        </p>
                      </>
                    </div>
                  </div>
                )}
                {/* Для промбезопасности показываем только итоговую сумму */}
                {isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories && (
                  <div className="flex items-center justify-start sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="text-lg font-bold text-primary tabular-nums whitespace-nowrap">
                        {getIndustrialSafetyTotalPrice(course.industrialSafetyCategories).toLocaleString("ru-RU")}{" "}
                        ₸
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
              <div className="flex items-center justify-between">
                <span className="text-lg font-semibold text-gray-900 dark:text-white">
                  Итого:
                </span>
                <span className="text-2xl font-bold text-primary">
                  {getCartTotal().toLocaleString("ru-RU")} ₸
                </span>
              </div>
            </div>
            <ModalFooter>
              <Button variant="ghost" onClick={() => setIsCartModalOpen(false)}>
                Продолжить выбор
              </Button>
              <Button
                variant="primary"
                onClick={handleProceedToCheckout}
                className="gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                Оформить заказ
              </Button>
            </ModalFooter>
          </div>
        )}
      </Modal>

      {/* Модальное окно формы покупки */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={handleCloseModal}
        title={t("landing.courses.form.title")}
        size="lg"
      >
        {submitSuccess && invoiceData ? (
          <div className="max-h-[80vh] overflow-y-auto pr-2">
            <InvoicePreview
              invoice={invoiceData}
              onDownloadDocx={() => generateInvoiceDocx(invoiceData)}
            />
          </div>
        ) : selectedCourses.length > 0 ? (
          <form
            onSubmit={handleFormSubmit}
            className="space-y-6 max-h-[80vh] overflow-y-auto pr-2"
          >
            {/* Информация о выбранных курсах */}
            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 mb-4">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                Выбранные курсы:
              </p>
              <div className="space-y-3">
                {selectedCourses.map((course, index) => (
                  <div
                    key={index}
                    className="border-b border-gray-200 dark:border-gray-700 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-semibold text-gray-900 dark:text-white text-sm">
                          {course.title}
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                          {course.category}
                        </p>
                        
                        {/* Отображение категорий промбезопасности с ценами и количеством сотрудников */}
                        {course.industrialSafetyCategories && (
                          <div className="mt-1 mb-2 space-y-1">
                            {getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories).map((catInfo) => (
                              <div key={catInfo.key} className="flex items-center justify-between text-xs bg-gray-100 dark:bg-gray-800/50 rounded px-2 py-1">
                                <span className="text-gray-700 dark:text-gray-300">
                                  {catInfo.label} — {catInfo.employeesCount} шт.
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-white ml-2">
                                  {(catInfo.price * catInfo.employeesCount).toLocaleString("ru-RU")} ₸
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                          Оплата:{" "}
                          {course.paymentType === "company"
                            ? "на организацию"
                            : "на сотрудника"}
                        </p>
                      </div>
                      <div className="text-right">
                        {isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories ? (
                          <p className="text-sm font-bold text-primary">
                            {getIndustrialSafetyTotalPrice(course.industrialSafetyCategories).toLocaleString("ru-RU")}{" "}
                            ₸
                          </p>
                        ) : (
                          <p className="text-sm font-bold text-primary">
                            {(
                              course.price * Math.max(1, course.employeesCount)
                            ).toLocaleString("ru-RU")}{" "}
                            ₸
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    Итого:
                  </span>
                  <span className="text-lg font-bold text-primary">
                    {getCartTotal().toLocaleString("ru-RU")} ₸
                  </span>
                </div>
              </div>
            </div>

            {/* Данные для сертификатов - только для курсов с доступными сертификатами */}
            {selectedCourses.some((course) => course.certificateTemplateKey !== null) && (
              <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <h4 className="font-semibold text-gray-900 dark:text-white text-lg">
                  Данные для сертификатов
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Укажите данные для выдачи сертификатов. Эти данные будут использованы Super Admin для оформления сертификатов.
                </p>
                
                {selectedCourses
                  .filter((course) => {
                    // Показываем только курсы с доступными сертификатами
                    if (course.certificateTemplateKey === null) return false;
                    
                    if (isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories) {
                      return getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories)
                        .some(cat => cat.employeesCount > 0);
                    }
                    return course.employeesCount > 0;
                  })
                  .map((course) => {
                    // Проверяем тип сертификата
                    const isPersonalCert = isPersonalCertificateTemplate(course.certificateTemplateKey!);
                    const isOrgCert = isOrganizationCertificateTemplate(course.certificateTemplateKey!);
                    
                    // Для организационных сертификатов показываем только сообщение без полей
                    if (isOrgCert) {
                      return (
                        <div
                          key={course.title}
                          className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4"
                        >
                          <div className="flex items-start">
                            <div className="flex-shrink-0">
                              <svg className="h-5 w-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                              </svg>
                            </div>
                            <div className="ml-3">
                              <h5 className="font-semibold text-blue-900 dark:text-blue-200 text-base mb-1">
                                {course.title}
                              </h5>
                              <p className="text-sm text-blue-700 dark:text-blue-300">
                                Сертификат будет сгенерирован на организацию. Дополнительные данные сотрудников не требуются.
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    
                    // Для именных сертификатов показываем поля ФИО и должность
                    if (!isPersonalCert) {
                      // На всякий случай, если шаблон не определен
                      return null;
                    }
                    // Для промбезопасности показываем каждую категорию отдельно
                    if (isIndustrialSafetyCourse(course.title) && course.industrialSafetyCategories) {
                      const categoriesInfo = getIndustrialSafetyCategoriesInfo(course.industrialSafetyCategories);
                      return (
                        <div key={course.title} className="space-y-4">
                          <h5 className="font-semibold text-gray-900 dark:text-white text-base">
                            {course.title}
                          </h5>
                          {categoriesInfo.map((catInfo) => {
                            const categoryKey = `${course.title}_${catInfo.key}`;
                            const employees = certificatesDraft[categoryKey] || [];
                            return (
                              <div
                                key={catInfo.key}
                                className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-4"
                              >
                                <div>
                                  <h6 className="font-semibold text-gray-900 dark:text-white text-sm mb-1">
                                    {catInfo.label}
                                  </h6>
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Количество сертификатов: {catInfo.employeesCount}
                                  </p>
                                </div>
                                
                                <div className="space-y-3">
                                  {employees.map((employee, index) => (
                                    <div
                                      key={index}
                                      className="bg-white dark:bg-gray-900 p-3 rounded-lg border border-gray-200 dark:border-gray-700 space-y-2"
                                    >
                                      <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                        Сертификат №{index + 1}
                                      </p>
                                      <div>
                                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                          ФИО сотрудника <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                          type="text"
                                          value={employee.fullName}
                                          onChange={(e) =>
                                            updateCertificateEmployee(categoryKey, index, "fullName", e.target.value)
                                          }
                                          placeholder="Иванов Иван Иванович"
                                          className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors"
                                          disabled={isSubmitting}
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                          Должность <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                          type="text"
                                          value={employee.position}
                                          onChange={(e) =>
                                            updateCertificateEmployee(categoryKey, index, "position", e.target.value)
                                          }
                                          placeholder="Инженер"
                                          className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors"
                                          disabled={isSubmitting}
                                        />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    } else {
                      // Для обычных курсов
                      const employees = certificatesDraft[course.title] || [];
                      return (
                        <div
                          key={course.title}
                          className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-4"
                        >
                          <div>
                            <h5 className="font-semibold text-gray-900 dark:text-white text-base mb-1">
                              {course.title}
                            </h5>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              Количество сертификатов: {course.employeesCount}
                            </p>
                          </div>
                          
                          <div className="space-y-3">
                            {employees.map((employee, index) => (
                              <div
                                key={index}
                                className="bg-white dark:bg-gray-900 p-3 rounded-lg border border-gray-200 dark:border-gray-700 space-y-2"
                              >
                                <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                  Сертификат №{index + 1}
                                </p>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    ФИО сотрудника <span className="text-red-500">*</span>
                                  </label>
                                  <input
                                    type="text"
                                    value={employee.fullName}
                                    onChange={(e) =>
                                      updateCertificateEmployee(course.title, index, "fullName", e.target.value)
                                    }
                                    placeholder="Иванов Иван Иванович"
                                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors"
                                    disabled={isSubmitting}
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Должность <span className="text-red-500">*</span>
                                  </label>
                                  <input
                                    type="text"
                                    value={employee.position}
                                    onChange={(e) =>
                                      updateCertificateEmployee(course.title, index, "position", e.target.value)
                                    }
                                    placeholder="Инженер"
                                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors"
                                    disabled={isSubmitting}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                  })}
              </div>
            )}
            
            {/* Сообщение для курсов без доступных сертификатов */}
            {selectedCourses.some((course) => course.certificateTemplateKey === null) && (
              <div className="space-y-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                {selectedCourses
                  .filter((course) => course.certificateTemplateKey === null)
                  .map((course) => (
                    <div
                      key={course.title}
                      className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3"
                    >
                      <div className="flex items-start">
                        <div className="flex-shrink-0">
                          <svg className="h-5 w-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="ml-3">
                          <p className="text-sm text-yellow-800 dark:text-yellow-200">
                            <span className="font-semibold">{course.title}:</span> Сертификат пока недоступен для этого курса.
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {/* 1. Данные организации */}
            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900 dark:text-white text-lg">
                {t("landing.courses.form.organizationData")}
              </h4>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.organizationName")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.organizationName}
                  onChange={(e) =>
                    handleInputChange("organizationName", e.target.value)
                  }
                  placeholder='ТОО "Аккредитованный центр обучения"'
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.organizationName
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                  }`}
                  disabled={isSubmitting}
                />
                {formErrors.organizationName && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.organizationName}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.bin")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={formData.bin}
                  onChange={(e) => handleInputChange("bin", e.target.value)}
                  placeholder="123456789012"
                  maxLength={12}
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.bin
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                  }`}
                  disabled={isSubmitting}
                />
                {formErrors.bin && (
                  <p className="mt-1 text-sm text-red-500">{formErrors.bin}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.legalAddress")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.legalAddress}
                  onChange={(e) =>
                    handleInputChange("legalAddress", e.target.value)
                  }
                  placeholder="г. Алматы, ул. Примерная, д. 1"
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.legalAddress
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                  }`}
                  disabled={isSubmitting}
                />
                {formErrors.legalAddress && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.legalAddress}
                  </p>
                )}
              </div>
            </div>

            {/* 2. Банковские реквизиты — временно скрыто (SHOW_BANK_DETAILS) */}
            {SHOW_BANK_DETAILS && (
              <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <h4 className="font-semibold text-gray-900 dark:text-white text-lg">
                  {t("landing.courses.form.bankDetails")}
                </h4>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t("landing.courses.form.iban")}{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.iban}
                    onChange={(e) => handleInputChange("iban", e.target.value)}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pastedText = e.clipboardData.getData("text");
                      const filtered = pastedText
                        .replace(/[^A-Z0-9]/gi, "")
                        .toUpperCase()
                        .slice(0, 20);
                      let finalValue = filtered;
                      if (filtered.length > 0 && !filtered.startsWith("KZ")) {
                        finalValue = "KZ" + filtered;
                        finalValue =
                          finalValue.length > 20
                            ? finalValue.slice(0, 20)
                            : finalValue;
                      }
                      handleInputChange("iban", finalValue);
                      setTimeout(() => {
                        autoFillBankName(finalValue);
                      }, 10);
                    }}
                    onBlur={() => {
                      autoFillBankName(formData.iban);
                    }}
                    placeholder="KZ123456789012345678"
                    maxLength={20}
                    className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white uppercase focus:outline-none focus:ring-2 transition-colors ${
                      formErrors.iban
                        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                        : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                    }`}
                    disabled={isSubmitting}
                  />
                  {formErrors.iban && (
                    <p className="mt-1 text-sm text-red-500">{formErrors.iban}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t("landing.courses.form.bankName")}{" "}
                    <span className="text-red-500">*</span>
                    {isBankNameAutoFilled && (
                      <span className="ml-2 text-xs text-green-600 dark:text-green-400 font-normal">
                        (автозаполнено)
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={formData.bankName}
                    onChange={(e) =>
                      handleInputChange("bankName", e.target.value)
                    }
                    placeholder="АО 'Народный Банк Казахстана'"
                    readOnly={isBankNameAutoFilled}
                    className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                      formErrors.bankName
                        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                        : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                    } ${
                      isBankNameAutoFilled
                        ? "bg-gray-50 dark:bg-gray-900/50 cursor-not-allowed"
                        : ""
                    }`}
                    disabled={isSubmitting}
                  />
                  {formErrors.bankName && (
                    <p className="mt-1 text-sm text-red-500">
                      {formErrors.bankName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    БИК <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.bik}
                    onChange={(e) => handleInputChange("bik", e.target.value)}
                    placeholder="CASPKKZA"
                    maxLength={9}
                    className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white uppercase focus:outline-none focus:ring-2 transition-colors ${
                      formErrors.bik
                        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                        : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                    }`}
                    disabled={isSubmitting}
                  />
                  {formErrors.bik && (
                    <p className="mt-1 text-sm text-red-500">{formErrors.bik}</p>
                  )}
                </div>
              </div>
            )}

            {/* 3. Контактное лицо */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h4 className="font-semibold text-gray-900 dark:text-white text-lg">
                {t("landing.courses.form.contactPerson")}
              </h4>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.contactName")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.contactName}
                  onChange={(e) =>
                    handleInputChange("contactName", e.target.value)
                  }
                  placeholder="Иванов Максим Юрьевич"
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.contactName
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                  }`}
                  disabled={isSubmitting}
                />
                {formErrors.contactName && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.contactName}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.position")}
                </label>
                <input
                  type="text"
                  value={formData.position || ""}
                  onChange={(e) =>
                    handleInputChange("position", e.target.value)
                  }
                  placeholder={t("landing.courses.form.position")}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary transition-colors"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.phone")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={formData.phone}
                  onChange={(e) => handleInputChange("phone", e.target.value)}
                  placeholder="87773842929"
                  maxLength={11}
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.phone
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                  }`}
                  disabled={isSubmitting}
                />
                {formErrors.phone && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.email")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="skillpass.aslan@gmail.com"
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.email
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                  }`}
                  disabled={isSubmitting}
                />
                {formErrors.email && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.email}
                  </p>
                )}
              </div>

              {/* Чекбокс согласия с офертой */}
              <div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.agreedToTerms}
                    onChange={(e) => handleInputChange("agreedToTerms", e.target.checked)}
                    className={`mt-1 h-4 w-4 rounded text-primary focus:ring-2 cursor-pointer disabled:cursor-not-allowed transition-colors ${
                      formErrors.agreedToTerms
                        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                        : "border-gray-300 dark:border-gray-600 focus:ring-primary"
                    }`}
                    disabled={isSubmitting}
                  />
                  <div className="flex-1">
                    <span className={`text-sm ${
                      formErrors.agreedToTerms
                        ? "text-red-500 dark:text-red-400"
                        : "text-gray-700 dark:text-gray-300"
                    }`}>
                      {t("landing.courses.form.agreedToTerms")}{" "}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const currentLang = i18n.language.startsWith('kz') ? 'kz' : 'ru';
                          setOfferLanguage(currentLang);
                          setIsOfferModalOpen(true);
                        }}
                        className="text-primary hover:text-primary/80 underline inline-block"
                      >
                        {t("landing.footer.publicOffer")}
                      </button>
                    </span>
                  </div>
                </label>
                {formErrors.agreedToTerms && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.agreedToTerms}
                  </p>
                )}
              </div>

              {/* Чекбокс согласия с политикой конфиденциальности */}
              <div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.agreedToPrivacy}
                    onChange={(e) => handleInputChange("agreedToPrivacy", e.target.checked)}
                    className={`mt-1 h-4 w-4 rounded text-primary focus:ring-2 cursor-pointer disabled:cursor-not-allowed transition-colors ${
                      formErrors.agreedToPrivacy
                        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                        : "border-gray-300 dark:border-gray-600 focus:ring-primary"
                    }`}
                    disabled={isSubmitting}
                  />
                  <div className="flex-1">
                    <span className={`text-sm ${
                      formErrors.agreedToPrivacy
                        ? "text-red-500 dark:text-red-400"
                        : "text-gray-700 dark:text-gray-300"
                    }`}>
                      {t("landing.courses.form.agreedToPrivacy")}{" "}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setIsPrivacyModalOpen(true);
                        }}
                        className="text-primary hover:text-primary/80 underline inline-block"
                      >
                        {t("landing.footer.privacy")}
                      </button>
                    </span>
                  </div>
                </label>
                {formErrors.agreedToPrivacy && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.agreedToPrivacy}
                  </p>
                )}
              </div>
            </div>

            {/* 4. Доп. данные */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h4 className="font-semibold text-gray-900 dark:text-white text-lg">
                {t("landing.courses.form.additionalData")}
              </h4>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("landing.courses.form.comment")}{" "}
                  {t("landing.courses.form.optional") && (
                    <span className="text-gray-500 text-xs">
                      ({t("landing.courses.form.optional")})
                    </span>
                  )}
                </label>
                <textarea
                  value={formData.comment || ""}
                  onChange={(e) => handleInputChange("comment", e.target.value)}
                  rows={4}
                  placeholder={t("landing.courses.form.commentPlaceholder")}
                  maxLength={500}
                  className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 transition-colors resize-none ${
                    formErrors.comment
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                  }`}
                  disabled={isSubmitting}
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {formData.comment?.length || 0} / 500{" "}
                  {t("landing.courses.form.characters")}
                </p>
                {formErrors.comment && (
                  <p className="mt-1 text-sm text-red-500">
                    {formErrors.comment}
                  </p>
                )}
              </div>
            </div>

            <ModalFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={handleCloseModal}
                disabled={isSubmitting}
              >
                {t("landing.courses.form.cancel")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
                className="gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Отправка...
                  </>
                ) : (
                  t("landing.courses.form.submit")
                )}
              </Button>
            </ModalFooter>
          </form>
        ) : null}
      </Modal>

      {/* Модальное окно детальной информации о курсе */}
      <Modal
        isOpen={isCourseDetailModalOpen}
        onClose={handleCloseCourseDetail}
        title={selectedCourseForDetail?.title || ""}
        size="lg"
      >
        {selectedCourseForDetail && (
          <div className="space-y-6">
            {/* Изображение курса */}
            <div className="relative w-full h-64 rounded-lg overflow-hidden">
              <img
                src={selectedCourseForDetail.image}
                alt={selectedCourseForDetail.title}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = "none";
                  target.parentElement!.style.background =
                    "linear-gradient(135deg, #667eea 0%, #764ba2 100%)";
                }}
              />
            </div>

            {/* Категория */}
            <div>
              <Badge variant="neutral" className="w-fit">
                {selectedCourseForDetail.category}
              </Badge>
            </div>

            {/* Описание */}
            <div>
              <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Описание
              </h4>
              {loadingCourseDescription ? (
                <div className="text-gray-500 dark:text-gray-400">Загрузка...</div>
              ) : (
                <p className="text-gray-600 dark:text-gray-400 whitespace-pre-line">
                  {courseDescriptionFromDB || selectedCourseForDetail.fullDescription || selectedCourseForDetail.description}
                </p>
              )}
            </div>

            {/* Вкладки с дополнительной информацией о курсе */}
            {(() => {
              const tabsContent = getCourseTabsContent(selectedCourseForDetail.courseNum);
              return (
                <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                  {/* Заголовки вкладок */}
                  <div className="flex border-b border-gray-200 dark:border-gray-700 -mb-px space-x-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('sample')}
                      className={`
                        px-4 py-2 text-sm font-medium transition-colors
                        ${activeTab === 'sample'
                          ? 'text-primary border-b-2 border-primary'
                          : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }
                      `}
                    >
                      Пример документа
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('who')}
                      className={`
                        px-4 py-2 text-sm font-medium transition-colors
                        ${activeTab === 'who'
                          ? 'text-primary border-b-2 border-primary'
                          : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }
                      `}
                    >
                      Кому нужно выдавать этот документ
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('requirements')}
                      className={`
                        px-4 py-2 text-sm font-medium transition-colors
                        ${activeTab === 'requirements'
                          ? 'text-primary border-b-2 border-primary'
                          : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }
                      `}
                    >
                      Требования
                    </button>
                  </div>

                  {/* Контент вкладок */}
                  <div className="mt-4">
                    {activeTab === 'sample' && (
                      <div>
                        {tabsContent.sampleDocUrl ? (
                          <div className="space-y-3">
                            {tabsContent.sampleDocType === 'pdf' && (
                              <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                                <iframe
                                  src={tabsContent.sampleDocUrl}
                                  className="w-full h-96"
                                  title="Пример документа"
                                />
                              </div>
                            )}
                            <div>
                              <a
                                href={tabsContent.sampleDocUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
                              >
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                                  />
                                </svg>
                                Открыть пример
                              </a>
                            </div>
                          </div>
                        ) : (
                          <p className="text-gray-500 dark:text-gray-400 text-sm">
                            Пример документа будет добавлен
                          </p>
                        )}
                      </div>
                    )}

                    {activeTab === 'who' && (
                      <div>
                        {tabsContent.whoNeeds ? (
                          <div className="space-y-2">
                            {Array.isArray(tabsContent.whoNeeds) ? (
                              <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400">
                                {tabsContent.whoNeeds.map((item, index) => (
                                  <li key={index}>{item}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-gray-600 dark:text-gray-400 whitespace-pre-line">
                                {tabsContent.whoNeeds}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-gray-500 dark:text-gray-400 text-sm">
                            Информация будет добавлена
                          </p>
                        )}
                      </div>
                    )}

                    {activeTab === 'requirements' && (
                      <div>
                        {tabsContent.requirements ? (
                          <div className="space-y-2">
                            {Array.isArray(tabsContent.requirements) ? (
                              <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400">
                                {tabsContent.requirements.map((item, index) => (
                                  <li key={index}>{item}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-gray-600 dark:text-gray-400 whitespace-pre-line">
                                {tabsContent.requirements}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-gray-500 dark:text-gray-400 text-sm">
                            Информация будет добавлена
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Блок выбора категорий промышленной безопасности (только для курса "Промышленная безопасность") */}
            {isIndustrialSafetyCourse(selectedCourseForDetail.title) && (
              <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                  Категории промышленной безопасности
                </h4>
                
                {/* Вкладки навигации */}
                <div className="flex gap-2 mb-4 border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setIndustrialSafetyActiveTab('general')}
                    className={`px-3 md:px-4 py-2 text-xs md:text-sm font-medium transition-colors border-b-2 whitespace-nowrap flex-shrink-0 ${
                      industrialSafetyActiveTab === 'general'
                        ? 'border-primary text-primary dark:text-primary'
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    Промышленная безопасность
                  </button>
                  <button
                    type="button"
                    onClick={() => setIndustrialSafetyActiveTab('electro')}
                    className={`px-3 md:px-4 py-2 text-xs md:text-sm font-medium transition-colors border-b-2 whitespace-nowrap flex-shrink-0 ${
                      industrialSafetyActiveTab === 'electro'
                        ? 'border-primary text-primary dark:text-primary'
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    Электробезопасность
                  </button>
                </div>
                
                {/* Контент вкладки "Промышленная безопасность" */}
                {industrialSafetyActiveTab === 'general' && (
                  <div className="space-y-3">
                    <div className="border border-gray-300 dark:border-gray-600 rounded-lg p-3">
                      <div className="flex items-start">
                        <input
                          type="checkbox"
                          checked={selectedIndustrialSafetyCategories.general?.selected || false}
                          onChange={toggleGeneralCategory}
                          className="mt-1 mr-3"
                        />
                        <div className="flex-1">
                          <span className="text-sm font-medium text-gray-900 dark:text-white block">
                            Промышленная безопасность (общее требование)
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Контент вкладки "Электробезопасность" - Аккордеон */}
                {industrialSafetyActiveTab === 'electro' && (
                  <div className="space-y-2">
                    {/* Кнопка "Выбрать все категории электробезопасности" */}
                    <div className="mb-3">
                      <button
                        type="button"
                        onClick={() => {
                          const allSelected = electroCategoriesData.every(({ key }) => 
                            selectedIndustrialSafetyCategories.electro?.[key]?.selected
                          );
                          
                          if (allSelected) {
                            // Если все выбраны - снимаем выбор со всех
                            setSelectedIndustrialSafetyCategories(prev => ({
                              ...prev,
                              electro: {},
                            }));
                          } else {
                            // Если не все выбраны - выбираем все категории
                            const newElectro: Partial<Record<IndustrialSafetySubcategory, IndustrialSafetyCategorySelection>> = {};
                            electroCategoriesData.forEach(({ key }) => {
                              newElectro[key] = { selected: true, employeesCount: 1 };
                            });
                            setSelectedIndustrialSafetyCategories(prev => ({
                              ...prev,
                              electro: newElectro,
                            }));
                          }
                          setIndustrialSafetyValidationError(null);
                        }}
                        className="w-full px-3 py-2 text-sm font-medium text-primary border border-primary rounded-lg hover:bg-primary/10 dark:hover:bg-primary/20 transition-colors"
                      >
                        {electroCategoriesData.every(({ key }) => 
                          selectedIndustrialSafetyCategories.electro?.[key]?.selected
                        ) ? (
                          '❌ Снять выбор со всех категорий электробезопасности'
                        ) : (
                          '✅ Выбрать все категории электробезопасности'
                        )}
                      </button>
                    </div>
                    
                    {electroCategoriesData.map(({ key, label, voltageInfo, categoryClass }) => {
                      const isExpanded = expandedElectroCategories.has(key);
                      const isSelected = selectedIndustrialSafetyCategories.electro?.[key]?.selected || false;
                      
                      return (
                        <div
                          key={key}
                          className={`border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden ${categoryClass}`}
                        >
                          {/* Заголовок аккордеона */}
                          <div className="flex items-center justify-between gap-3 p-3">
                            <div className="flex items-center flex-1 gap-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  toggleElectroSubcategory(key);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-0.5"
                              />
                              <span
                                className="text-sm font-medium block flex-1 cursor-pointer"
                                onClick={() => toggleElectroCategoryExpand(key)}
                              >
                                Электробезопасность — {label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium px-2 py-1 bg-black/20 dark:bg-white/20 backdrop-blur-sm rounded whitespace-nowrap">
                                {voltageInfo}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleElectroCategoryExpand(key)}
                                className="opacity-80 hover:opacity-100 transition-all"
                                aria-label={isExpanded ? 'Свернуть' : 'Развернуть'}
                              >
                                <svg
                                  className={`w-5 h-5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 9l-7 7-7-7"
                                  />
                                </svg>
                              </button>
                            </div>
                          </div>
                          
                          {/* Контент аккордеона (раскрываемая часть) */}
                          {isExpanded && (
                            <div className="px-3 pb-3 pt-0 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
                              <div className="pt-3 text-sm">
                                <p className="font-medium mb-1">
                                  Категория {label.split(' ')[0]}. Электробезопасность
                                </p>
                                <p className="text-xs opacity-90">
                                  {voltageInfo === 'до 1000 В' 
                                    ? 'Присваивается персоналу, работающему с электроустановками напряжением до 1000 В.'
                                    : 'Присваивается персоналу, работающему с электроустановками напряжением свыше 1000 В.'}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                
                {/* Отображение выбранных значений */}
                {(selectedIndustrialSafetyCategories.general?.selected || (selectedIndustrialSafetyCategories.electro && Object.values(selectedIndustrialSafetyCategories.electro).some(sel => sel?.selected))) && (
                  <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <p className="text-sm text-blue-900 dark:text-blue-200 mb-2">
                      <span className="font-medium">Выбрано:</span>
                    </p>
                    <div className="space-y-1">
                      {getIndustrialSafetyCategoriesInfo(selectedIndustrialSafetyCategories).map((catInfo) => (
                        <p key={catInfo.key} className="text-xs text-blue-800 dark:text-blue-300">
                          {catInfo.label} — {catInfo.employeesCount} шт. × {catInfo.price.toLocaleString("ru-RU")} ₸ = {(catInfo.price * catInfo.employeesCount).toLocaleString("ru-RU")} ₸
                        </p>
                      ))}
                      <p className="text-sm font-semibold text-blue-900 dark:text-blue-200 mt-2 pt-2 border-t border-blue-200 dark:border-blue-700">
                        Итого: {getIndustrialSafetyTotalPrice(selectedIndustrialSafetyCategories).toLocaleString("ru-RU")} ₸
                      </p>
                    </div>
                  </div>
                )}
                
                {/* Ошибка валидации */}
                {industrialSafetyValidationError && (
                  <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                    <p className="text-sm text-red-600 dark:text-red-400">
                      {industrialSafetyValidationError}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Информация о цене и оплате */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Цена:
                </span>
                <span className="text-2xl font-bold text-primary">
                  {isIndustrialSafetyCourse(selectedCourseForDetail.title) && 
                   (selectedIndustrialSafetyCategories.general?.selected || 
                    (selectedIndustrialSafetyCategories.electro && Object.values(selectedIndustrialSafetyCategories.electro).some(sel => sel?.selected))) ? (
                    `${getIndustrialSafetyTotalPrice(selectedIndustrialSafetyCategories).toLocaleString("ru-RU")} ₸`
                  ) : selectedCourseForDetail.price ? (
                    `${selectedCourseForDetail.price.toLocaleString("ru-RU")} ₸`
                  ) : (
                    "Бесплатно"
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Тип оплаты:
                </span>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {selectedCourseForDetail.paymentType === "company"
                    ? "Оплата на организацию"
                    : "Оплата на сотрудника"}
                </span>
              </div>
            </div>

            {/* Кнопка покупки */}
            <ModalFooter>
              <Button variant="ghost" onClick={handleCloseCourseDetail}>
                Закрыть
              </Button>
              <Button
                variant="primary"
                onClick={() => handleBuyFromDetail(selectedCourseForDetail)}
                className="gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                {isCourseSelected(selectedCourseForDetail.title)
                  ? "В корзине"
                  : "Купить"}
              </Button>
            </ModalFooter>
          </div>
        )}
      </Modal>

      {/* Модальное окно договора оферты */}
      <Modal
        isOpen={isOfferModalOpen}
        onClose={() => setIsOfferModalOpen(false)}
        title={t("landing.footer.publicOffer")}
        size="xl"
      >
        <div className="space-y-4">
          {/* Переключатель языков */}
          <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-4">
            <button
              onClick={() => setOfferLanguage('kz')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                offerLanguage === 'kz'
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              Қазақша
            </button>
            <button
              onClick={() => setOfferLanguage('ru')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                offerLanguage === 'ru'
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              Русский
            </button>
          </div>

          {/* Текст оферты */}
          <div className="max-h-[60vh] overflow-y-auto">
            <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {PUBLIC_OFFER[offerLanguage]}
            </pre>
          </div>
        </div>
      </Modal>

      {/* Модальное окно политики конфиденциальности */}
      <Modal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        title={t("landing.footer.privacy")}
        size="xl"
      >
        <div className="max-h-[60vh] overflow-y-auto">
          <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {PRIVACY_POLICY_TEXT}
          </pre>
        </div>
      </Modal>
    </section>
  );
}
