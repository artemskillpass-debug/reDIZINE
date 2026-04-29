/**
 * Конфигурация курсов для выдачи сертификатов в org-admin панели
 * 
 * Правила классификации:
 * - Personal вкладка: курсы для именных сертификатов (ФИО + должность)
 * - Org вкладка: курсы для сертификатов на организацию
 * 
 * Правила генерации:
 * - Только курсы из ISSUE_WHITELIST можно выдавать (остальные пока недоступны)
 */

/**
 * Нормализованные ключи курсов
 * Используются для сопоставления с реальными названиями курсов из БД
 */
export type CourseKey =
  // Personal курсы
  | 'biot' // Безопасность и Охрана Труда
  | 'ptm' // Пожарно Технический Минимум
  | 'industrial_safety' // Промышленная Безопасность
  | 'electrical_safety' // Электробезопасность
  | 'ses' // Санитарно-эпидемиологическая защищённость
  // Org курсы
  | 'anticor' // Антикоррупционная система
  | 'antiterror' // Антитеррористическая защищенность
  | 'bullying' // Буллинг
  | 'civil_defense' // Гражданская оборона
  | 'inclusion' // Инклюзивность
  | 'cybersecurity' // Кибербезопасность
  | 'paramedic' // Парамедика
  | 'conciliation_commission'; // Согласительная комиссия

/**
 * Группы курсов для каждой вкладки
 * Определяют, какие курсы отображаются в dropdown "Курс"
 */
export const CERTIFICATE_COURSE_GROUPS = {
  /** Курсы для именных сертификатов (Personal вкладка) */
  personal: new Set<CourseKey>([
    'biot',
    'ptm',
    'industrial_safety',
    'electrical_safety',
    'ses',
  ]),
  /** Курсы для сертификатов на организацию (Org вкладка) */
  org: new Set<CourseKey>([
    'anticor',
    'antiterror',
    'bullying',
    'civil_defense',
    'inclusion',
    'cybersecurity',
    'paramedic',
    'conciliation_commission',
  ]),
} as const;

/**
 * Whitelist разрешенных курсов для генерации сертификатов
 * Определяет, для каких курсов доступна кнопка "Выдать сертификат"
 */
export const CERTIFICATE_ISSUE_WHITELIST = {
  /** Разрешенные курсы для именных сертификатов */
  personal: new Set<CourseKey>(['biot']),
  /** Разрешенные курсы для сертификатов на организацию */
  org: new Set<CourseKey>(['antiterror']),
} as const;

/**
 * Маппинг названий курсов (из БД) на нормализованные ключи
 * Используется для сопоставления реальных названий с ключами в конфиге
 */
const COURSE_TITLE_TO_KEY: Record<string, CourseKey> = {
  // Personal курсы
  'Безопасность и Охрана Труда': 'biot',
  'Безопасность и охрана труда': 'biot',
  'Safety and Labor Protection': 'biot',
  'Еңбекті қорғау және қауіпсіздік': 'biot',
  
  'Пожарно Технический Минимум': 'ptm',
  'Пожарно-Технический Минимум': 'ptm',
  'ПТМ': 'ptm',
  'Fire Safety Minimum': 'ptm',
  
  'Промышленная Безопасность': 'industrial_safety',
  'Промышленная безопасность': 'industrial_safety',
  'Industrial Safety': 'industrial_safety',
  
  'Электробезопасность': 'electrical_safety',
  'Electrical Safety': 'electrical_safety',
  'Электробезопасность (Промышленная безопасность)': 'electrical_safety', // Если Электробезопасность относится к категории Промышленная безопасность
  
  'Санитарно-эпидемиологическая защищённость': 'ses',
  'Санитарно-эпидемиологическая защищенность': 'ses',
  'Санитарно эпидемиологическая защищенность': 'ses',
  'СЭЗ': 'ses',
  'Sanitary and Epidemiological Safety': 'ses',
  
  // Org курсы
  'Антикоррупционная система': 'anticor',
  'Anticorruption System': 'anticor',
  
  'Антитеррористическая защищенность': 'antiterror',
  'Антитеррористическая защищённость': 'antiterror',
  'Antiterrorist Security': 'antiterror',
  'Антитерроризмдік қорғаныш': 'antiterror',
  
  'Буллинг': 'bullying',
  'Bullying': 'bullying',
  
  'Гражданская оборона': 'civil_defense',
  'Civil Defense': 'civil_defense',
  
  'Инклюзивность': 'inclusion',
  'Inclusion': 'inclusion',
  
  'Кибербезопасность': 'cybersecurity',
  'Cybersecurity': 'cybersecurity',
  'Cyber Security': 'cybersecurity',
  
  'Парамедика': 'paramedic',
  'Paramedic': 'paramedic',
  
  'Согласительная комиссия': 'conciliation_commission',
  'Conciliation Commission': 'conciliation_commission',
};

/**
 * Нормализация названия курса в ключ
 * Учитывает различные варианты написания и регистр
 * 
 * @param courseTitle - название курса из БД
 * @param courseCategory - категория курса (опционально, для дополнительной проверки)
 * @returns нормализованный ключ курса или null если не найден
 */
