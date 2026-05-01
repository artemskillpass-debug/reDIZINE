/** Тексты главной страницы — из MWP (`MWP/src/i18n/ru.json`, разделы landing, solutions, industries, common). */

export const HERO_BADGE = 'Skill Pass — платформа развития навыков'

export const HERO_TITLE = 'SkillPass — AI-платформа для управления безопасностью и комплаенсом'

export const HERO_SUBTITLE =
  'SkillPass — операционная система безопасности бизнеса.Автоматизируем требования, обучение и проверки — в одной платформе'

/** В макете слева (основное действие). */
export const HERO_CTA_PRIMARY = 'Вход'

/** В макете справа. */
export const HERO_CTA_SECONDARY = 'Запросить Демо'

/** Резерв: публичный ассет; в Hero сейчас используется `src/assets/4545 1.png`. */
export const HERO_IMAGE = '/hero.webp'

/** Бегущая строка логотипов под Hero (ассеты: `public/pitch/partners` → MWP `MWP/public/pitch/partners`). */
export const PARTNERS_MARQUEE_TITLE = 'С нами уже работают'

export const CTA_IMAGE =
  'https://images.ctfassets.net/ueprkma36dz5/6XZUxjVTgc3iuaTEfCeywe/262cb9d881d086ebfb613b5dc0e9aee8/CTA-image-2.png'

export const STATS = [
  {
    headline: 'Электронные Журналы',
    rest: 'Безопасное подтверждение завершения обучения с юридической силой',
  },
  {
    headline: 'Журналы',
    rest: 'Полная история всех действий и результаты обязательного обучения',
  },
  {
    headline: 'Централизованное управление',
    rest: 'Единая платформа для всех обучающих программ и документов',
  },
  {
    headline: 'Отчёты и аналитика',
    rest: 'Детальная статистика и экспорт данных для отчётности',
  },
] as const

export const INDUSTRIES = [
  {
    title: 'Строительство',
    text: 'Обучение по охране труда на строительных объектах',
  },
  {
    title: 'Нефтегаз',
    text: 'Промышленная безопасность в нефтегазовой отрасли',
  },
  {
    title: 'Транспорт',
    text: 'Безопасность на транспорте и логистике',
  },
  {
    title: 'Образование',
    text: 'Обучение преподавателей и администрации',
  },
  {
    title: 'Производство',
    text: 'Безопасность на производственных предприятиях',
  },
  {
    title: 'Госсектор',
    text: 'Комплаенс для государственных организаций',
  },
  {
    title: 'Здравоохранение',
    text: 'Медицинская безопасность и санитария',
  },
  {
    title: 'Энергетика',
    text: 'Безопасность в энергетическом секторе',
  },
] as const

export const PLATFORM_FEATURES = [
  {
    title: 'Управление обучением',
    body: 'Создавайте и назначайте курсы, отслеживайте прогресс, выдавайте сертификаты',
  },
  {
    title: 'Электронные подписи',
    body: 'Юридически значимые электронные подписи для документов и прохождения',
  },
  {
    title: 'Отчеты и комплаенс',
    body: 'Автоматическая генерация отчетов для проверок и аудита',
  },
  {
    title: 'Безопасность данных',
    body: 'Шифрование, контроль доступа и соответствие GDPR/152-ФЗ',
  },
  {
    title: 'Обучение персонала',
    body: 'Управление корпоративным обучением и развитием сотрудников',
  },
  {
    title: 'Охрана труда',
    body: 'Обучение требованиям охраны труда и техники безопасности',
  },
  {
    title: 'Аудит и соответствие',
    body: 'Обеспечение соответствия нормативным требованиям',
  },
  {
    title: 'IT-безопасность',
    body: 'Обучение кибербезопасности и защите данных',
  },
] as const

export const CONFIGURABLE_SOLUTIONS = [
  {
    eyebrow: 'Пожарная безопасность',
    title: 'Пожарная безопасность',
    body: 'Подготовка по пожарной безопасности и эвакуации',
  },
  {
    eyebrow: 'Антитеррор',
    title: 'Антитеррор',
    body: 'Требования антитеррористической защиты',
  },
  {
    eyebrow: 'Решения для бизнеса',
    title: 'Качество',
    body: 'Мы стремимся к высочайшему качеству во всех аспектах нашей работы',
  },
  {
    eyebrow: 'Решения для бизнеса',
    title: 'Инновации',
    body: 'Постоянно развиваемся и внедряем новые технологии для улучшения процесса обучения',
  },
] as const

export const FOOTER_COLS = {
  Продукт: ['Возможности', 'Цены', 'Дорожная карта', 'Маркетплейс'],
  Поддержка: ['Центр помощи', 'Контакты', 'Документация', 'Справка'],
  Ресурсы: ['Статьи', 'Чек-листы', 'Шаблоны', 'Новости', 'Гайд', 'Блог'],
  Компания: ['О нас', 'Карьера', 'Контакты', 'Политика конфиденциальности'],
} as const

/** Верхнее меню — подписи из `dashboardLayout`, `footer`, `resources` (MWP ru.json). */
export const NAV_PRODUCT = 'Продукт'

export const NAV_SOLUTIONS = 'Решения'

export const NAV_SUPPORT = 'Поддержка'

export const NAV_CUSTOMERS = 'Клиенты'

export const NAV_PRICING = 'Цены'

