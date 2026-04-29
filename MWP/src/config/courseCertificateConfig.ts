/**
 * Конфигурация привязки курсов к шаблонам сертификатов
 * 
 * Правила:
 * - Курс "Безопасность и Охрана Труда (БиОТ)" → certificate_template (именной)
 * - Курс "Антитеррористическая защищенность" → certificate_template_org (на организацию)
 * - Все остальные курсы → null (сертификаты недоступны)
 */

export type CertificateTemplateKey = 'certificate_template' | 'certificate_template_org' | null;

/**
 * Тип шаблона сертификата
 */
export enum CertificateTemplateType {
  /** Именной сертификат (ФИО + должность) */
  PERSONAL = 'certificate_template',
  /** Сертификат на организацию (только организация) */
  ORGANIZATION = 'certificate_template_org',
}

/**
 * Маппинг названий курсов на ключи шаблонов сертификатов
 * Используется для строгой привязки курсов → шаблоны
 */
const COURSE_TITLE_TO_TEMPLATE_KEY: Record<string, CertificateTemplateKey> = {
  // БиОТ - именной сертификат
  'Безопасность и Охрана Труда': CertificateTemplateType.PERSONAL,
  'Безопасность и охрана труда': CertificateTemplateType.PERSONAL,
  'Safety and Labor Protection': CertificateTemplateType.PERSONAL, // EN
  'Еңбекті қорғау және қауіпсіздік': CertificateTemplateType.PERSONAL, // KZ
  
  // Антитеррор - сертификат на организацию
  'Антитеррористическая защищенность': CertificateTemplateType.ORGANIZATION,
  'Antiterrorist Security': CertificateTemplateType.ORGANIZATION, // EN
  'Антитерроризмдік қорғаныш': CertificateTemplateType.ORGANIZATION, // KZ
  
  // Все остальные курсы - сертификаты недоступны (явно указаны null для ясности)
  'Антикоррупционная система': null,
  'Буллинг': null,
  'Гражданская оборона': null,
  'Инклюзивность': null,
  'Кибербезопасность': null,
  'Парамедика': null,
  'Пожарно Технический Минимум': null,
  'ПТМ': null,
  'Промышленная Безопасность': null,
  'Промышленная безопасность': null,
  'Санитарно-эпидемиологическая защищённость': null,
  'Согласительная комиссия': null,
  'Электробезопасность': null,
};

/**
 * Маппинг courseNum (course1, course2, ...) на ключи шаблонов сертификатов
 * Это основной источник истины для привязки курсов к шаблонам
 */
const COURSE_NUM_TO_TEMPLATE_KEY: Record<string, CertificateTemplateKey> = {
  course1: null, // Антикоррупционная система
  course2: CertificateTemplateType.ORGANIZATION, // Антитеррористическая защищенность
  course3: CertificateTemplateType.PERSONAL, // Безопасность и Охрана Труда (БиОТ)
  course4: null, // Буллинг
  course5: null, // Гражданская оборона
  course6: null, // Инклюзивность
  course7: null, // Кибербезопасность
  course8: null, // Парамедика
  course9: null, // ПТМ
  course10: null, // Промышленная безопасность
  course11: null, // СЭЗ
  course12: null, // Согласительная комиссия
};

/**
 * Получить ключ шаблона сертификата для курса
 * 
 * Функция проверяет несколько источников (courseNum, title) для надежности.
 * Это единая точка входа для определения доступности сертификатов.
 * 
 * @param courseIdentifier - может быть courseNum (course1, course2, ...) или title курса
 * @returns ключ шаблона или null если сертификат недоступен
 */