export function normalizeCourseKey(
  courseTitle: string,
  courseCategory?: string | null
): CourseKey | null {
  if (!courseTitle) return null;
  
  const titleTrimmed = courseTitle.trim();
  
  // Прямое совпадение по точному названию
  if (COURSE_TITLE_TO_KEY[titleTrimmed]) {
    return COURSE_TITLE_TO_KEY[titleTrimmed];
  }
  
  // Проверка по названию без учета регистра
  const titleLower = titleTrimmed.toLowerCase();
  for (const [keyTitle, key] of Object.entries(COURSE_TITLE_TO_KEY)) {
    if (keyTitle.toLowerCase() === titleLower) {
      return key as CourseKey;
    }
  }
  
  // Проверка по частичному совпадению (includes) - более точная проверка
  // Сначала ищем точные совпадения ключевых слов для каждого курса
  const courseKeyMatches: Array<{ key: CourseKey; score: number }> = [];
  
  for (const [keyTitle, key] of Object.entries(COURSE_TITLE_TO_KEY)) {
    const keyTitleLower = keyTitle.toLowerCase();
    
    // Ключевые слова для каждого курса (уникальные идентификаторы)
    const keywords: Record<CourseKey, string[]> = {
      'biot': ['безопасность', 'охрана', 'труд', 'safety', 'labor', 'protection'],
      'ptm': ['пожарно', 'технический', 'минимум', 'птм', 'fire', 'safety', 'minimum'],
      'industrial_safety': ['промышленн', 'безопасность', 'industrial', 'safety'],
      'electrical_safety': ['электр', 'безопасность', 'electrical', 'safety'],
      'ses': ['санитарно', 'эпидемиологическ', 'сэз', 'sanitary', 'epidemiological'],
      'anticor': ['антикоррупцион', 'anticorruption', 'антикор'],
      'antiterror': ['антитеррорист', 'antiterrorist', 'антитеррор'],
      'bullying': ['буллинг', 'bullying'],
      'civil_defense': ['гражданск', 'оборон', 'civil', 'defense'],
      'inclusion': ['инклюзивность', 'inclusion'],
      'cybersecurity': ['кибербезопасность', 'cybersecurity', 'cyber', 'security'],
      'paramedic': ['парамедика', 'paramedic'],
      'conciliation_commission': ['согласительн', 'комисси', 'conciliation', 'commission'],
    };
    
    // Подсчитываем количество совпадений ключевых слов
    const keyKeywords = keywords[key] || [];
    const matchCount = keyKeywords.filter(kw => titleLower.includes(kw)).length;
    
    // Также проверяем частичное совпадение с полным названием из маппинга
    const titleMatch = titleLower.includes(keyTitleLower) || keyTitleLower.includes(titleLower);
    
    if (matchCount > 0 || titleMatch) {
      let score = matchCount;
      
      // Дополнительная проверка для Электробезопасности
      if (key === 'electrical_safety') {
        if (courseCategory) {
          const categoryLower = courseCategory.toLowerCase();
          if (categoryLower.includes('промышленн') || categoryLower.includes('industrial')) {
            score += 2; // Высокий приоритет если в категории есть "промышленн"
          }
        }
      }
      
      courseKeyMatches.push({ key, score: score + (titleMatch ? 1 : 0) });
    }
  }
  
  // Если нашли совпадения, возвращаем ключ с наибольшим score
  if (courseKeyMatches.length > 0) {
    courseKeyMatches.sort((a, b) => b.score - a.score);
    return courseKeyMatches[0].key;
  }
  
  return null;
}

/**
 * Проверить, принадлежит ли курс группе для указанной вкладки
 * 
 * @param courseTitle - название курса из БД
 * @param activeTab - активная вкладка ('personal' | 'org')
 * @param courseCategory - категория курса (опционально)
 * @returns true если курс должен отображаться в dropdown для этой вкладки
 */
export function isCourseInGroup(
  courseTitle: string,
  activeTab: 'personal' | 'org',
  courseCategory?: string | null
): boolean {
  const courseKey = normalizeCourseKey(courseTitle, courseCategory);
  if (!courseKey) return false;
  
  const group = CERTIFICATE_COURSE_GROUPS[activeTab];
  return group.has(courseKey);
}

/**
 * Проверить, разрешена ли генерация сертификата для курса
 * 
 * @param courseTitle - название курса из БД
 * @param activeTab - активная вкладка ('personal' | 'org')
 * @param courseCategory - категория курса (опционально)
 * @returns true если можно выдавать сертификат для этого курса
 */
export function canIssueCertificateForCourse(
  courseTitle: string,
  activeTab: 'personal' | 'org',
  courseCategory?: string | null
): boolean {
  const courseKey = normalizeCourseKey(courseTitle, courseCategory);
  if (!courseKey) return false;
  
  const whitelist = CERTIFICATE_ISSUE_WHITELIST[activeTab];
  return whitelist.has(courseKey);
}

/**
 * Получить ключ курса для проверки в whitelist
 * 
 * @param courseTitle - название курса из БД
 * @param courseCategory - категория курса (опционально)
 * @returns ключ курса или null
 */
export function getCourseKey(
  courseTitle: string,
  courseCategory?: string | null
): CourseKey | null {
  return normalizeCourseKey(courseTitle, courseCategory);
}

