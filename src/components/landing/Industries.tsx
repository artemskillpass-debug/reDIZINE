import { useState } from "react";
import antikorImg from "../../assets/courses/antikor.jpg";
import antiterrorImg from "../../assets/courses/antiterror.jpg";
import biotImg from "../../assets/courses/biot.jpg";
import bullingImg from "../../assets/courses/bulling.jpg";
import goImg from "../../assets/courses/GO.jpg";
import inklImg from "../../assets/courses/inkl.jpg";
import kiberImg from "../../assets/courses/kiber.jpg";
import paramedikaImg from "../../assets/courses/paramedika.jpg";
import ptmImg from "../../assets/courses/ptm.jpg";
import prombezImg from "../../assets/courses/prombez.jpg";
import sezImg from "../../assets/courses/Sez.jpg";
import skImg from "../../assets/courses/SK.jpg";
import {
  Sparkles,
  Star,
  Clock,
  ArrowUpRight,
  Scale,
  Shield,
  HardHat,
  Users,
  Siren,
  Accessibility,
  Cpu,
  HeartPulse,
  Flame,
  Building2,
  FlaskConical,
  Handshake,
  type LucideIcon,
} from "lucide-react";

/** Дефолтные цены (₸) и тип оплаты — как в `MWP/src/components/landing/CoursesSection.tsx` (`coursePrices`, `coursePaymentTypes`). */
const COURSE_PRICES_KZT = [
  150000, 150000, 30000, 150000, 150000, 150000, 150000, 150000, 30000, 50000,
  30000, 150000,
] as const;

const COURSE_PAYMENT_TYPE = [
  "company",
  "company",
  "employee",
  "company",
  "company",
  "company",
  "company",
  "company",
  "employee",
  "employee",
  "employee",
  "company",
] as const satisfies readonly ("company" | "employee")[];

const PAYMENT_LABEL: Record<(typeof COURSE_PAYMENT_TYPE)[number], string> = {
  company: "За организацию",
  employee: "За сотрудника",
};

function formatKzt(amount: number): string {
  return `${amount.toLocaleString("ru-RU")} ₸`;
}

type Course = {
  title: string;
  text: string;
  icon: LucideIcon;
  image?: string;
  duration: string;
  level: string;
  price: string;
  rating?: number;
  students?: string;
  badge?: "Хит" | "Новый" | "Pro";
  category: string;
};

/** Тексты курсов — из `MWP/src/i18n/ru.json` → `landing.courses.list.course1` … `course12`. */
const COURSES: Course[] = [
  {
    title: "Антикоррупционная система",
    text: "Закону РК от 18.11.2015 №410",
    icon: Scale,
    image: antikorImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[0]],
    price: formatKzt(COURSE_PRICES_KZT[0]),
    category: "Антикоррупция",
  },
  {
    title: "Антитеррористическая защищенность",
    text: "Согласно Закону РК №416 и Приказу МОН №117",
    icon: Shield,
    image: antiterrorImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[1]],
    price: formatKzt(COURSE_PRICES_KZT[1]),
    category: "Антитеррор",
  },
  {
    title: "Безопасность и Охрана Труда",
    text: "Статья 180 ТК РК Требования по охране труда и безопасности работников",
    icon: HardHat,
    image: biotImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[2]],
    price: formatKzt(COURSE_PRICES_KZT[2]),
    category: "Охрана труда",
  },
  {
    title: "Буллинг",
    text: "Согласно п.4 Приказа Министра просвещения Республики Казахстан",
    icon: Users,
    image: bullingImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[3]],
    price: formatKzt(COURSE_PRICES_KZT[3]),
    category: "Буллинг",
  },
  {
    title: "Гражданская оборона",
    text: "Закону № 188-У ЗРК",
    icon: Siren,
    image: goImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[4]],
    price: formatKzt(COURSE_PRICES_KZT[4]),
    category: "Гражданская оборона",
  },
  {
    title: "Инклюзивность",
    text: "Постановление Правительства РК №326 от 28.05.2019 Обеспечение доступности",
    icon: Accessibility,
    image: inklImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[5]],
    price: formatKzt(COURSE_PRICES_KZT[5]),
    category: "Оснащение для инвалидов ",
  },
  {
    title: "Кибербезопасность",
    text: "«Основы кибербезопасности», целью которого является формирование базовых знаний",
    icon: Cpu,
    image: kiberImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[6]],
    price: formatKzt(COURSE_PRICES_KZT[6]),
    category: "Кибербезопасность",
  },
  {
    title: "Парамедика",
    text: "В соответствии с п. 19, ст.23 Трудового Кодекса РК работодатель обязан оказывать оказание",
    icon: HeartPulse,
    image: paramedikaImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[7]],
    price: formatKzt(COURSE_PRICES_KZT[7]),
    category: "Парамедика",
  },
  {
    title: "Пожарно Технический Минимум",
    text: "Приказ МВД РК №777 Обучение пожарно-техническому минимуму",
    icon: Flame,
    image: ptmImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[8]],
    price: formatKzt(COURSE_PRICES_KZT[8]),
    category: "Пожарная безопасность",
  },
  {
    title: "Промышленная Безопасность",
    text: "Согласно статье 79 Закона Республики Казахстан «О гражданской защите»",
    icon: Building2,
    image: prombezImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[9]],
    price: formatKzt(COURSE_PRICES_KZT[9]),
    category: "Промышленная безопасность",
  },
  {
    title: "Санитарно-эпидемиологическая защищённость",
    text: "Приказ МЭ РК КР ДСМ-195/2020 Обучение по санитарным нормам",
    icon: FlaskConical,
    image: sezImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[10]],
    price: formatKzt(COURSE_PRICES_KZT[10]),
    category: "СЭЗ",
  },
  {
    title: "Согласительная комиссия",
    text: "Статья 159 трудового кодекса республики Казахстан",
    icon: Handshake,
    image: skImg,
    duration: "—",
    level: PAYMENT_LABEL[COURSE_PAYMENT_TYPE[11]],
    price: formatKzt(COURSE_PRICES_KZT[11]),
    category: "Согласительная комиссия",
  },
];