export function getCertificateTemplateKeyByCourse(
  courseIdentifier: string
): CertificateTemplateKey {
  // Сначала проверяем по courseNum (основной источник)
  if (courseIdentifier.startsWith('course')) {
    const templateKey = COURSE_NUM_TO_TEMPLATE_KEY[courseIdentifier];
    if (templateKey !== undefined) {
      return templateKey;
    }
  }
  
  // Если не найдено, проверяем по названию курса (fallback для надежности)
  const templateKeyByTitle = COURSE_TITLE_TO_TEMPLATE_KEY[courseIdentifier];
  if (templateKeyByTitle !== undefined) {
    return templateKeyByTitle;
  }
  
  // Если ничего не найдено - возвращаем null (сертификат недоступен)
  console.warn(
    `[getCertificateTemplateKeyByCourse] Курс "${courseIdentifier}" не найден в конфигурации. ` +
    `Сертификат будет недоступен.`
  );
  return null;
}

/**
 * Проверить, доступен ли сертификат для курса
 * 
 * @param courseIdentifier - может быть courseNum или title курса
 * @returns true если сертификат доступен, false если нет
 */
export function isCertificateAvailableForCourse(courseIdentifier: string): boolean {
  return getCertificateTemplateKeyByCourse(courseIdentifier) !== null;
}

/**
 * Проверить, является ли шаблон именным (требует ФИО и должность)
 * 
 * @param templateKey - ключ шаблона
 * @returns true если шаблон именной (certificate_template), false иначе
 */
export function isPersonalCertificateTemplate(templateKey: CertificateTemplateKey): boolean {
  return templateKey === CertificateTemplateType.PERSONAL;
}

/**
 * Проверить, является ли шаблон организационным (требует только организацию)
 * 
 * @param templateKey - ключ шаблона
 * @returns true если шаблон организационный (certificate_template_org), false иначе
 */
export function isOrganizationCertificateTemplate(templateKey: CertificateTemplateKey): boolean {
  return templateKey === CertificateTemplateType.ORGANIZATION;
}

/**
 * Маппинг категорий курсов на шаблоны сертификатов (для org-admin)
 * Используется когда нет точного названия, но есть category
 */
const COURSE_CATEGORY_TO_TEMPLATE_KEY: Record<string, CertificateTemplateKey> = {
  // БиОТ - по категории
  'Охрана труда': CertificateTemplateType.PERSONAL,
  'Безопасность и Охрана Труда': CertificateTemplateType.PERSONAL,
  'Labor Protection': CertificateTemplateType.PERSONAL, // EN
  'Еңбекті қорғау': CertificateTemplateType.PERSONAL, // KZ
  
  // Антитеррор - по категории
  'Антитеррор': CertificateTemplateType.ORGANIZATION,
  'Антитеррористическая защищенность': CertificateTemplateType.ORGANIZATION,
  'Antiterrorist Security': CertificateTemplateType.ORGANIZATION, // EN
  'Антитерроризмдік қорғаныш': CertificateTemplateType.ORGANIZATION, // KZ
};

/**
 * Универсальная функция для определения templateKey по курсу из БД
 * Проверяет title и category курса
 * 
 * @param courseTitle - название курса
 * @param courseCategory - категория курса (опционально)
 * @returns ключ шаблона или null
 */
export function getCertificateTemplateKeyByCourseFromDB(
  courseTitle: string,
  courseCategory?: string | null
): CertificateTemplateKey {
  // Сначала проверяем по title (точнее)
  const byTitle = getCertificateTemplateKeyByCourse(courseTitle);
  if (byTitle !== null) {
    return byTitle;
  }
  
  // Если не найдено, проверяем по category
  if (courseCategory) {
    const categoryLower = courseCategory.toLowerCase();
    for (const [key, value] of Object.entries(COURSE_CATEGORY_TO_TEMPLATE_KEY)) {
      if (key.toLowerCase() === categoryLower || categoryLower.includes(key.toLowerCase()) || key.toLowerCase().includes(categoryLower)) {
        return value;
      }
    }
  }
  
  return null;
}

/**
 * Маппинг разрешенных курсов для org-admin
 * Используется для фильтрации dropdown и валидации
 */
