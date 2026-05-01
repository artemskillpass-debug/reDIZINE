import {
  Award,
  BadgeCheck,
  BookOpen,
  ChartSpline,
  CheckCircle2,
  ClipboardList,
  Heart,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

type Feature = { title: string; body: string; icon: LucideIcon }

const FEATURES: Feature[] = [
  {
    title: 'Безопасность данных',
    body: 'Надежное хранение данных и контроль доступа для организаций и сотрудников.',
    icon: ShieldCheck,
  },
  {
    title: 'Стабильность сервиса',
    body: 'Платформа работает стабильно и помогает не терять контроль над обязательным обучением.',
    icon: ChartSpline,
  },
  {
    title: 'Удобство для сотрудников',
    body: 'Понятный интерфейс, быстрый доступ к назначенным курсам и простой процесс прохождения.',
    icon: Heart,
  },
  {
    title: 'Электронные журналы',
    body: 'Ведение электронных журналов вместо бумажных процессов и ручного учета.',
    icon: BookOpen,
  },
  {
    title: 'Контроль обучения',
    body: 'Назначайте курсы, отслеживайте прогресс и контролируйте завершение обучения.',
    icon: ClipboardList,
  },
  {
    title: 'Готовность к проверкам',
    body: 'Сертификаты, отчеты и данные по обучению всегда собраны в одной системе.',
    icon: BadgeCheck,
  },
]

const TRUST_POINTS = [
  'Защищённые данные и роли доступа',
  'Готовность к проверкам в одном окне',
  'Электронные журналы вместо бумаги',
] as const

const STATS = [
  { value: '10k+', label: 'Курсов пройдено' },
  { value: '99.9%', label: 'Uptime сервиса' },
  { value: '500+', label: 'Компаний-клиентов' },
  { value: 'ISO', label: 'Сертифицировано' },
] as const

export default function TrustBar() {
  return (
    <section className="relative overflow-hidden border-b border-[rgba(230,168,32,0.2)] bg-sc-soft py-16 md:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute left-[-10rem] top-12 h-80 w-80 rounded-full bg-sc-brand/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-[-10rem] bottom-12 h-96 w-96 rounded-full bg-sc-light-yellow/25 blur-3xl"
      />

      <div className="relative mx-auto max-w-[77rem] space-y-20 px-5 md:px-8 md:space-y-24 lg:px-0">
        {/* Hero */}
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-sc-brand/20 bg-sc-brand/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-sc-brand">
              <Sparkles size={14} strokeWidth={2.2} />
              Доверие клиентов
            </span>

            <h2 className="max-w-[40ch] font-['Poppins',sans-serif] text-3xl font-semibold leading-tight tracking-tight text-sc-navy md:text-[40px] md:leading-[1.15]">
              Компании выбирают SkillPass за безопасность данных, стабильность сервиса и удобство
              для сотрудников
            </h2>

            <p className="max-w-xl text-base leading-7 text-sc-muted md:text-lg md:leading-8">
              SkillPass помогает организациям централизованно управлять обязательным обучением,
              контролировать прохождение курсов, вести электронные журналы и поддерживать
              готовность к проверкам в одной удобной системе.
            </p>

            <ul className="grid gap-3 pt-1">
              {TRUST_POINTS.map((p) => (
                <li
                  key={p}
                  className="flex items-center gap-3 text-sm font-medium text-sc-navy md:text-[15px]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.45)]">
                    <CheckCircle2 size={15} strokeWidth={2.4} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>

          {/* Right visual */}
          <div className="relative flex min-h-[440px] items-center justify-center md:min-h-[500px]">
            <div
              aria-hidden
              className="absolute inset-0 scale-125 rounded-full bg-sc-brand/12 opacity-60 blur-3xl"
            />

            <div className="relative z-10 w-full max-w-xl rounded-[24px] border border-[rgba(230,168,32,0.35)] bg-white p-6 shadow-[0_20px_50px_rgba(31,26,18,0.12)] backdrop-blur md:p-7">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-sc-brand">
                    Дашборд руководителя
                  </p>
                  <h3 className="mt-2 font-['Poppins',sans-serif] text-xl font-semibold leading-tight tracking-[-0.01em] text-sc-navy">
                    Контроль обязательного обучения
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-sc-muted">
                    Руководитель видит статус обучения, журналы, сертификаты и готовность
                    компании к проверке в одном окне.
                  </p>
                </div>

                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sc-brand/10 text-sc-brand ring-1 ring-sc-brand/15">
                  <ShieldCheck size={22} strokeWidth={2.2} aria-hidden />
                </span>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-[rgba(230,168,32,0.25)] bg-sc-soft/80 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sc-brand/10 text-sc-brand ring-1 ring-sc-brand/15">
                        <ClipboardList size={18} strokeWidth={2.2} aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-sc-navy">
                          Обязательное обучение
                        </p>
                        <p className="text-xs text-sc-muted">
                          47 из 50 сотрудников прошли курсы
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-sc-brand">94%</span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-[rgba(31,26,18,0.08)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sc-brand via-sc-light-yellow to-sc-gold transition-[width] duration-500"
                      style={{ width: '94%' }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[rgba(230,168,32,0.35)] bg-white p-4 shadow-[0_8px_24px_rgba(31,26,18,0.06)] transition hover:-translate-y-0.5 hover:border-[rgba(230,168,32,0.5)] hover:shadow-[0_12px_32px_rgba(31,26,18,0.1)]">
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.35)]">
                      <BookOpen size={18} strokeWidth={2.2} aria-hidden />
                    </span>
                    <p className="font-['Poppins',sans-serif] text-2xl font-bold text-sc-navy">
                      128
                    </p>
                    <p className="mt-1 text-sm text-sc-muted">
                      записей в электронном журнале
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[rgba(230,168,32,0.35)] bg-white p-4 shadow-[0_8px_24px_rgba(31,26,18,0.06)] transition hover:-translate-y-0.5 hover:border-[rgba(230,168,32,0.5)] hover:shadow-[0_12px_32px_rgba(31,26,18,0.1)]">
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4D6] text-[#B7791F] ring-1 ring-[rgba(230,168,32,0.45)]">
                      <Award size={18} strokeWidth={2.2} aria-hidden />
                    </span>
                    <p className="font-['Poppins',sans-serif] text-2xl font-bold text-sc-navy">
                      36
                    </p>
                    <p className="mt-1 text-sm text-sc-muted">
                      сертификатов сформировано
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[rgba(230,168,32,0.45)] bg-[#FFF4D6] p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.35)]">
                      <CheckCircle2 size={20} strokeWidth={2.4} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-sc-navy">
                        Компания готова к проверке
                      </p>
                      <p className="text-xs text-sc-muted">
                        Данные, журналы и сертификаты собраны
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#B7791F] ring-1 ring-[#E6A820]/50">
                    OK
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature grid */}
        <div className="space-y-12">
          <div className="mx-auto max-w-3xl space-y-5 text-center">
            <span className="inline-flex rounded-full border border-sc-brand/20 bg-sc-brand/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-sc-brand">
              Возможности
            </span>
            <h2 className="font-['Poppins',sans-serif] text-3xl font-semibold tracking-tight text-sc-navy md:text-[40px] md:leading-[1.15]">
              Комплексное решение для вашего бизнеса
            </h2>
            <div className="mx-auto h-1 w-20 rounded-full bg-gradient-to-r from-sc-brand to-sc-brand-hover" />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <article
                  key={f.title}
                  className="group relative overflow-hidden rounded-[24px] border border-[rgba(230,168,32,0.35)] bg-white p-6 shadow-[0_20px_50px_rgba(31,26,18,0.1)] transition-all duration-300 hover:-translate-y-1 hover:border-[rgba(230,168,32,0.55)] hover:shadow-[0_24px_55px_rgba(31,26,18,0.14)] md:p-8"
                >
                  <div
                    aria-hidden
                    className="absolute right-0 top-0 h-24 w-24 translate-x-8 -translate-y-8 rounded-full bg-sc-brand/5 transition duration-300 group-hover:bg-sc-brand/10"
                  />

                  <div className="relative">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.35)] transition duration-300 group-hover:scale-105 group-hover:bg-sc-brand group-hover:text-[#1F1A12] group-hover:ring-transparent">
                      <Icon size={22} strokeWidth={2.2} aria-hidden />
                    </span>

                    <h3 className="mt-5 font-['Poppins',sans-serif] text-lg font-semibold tracking-[-0.01em] text-sc-navy md:text-xl">
                      {f.title}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-sc-muted md:text-[15px]">
                      {f.body}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        </div>

        {/* Stats */}
        <div className="relative overflow-hidden rounded-[24px] border border-[rgba(230,168,32,0.35)] bg-gradient-to-br from-sc-light-yellow via-sc-brand to-sc-gold p-8 shadow-[0_20px_50px_rgba(31,26,18,0.14)] md:p-12">
          <div
            aria-hidden
            className="pointer-events-none absolute left-[-6rem] top-[-6rem] h-72 w-72 rounded-full bg-white/35 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute right-[-6rem] bottom-[-6rem] h-72 w-72 rounded-full bg-white/20 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.45),transparent_50%)]"
          />

          <div className="relative grid grid-cols-2 gap-8 text-center md:grid-cols-4">
            {STATS.map((s) => (
              <div
                key={s.label}
                className="space-y-2 transition duration-300 hover:-translate-y-0.5"
              >
                <p className="font-['Poppins',sans-serif] text-3xl font-bold leading-none text-[#1F1A12] md:text-4xl">
                  {s.value}
                </p>
                <p className="text-sm text-[#1F1A12]/80">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
