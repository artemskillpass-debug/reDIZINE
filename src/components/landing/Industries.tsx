import {
  Code2,
  Palette,
  Megaphone,
  BarChart3,
  Sparkles,
  Camera,
  Cpu,
  ShieldCheck,
  Briefcase,
  Languages,
  Music4,
  Dumbbell,
  Star,
  Clock,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";

type Course = {
  title: string;
  text: string;
  icon: LucideIcon;
  image?: string;
  duration: string;
  level: string;
  price: string;
  rating: number;
  students: string;
  badge?: "Хит" | "Новый" | "Pro";
  category: string;
};

const COURSES: Course[] = [
  {
    title: "Fullstack Web Development",
    text: "От верстки до деплоя: React, Node.js, базы данных и продакшн-практика на реальных кейсах.",
    icon: Code2,
    duration: "10 нед",
    level: "Средний",
    price: "от 49 900 ₽",
    rating: 4.9,
    students: "2 480",
    badge: "Хит",
    category: "Разработка",
  },
  {
    title: "Product Design UI/UX",
    text: "Системный подход к интерфейсам: Figma, дизайн-системы, прототипирование и юзер-тесты.",
    icon: Palette,
    duration: "8 нед",
    level: "Начальный",
    price: "от 39 900 ₽",
    rating: 4.8,
    students: "1 920",
    category: "Дизайн",
  },
  {
    title: "Performance Marketing",
    text: "Привлечение клиентов через платный трафик: связки, аналитика, креативы и масштабирование.",
    icon: Megaphone,
    duration: "6 нед",
    level: "Средний",
    price: "от 34 900 ₽",
    rating: 4.7,
    students: "1 340",
    category: "Маркетинг",
  },
  {
    title: "Data Analytics",
    text: "SQL, Python, BI-дашборды и продуктовая аналитика для принятия решений на данных.",
    icon: BarChart3,
    duration: "12 нед",
    level: "Средний",
    price: "от 54 900 ₽",
    rating: 4.9,
    students: "3 120",
    badge: "Pro",
    category: "Аналитика",
  },
  {
    title: "AI & Machine Learning",
    text: "От LLM до собственных моделей: архитектуры, обучение, fine-tuning и интеграция в продукт.",
    icon: Sparkles,
    duration: "14 нед",
    level: "Продвинутый",
    price: "от 79 900 ₽",
    rating: 5.0,
    students: "860",
    badge: "Новый",
    category: "AI",
  },
  {
    title: "Mobile & Cloud Engineering",
    text: "Разработка мобильных приложений и облачная инфраструктура AWS / GCP с DevOps-практиками.",
    icon: Cpu,
    duration: "12 нед",
    level: "Продвинутый",
    price: "от 64 900 ₽",
    rating: 4.8,
    students: "1 080",
    category: "Разработка",
  },
  {
    title: "Photo & Videography",
    text: "Съёмка, свет и постпродакшн в Lightroom и DaVinci Resolve — для коммерческих проектов.",
    icon: Camera,
    duration: "8 нед",
    level: "Начальный",
    price: "от 29 900 ₽",
    rating: 4.7,
    students: "1 460",
    category: "Креатив",
  },
  {
    title: "Cybersecurity",
    text: "Этичный хакинг, защита инфраструктуры и аудит безопасности: от основ до Red Team.",
    icon: ShieldCheck,
    duration: "10 нед",
    level: "Продвинутый",
    price: "от 69 900 ₽",
    rating: 4.9,
    students: "740",
    badge: "Pro",
    category: "Безопасность",
  },
  {
    title: "Product Management",
    text: "Управление продуктом: гипотезы, метрики, roadmap и работа с командой разработки.",
    icon: Briefcase,
    duration: "8 нед",
    level: "Средний",
    price: "от 44 900 ₽",
    rating: 4.8,
    students: "1 690",
    category: "Менеджмент",
  },
  {
    title: "English for Tech",
    text: "Деловой и технический английский: митинги, переписка, собеседования с зарубежными командами.",
    icon: Languages,
    duration: "16 нед",
    level: "Все уровни",
    price: "от 19 900 ₽",
    rating: 4.9,
    students: "4 210",
    badge: "Хит",
    category: "Языки",
  },
  {
    title: "Music Production",
    text: "Создание треков в Ableton и Logic Pro: сведение, мастеринг и саунд-дизайн.",
    icon: Music4,
    duration: "10 нед",
    level: "Начальный",
    price: "от 32 900 ₽",
    rating: 4.7,
    students: "920",
    category: "Креатив",
  },
  {
    title: "Health & Performance",
    text: "Физическая форма и продуктивность: тренировки, питание и восстановление по протоколам.",
    icon: Dumbbell,
    duration: "6 нед",
    level: "Все уровни",
    price: "от 14 900 ₽",
    rating: 4.8,
    students: "2 760",
    badge: "Новый",
    category: "Здоровье",
  },
];

const SECTION_EYEBROW = "Каталог курсов";
const SECTION_TITLE = "12 направлений, где вы получите измеримый результат";
const SECTION_SUBTITLE =
  "Авторские программы от практиков индустрии. Карьерное сопровождение, реальные проекты в портфолио и сертификат после защиты.";

const BADGE_STYLES: Record<NonNullable<Course["badge"]>, string> = {
  Хит: "bg-sc-gold/15 text-sc-gold ring-1 ring-sc-gold/30",
  Новый: "bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/25",
  Pro: "bg-sc-navy text-white ring-1 ring-sc-navy/40",
};

export default function Industries() {
  return (
    <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-white via-sc-soft/40 to-white py-20 md:py-28">
      {/* Decorative background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-60"
      >
        <div className="absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-sc-brand/10 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[360px] w-[360px] rounded-full bg-sc-gold/10 blur-3xl" />
      </div>

      <div className="mx-auto max-w-[80rem] px-5 md:px-8 lg:px-10">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-sc-brand/20 bg-white/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-sc-brand shadow-sm backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {SECTION_EYEBROW}
          </span>
          <h2 className="mt-5 font-['Poppins',sans-serif] text-3xl font-semibold leading-tight tracking-tight text-sc-navy md:text-[2.6rem] md:leading-[1.1]">
            {SECTION_TITLE}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-sc-muted md:text-[1.05rem]">
            {SECTION_SUBTITLE}
          </p>
        </div>

        {/* Grid */}
        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:gap-7">
          {COURSES.map((course) => {
            const Icon = course.icon;
            return (
              <article
                key={course.title}
                className="group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)] transition-all duration-500 hover:-translate-y-1.5 hover:border-sc-brand/30 hover:shadow-[0_12px_40px_-12px_rgba(59,90,200,0.25)]"
              >
                {/* Glow on hover */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-16 top-40 h-48 w-48 rounded-full bg-gradient-to-br from-sc-brand/25 to-sc-gold/10 opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
                />

                {/* Cover / image area — universal: works for any image, any orientation */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-sc-brand-soft via-sc-soft to-white">
                  {/* Decorative pattern shown when no image OR behind the image */}
                  <div
                    aria-hidden
                    className="absolute inset-0 opacity-60"
                    style={{
                      backgroundImage:
                        "radial-gradient(circle at 20% 20%, color-mix(in oklab, var(--sc-brand) 18%, transparent) 0, transparent 45%), radial-gradient(circle at 80% 80%, color-mix(in oklab, var(--sc-gold) 16%, transparent) 0, transparent 45%)",
                    }}
                  />

                  {course.image && (
                    <img
                      src={course.image}
                      alt={course.title}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]"
                    />
                  )}

                  {/* Subtle gradient for legibility of overlays */}
                  <div
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-t from-sc-navy/45 via-sc-navy/5 to-transparent"
                  />

                  {/* Floating icon tile — always visible, anchors the brand */}
                  <div className="absolute left-5 top-5">
                    <div className="relative">
                      <div className="absolute inset-0 rounded-2xl bg-sc-brand/40 blur-md" />
                      <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 shadow-lg ring-1 ring-white/60 backdrop-blur transition-transform duration-500 group-hover:scale-105">
                        <Icon className="h-5 w-5 text-sc-brand" strokeWidth={2} />
                      </div>
                    </div>
                  </div>

                  {/* Badge */}
                  {course.badge && (
                    <span
                      className={`absolute right-5 top-5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider shadow-sm backdrop-blur ${BADGE_STYLES[course.badge]}`}
                    >
                      {course.badge}
                    </span>
                  )}

                  {/* Category chip pinned to bottom of cover */}
                  <span className="absolute bottom-4 left-5 inline-flex items-center rounded-full bg-white/85 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sc-navy shadow-sm ring-1 ring-white/60 backdrop-blur">
                    {course.category}
                  </span>
                </div>

                {/* Content body */}
                <div className="flex flex-1 flex-col p-7 pt-6">
                {/* Title + description */}
                <h3 className="mt-0 font-['Poppins',sans-serif] text-[1.3rem] font-semibold leading-snug text-sc-navy">
                  {course.title}
                </h3>
                <p className="mt-2.5 flex-1 text-[0.93rem] leading-relaxed text-sc-muted">
                  {course.text}
                </p>

                {/* Meta row */}
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-sc-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" aria-hidden />
                    {course.duration}
                  </span>
                  <span className="h-3 w-px bg-slate-200" aria-hidden />
                  <span>{course.level}</span>
                  <span className="h-3 w-px bg-slate-200" aria-hidden />
                  <span className="inline-flex items-center gap-1">
                    <Star
                      className="h-3.5 w-3.5 fill-sc-gold text-sc-gold"
                      aria-hidden
                    />
                    <span className="font-semibold text-sc-navy">
                      {course.rating.toFixed(1)}
                    </span>
                    <span>· {course.students}</span>
                  </span>
                </div>

                {/* Divider */}
                <div className="my-5 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

                {/* Footer: price + CTA */}
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-sc-muted">
                      Стоимость
                    </p>
                    <p className="mt-0.5 font-['Poppins',sans-serif] text-lg font-semibold text-sc-navy">
                      {course.price}
                    </p>
                  </div>

                  <a
                    href="#"
                    className="group/cta inline-flex items-center gap-1.5 rounded-full bg-sc-navy px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-300 hover:bg-sc-brand hover:shadow-md hover:shadow-sc-brand/30"
                  >
                    Подробнее
                    <ArrowUpRight
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5"
                      aria-hidden
                    />
                  </a>
                </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