export const CERTIFICATE_COURSE_MAP = {
  biot: {
    allowedTab: 'personal' as const,
    templateKey: CertificateTemplateType.PERSONAL,
    // Ключи для поиска курса (по title или category)
    titles: ['Безопасность и Охрана Труда', 'Безопасность и охрана труда', 'Safety and Labor Protection'],
    categories: ['Охрана труда', 'Безопасность и Охрана Труда'],
  },
  antiterror: {
    allowedTab: 'org' as const,
    templateKey: CertificateTemplateType.ORGANIZATION,
    // Ключи для поиска курса (по title или category)
    titles: ['Антитеррористическая защищенность', 'Antiterrorist Security'],
    categories: ['Антитеррор', 'Антитеррористическая защищенность'],
  },
} as const;

/**
 * Whitelist разрешенных курсов для выдачи сертификатов
 * Определяет, для каких курсов можно выдавать сертификат на конкретной вкладке
 * НЕ используется для фильтрации dropdown - только для проверки разрешения выдачи
 */
export const ISSUE_WHITELIST = {
  personal: new Set<string>(['biot']), // course_key или course_id БиОТ
  org: new Set<string>(['antiterror']), // course_key или course_id Антитеррора
} as const;

/**
 * Определить ключ курса для проверки в whitelist
 * Использует title и category для определения соответствия БиОТ или Антитеррору
 * 
 * @param courseTitle - название курса
 * @param courseCategory - категория курса (опционально)
 * @returns ключ курса ('biot' | 'antiterror' | null)
 */
export function getCourseKeyForWhitelist(
  courseTitle: string,
  courseCategory?: string | null
): 'biot' | 'antiterror' | null {
  const titleLower = courseTitle.toLowerCase();
  const categoryLower = courseCategory?.toLowerCase() || '';
  
  // Проверяем БиОТ
  const biotTitleMatch = CERTIFICATE_COURSE_MAP.biot.titles.some(t => {
    const tLower = t.toLowerCase();
    return titleLower === tLower || titleLower.includes(tLower) || tLower.includes(titleLower);
  });
  
  const biotCategoryMatch = courseCategory && CERTIFICATE_COURSE_MAP.biot.categories.some(c => {
    const cLower = c.toLowerCase();
    return categoryLower === cLower || categoryLower.includes(cLower) || cLower.includes(categoryLower);
  });
  
  if (biotTitleMatch || biotCategoryMatch) {
    return 'biot';
  }
  
  // Проверяем Антитеррор
  const antiterrorTitleMatch = CERTIFICATE_COURSE_MAP.antiterror.titles.some(t => {
    const tLower = t.toLowerCase();
    return titleLower === tLower || titleLower.includes(tLower) || tLower.includes(titleLower);
  });
  
  const antiterrorCategoryMatch = courseCategory && CERTIFICATE_COURSE_MAP.antiterror.categories.some(c => {
    const cLower = c.toLowerCase();
    return categoryLower === cLower || categoryLower.includes(cLower) || cLower.includes(categoryLower);
  });
  
  if (antiterrorTitleMatch || antiterrorCategoryMatch) {
    return 'antiterror';
  }
  
  return null;
}

/**
 * Проверить, можно ли выдать сертификат для курса на указанной вкладке
 * 
 * @param activeTab - активная вкладка ('personal' | 'org')
 * @param courseTitle - название курса
 * @param courseCategory - категория курса (опционально)
 * @param courseId - ID курса (опционально, для прямого поиска)
 * @returns true если можно выдать, false если нет
 */
export function canIssueCertificate(
  activeTab: 'personal' | 'org',
  courseTitle: string,
  courseCategory?: string | null,
  courseId?: string | null
): boolean {
  // Проверяем по courseId (если передан)
  if (courseId) {
    // Можно добавить прямую проверку по ID, если нужно
    // Пока используем только title/category
  }
  
  // Определяем ключ курса для whitelist
  const courseKey = getCourseKeyForWhitelist(courseTitle, courseCategory);
  if (!courseKey) {
    return false;
  }
  
  // Проверяем whitelist для активной вкладки
  const whitelist = ISSUE_WHITELIST[activeTab];
  return whitelist.has(courseKey);
}

/**
 * Проверить, соответствует ли курс маппингу для вкладки
 * 
 * @param courseTitle - название курса
 * @param courseCategory - категория курса (опционально)
 * @param tab - вкладка ('personal' | 'org')
 * @returns true если курс разрешен для этой вкладки
 */