const SECTION_EYEBROW = "";
const SECTION_TITLE = "Наши обучения";
const SECTION_SUBTITLE =
  "Полный спектр курсов для развития ваших сотрудников";

const BADGE_STYLES: Record<NonNullable<Course["badge"]>, string> = {
  Хит: "bg-sc-gold/15 text-sc-gold ring-1 ring-sc-gold/30",
  Новый: "bg-[#FFF4D6] text-[#B7791F] ring-1 ring-[#E6A820]/55",
  Pro: "bg-[#1F1A12] text-white ring-1 ring-[rgba(230,168,32,0.35)]",
};

const INITIAL_COURSE_COUNT = 3;

export default function Industries() {
  const [showAllCourses, setShowAllCourses] = useState(false);
  const visibleCourses = showAllCourses
    ? COURSES
    : COURSES.slice(0, INITIAL_COURSE_COUNT);

  return (
    <section className="relative overflow-hidden border-b border-[rgba(230,168,32,0.2)] bg-sc-soft py-20 md:py-28">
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
          {visibleCourses.map((course) => {
            const Icon = course.icon;
            return (
              <article
                key={course.title}
                className="group relative flex flex-col overflow-hidden rounded-[24px] border border-[rgba(230,168,32,0.35)] bg-white shadow-[0_20px_50px_rgba(31,26,18,0.1)] transition-all duration-500 hover:-translate-y-1.5 hover:border-[rgba(230,168,32,0.55)] hover:shadow-[0_24px_55px_rgba(31,26,18,0.16)]"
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
                  <span>
                    {typeof course.rating === "number" ? (
                      <span className="inline-flex items-center gap-1">
                        <Star
                          className="h-3.5 w-3.5 fill-sc-gold text-sc-gold"
                          aria-hidden
                        />
                        <span className="font-semibold text-sc-navy">
                          {course.rating.toFixed(1)}
                        </span>
                        {course.students ? (
                          <span>· {course.students}</span>
                        ) : null}
                      </span>
                    ) : (
                      "—"
                    )}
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
                    className="group/cta inline-flex items-center gap-1.5 rounded-full bg-[#1F1A12] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-300 hover:bg-sc-brand hover:text-[#1F1A12] hover:shadow-md hover:shadow-[rgba(247,183,44,0.35)]"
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

        {COURSES.length > INITIAL_COURSE_COUNT ? (
          <div className="mt-10 flex justify-center md:mt-12">
            <button
              type="button"
              aria-expanded={showAllCourses}
              onClick={() => setShowAllCourses((v) => !v)}
              className="inline-flex items-center justify-center rounded-full border border-[rgba(230,168,32,0.45)] bg-white px-8 py-3 text-sm font-semibold text-sc-navy shadow-[0_8px_24px_rgba(31,26,18,0.06)] transition hover:border-sc-gold hover:bg-[#FFF4D6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E6A820]"
            >
              {showAllCourses
                ? "Свернуть"
                : "Посмотреть все обучения"}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