export const NAV_MOBILE_ITEMS = ['Продукт', 'Решения', 'Поддержка', 'Клиенты', 'Цены'] as const

export const NAV_LANG_LABEL = 'Русский'

export const NAV_LOGIN = 'Вход'

export const NAV_SIGNUP_FREE = 'Запросить демо'

export const HEADER_PRODUCT_MENU: { heading: string; links: string[] }[] = [
  {
    heading: 'Возможности',
    links: ['Управление обучением', 'Электронные подписи', 'Отчёты и комплаенс', 'Безопасность данных'],
  },
  {
    heading: 'Для организаций',
    links: ['Маркетплейс курсов', 'Сотрудники', 'Назначения', 'Чек-лист'],
  },
  {
    heading: 'Контроль и отчётность',
    links: ['Электронные журналы', 'Результаты тестов', 'Статистика', 'Календарь'],
  },
]

export const HEADER_SOLUTIONS_MENU: { heading: string; links: string[] }[] = [
  {
    heading: 'Обязательные курсы',
    links: ['Антикоррупционная система', 'Антитеррористическая защищённость', 'Охрана труда', 'Согласительная комиссия'],
  },
  {
    heading: 'Безопасность',
    links: ['Пожарно-технический минимум', 'Промышленная безопасность', 'Электробезопасность', 'Гражданская оборона'],
  },
  {
    heading: 'Здоровье и социальная сфера',
    links: ['Парамедика', 'Санитарно-эпидемиологическая защита', 'Профилактика буллинга', 'Кибербезопасность'],
  },
]

export const HEADER_SUPPORT_MENU: { heading: string; links: string[] }[] = [
  {
    heading: 'Помощь',
    links: ['Центр помощи', 'Документация', 'Запросить демо', 'Связаться с нами'],
  },
  {
    heading: 'Ресурсы',
    links: ['Статьи', 'Чек-листы по охране труда', 'Шаблоны планов обучения', 'Гайды и обновления'],
  },
  {
    heading: 'Правовая информация',
    links: ['Политика конфиденциальности', 'Условия использования', 'Договор публичной оферты', 'Безопасность данных'],
  },
]

/** Полоса доверия (Stats bar) — макет Stitch «SkillPass Enterprise Solutions», проект `17361297970363998842`. */
export const TRUST_BAR_STATS = [
  { value: '10k+', label: 'Курсов пройдено' },
  { value: '99.9%', label: 'Uptime сервиса' },
  { value: '500+', label: 'Компаний-клиентов' },
  { value: 'ISO', label: 'Сертифицировано' },
] as const

export const INDUSTRIES_SECTION_EYEBROW = 'Наши обучения'

export const INDUSTRIES_SECTION_TITLE = 'Специализированные решения для различных сфер деятельности'

export const PLATFORM_SECTION_TITLE = 'Функционал платформы'

export const PLATFORM_SECTION_SUBTITLE =
  'Корпоративная платформа обучения и управления комплаенс'

export const SOLUTIONS_SECTION_TITLE = 'Решения для вашего бизнеса'

export const SOLUTIONS_SECTION_SUBTITLE = 'Готовые пакеты обучения и соответствия для различных направлений'

export const STATS_FOOTNOTE =
  '* Наша миссия — сделать корпоративное обучение доступным, эффективным и соответствующим всем нормативным требованиям для компаний любого размера.'

export const MID_CTA_TITLE = 'SkillPass — ведущая платформа для корпоративного обучения и управления комплаенсом в Казахстане'

export const MID_CTA_SUBTITLE =
  'Мы помогаем компаниям эффективно обучать сотрудников, обеспечивать соответствие нормативным требованиям и повышать профессиональный уровень команды.'

export const MID_CTA_PRIMARY = 'Запросить демо'

export const MID_CTA_SECONDARY = 'Узнать больше'

export const APP_RATINGS_TITLE = 'Почему SkillPass'

export const APP_RATINGS_SUBTITLE =
  'Мощные инструменты для эффективного управления обучением'

export const TESTIMONIALS_TITLE = 'Узнайте нас лучше'

export const TESTIMONIALS_SUBTITLE =
  'Мы создаём платформу, которая делает корпоративное обучение быстрым, удобным и полностью цифровым.'

export const TESTIMONIALS_QUOTE =
  'SkillPass — это цифровая платформа для обучения сотрудников и прохождения обязательных инструктажей. Мы автоматизируем процессы обучения, экзаменов и ведения журналов, помогая компаниям экономить время и повышать контроль исполнения.'

export const TESTIMONIALS_CITE = 'SkillPass'

export const TESTIMONIALS_ROLE = 'Корпоративное обучение и комплаенс'

export const TESTIMONIALS_STAT1_VALUE = '500+'

export const TESTIMONIALS_STAT1_LABEL = 'Доверяют компаний'

export const TESTIMONIALS_STAT2_VALUE = '13'

export const TESTIMONIALS_STAT2_LABEL = 'направлений обучения в каталоге'

export const LINK_LEARN_MORE = 'Узнать больше'

export const LINK_EXPLORE = 'Подробнее'

export const FOOTER_LEGAL = [
  { label: 'Статус', href: '#' },
  { label: 'Правовая информация', href: '/legal' },
  { label: 'Политика конфиденциальности', href: '/legal/privacy-portal' },
  { label: 'Условия использования', href: '/legal/terms-and-conditions' },
  { label: 'Безопасность', href: '/security' },
] as const