export function isCourseAllowedForTab(
  courseTitle: string,
  tab: 'personal' | 'org',
  courseCategory?: string | null
): boolean {
  const templateKey = getCertificateTemplateKeyByCourseFromDB(courseTitle, courseCategory);
  
  if (tab === 'personal') {
    return templateKey === CertificateTemplateType.PERSONAL;
  }
  
  if (tab === 'org') {
    return templateKey === CertificateTemplateType.ORGANIZATION;
  }
  
  return false;
}

/**
 * Получить маппинг курса по его данным
 * 
 * @param courseTitle - название курса
 * @param courseCategory - категория курса (опционально)
 * @returns маппинг курса или null
 */
export function getCourseMapping(
  courseTitle: string,
  courseCategory?: string | null
): typeof CERTIFICATE_COURSE_MAP[keyof typeof CERTIFICATE_COURSE_MAP] | null {
  const titleLower = courseTitle.toLowerCase();
  const categoryLower = courseCategory?.toLowerCase() || '';
  
  // Проверяем БиОТ по title
  const biotTitleMatch = CERTIFICATE_COURSE_MAP.biot.titles.some(t => {
    const tLower = t.toLowerCase();
    return titleLower === tLower || titleLower.includes(tLower) || tLower.includes(titleLower);
  });
  
  // Проверяем БиОТ по category
  const biotCategoryMatch = courseCategory && CERTIFICATE_COURSE_MAP.biot.categories.some(c => {
    const cLower = c.toLowerCase();
    return categoryLower === cLower || categoryLower.includes(cLower) || cLower.includes(categoryLower);
  });
  
  // Также проверяем через общий маппинг категорий (для "Охрана труда")
  const biotCategoryFromMap = courseCategory && 
    (COURSE_CATEGORY_TO_TEMPLATE_KEY[courseCategory] === CertificateTemplateType.PERSONAL ||
     Object.keys(COURSE_CATEGORY_TO_TEMPLATE_KEY).some(key => {
       const keyLower = key.toLowerCase();
       return (categoryLower === keyLower || categoryLower.includes(keyLower) || keyLower.includes(categoryLower)) &&
              COURSE_CATEGORY_TO_TEMPLATE_KEY[key] === CertificateTemplateType.PERSONAL;
     }));
  
  if (biotTitleMatch || biotCategoryMatch || biotCategoryFromMap) {
    return CERTIFICATE_COURSE_MAP.biot;
  }
  
  // Проверяем Антитеррор по title
  const antiterrorTitleMatch = CERTIFICATE_COURSE_MAP.antiterror.titles.some(t => {
    const tLower = t.toLowerCase();
    return titleLower === tLower || titleLower.includes(tLower) || tLower.includes(titleLower);
  });
  
  // Проверяем Антитеррор по category
  const antiterrorCategoryMatch = courseCategory && CERTIFICATE_COURSE_MAP.antiterror.categories.some(c => {
    const cLower = c.toLowerCase();
    return categoryLower === cLower || categoryLower.includes(cLower) || cLower.includes(categoryLower);
  });
  
  // Также проверяем через общий маппинг категорий
  const antiterrorCategoryFromMap = courseCategory && 
    (COURSE_CATEGORY_TO_TEMPLATE_KEY[courseCategory] === CertificateTemplateType.ORGANIZATION ||
     Object.keys(COURSE_CATEGORY_TO_TEMPLATE_KEY).some(key => {
       const keyLower = key.toLowerCase();
       return (categoryLower === keyLower || categoryLower.includes(keyLower) || keyLower.includes(categoryLower)) &&
              COURSE_CATEGORY_TO_TEMPLATE_KEY[key] === CertificateTemplateType.ORGANIZATION;
     }));
  
  if (antiterrorTitleMatch || antiterrorCategoryMatch || antiterrorCategoryFromMap) {
    return CERTIFICATE_COURSE_MAP.antiterror;
  }
  
  return null;
}

