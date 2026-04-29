import {
  Award,
  BadgeCheck,
  BookOpen,
  ChartSpline,
  CheckCircle2,
  ClipboardList,
  Heart,
  Shield,
  type LucideIcon,
} from 'lucide-react'

/** Тени и цвета из экспорта Stitch Material / Ethos (primary #24389c, контейнер #3f51b5). */
const premiumShadow =
  'shadow-[0_10px_30px_-10px_rgba(63,81,181,0.12),0_4px_6px_-2px_rgba(63,81,181,0.05)]'

const SURFACE = '#f7f9fb'
const ON_SURFACE = '#191c1e'
const ON_SURFACE_VARIANT = '#454652'
const PRIMARY = '#24389c'
const PRIMARY_CONTAINER = '#3f51b5'

type Feature = { title: string; body: string; icon: LucideIcon }

const FEATURES: Feature[] = [
  {
    title: 'Безопасность данных',
    body: 'Надежное хранение данных и контроль доступа для организаций и сотрудников.',
    icon: Shield,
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
    title: 'Цифровые журналы',
    body: 'Ведение цифровых журналов вместо бумажных процессов и ручного учета.',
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

const STATS = [
  { value: '10k+', label: 'Курсов пройдено' },
  { value: '99.9%', label: 'Uptime сервиса' },
  { value: '500+', label: 'Компаний-клиентов' },
  { value: 'ISO', label: 'Сертифицировано' },
] as const

export default function TrustBar() {
  return (
    <div
      className="border-b border-slate-100 font-[Inter,system-ui,sans-serif] antialiased"
      style={{ backgroundColor: SURFACE, color: ON_SURFACE }}
    >
      <main className="mx-auto max-w-[77rem] space-y-16 px-5 pb-16 pt-12 md:space-y-16 md:px-12 md:pt-16 lg:px-0">
        {/* Hero */}
        <section className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-8">
            <h1
              className="max-w-[40ch] text-3xl font-bold leading-tight tracking-[-0.02em] md:text-[40px] md:leading-[48px]"
              style={{ color: ON_SURFACE }}
            >
              Компании выбирают SkillPass за безопасность данных, стабильность сервиса и удобство для
              сотрудников
            </h1>

            <p
              className="max-w-xl text-lg leading-7"
              style={{ color: ON_SURFACE_VARIANT }}
            >
              SkillPass помогает организациям централизованно управлять обязательным обучением,
              контролировать прохождение курсов, вести цифровые журналы и поддерживать готовность к
              проверкам в одной удобной системе.
            </p>
          </div>

          {/* Right visual */}
          <div className="relative flex min-h-[440px] items-center justify-center md:min-h-[500px]">
            <div className="absolute inset-0 scale-125 rounded-full bg-indigo-50 opacity-40 blur-3xl" />

            <div
              className={`relative z-10 w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 ${premiumShadow}`}
            >
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h3 className="mt-4 text-xl font-bold tracking-[-0.01em] text-slate-950">
                    Контроль обязательного обучения
                  </h3>

                  <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                    Руководитель видит статус обучения, журналы, сертификаты и готовность компании
                    к проверке в одном окне.
                  </p>
                </div>

                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: PRIMARY_CONTAINER }}
                >
                  <Shield className="h-6 w-6 text-white" aria-hidden strokeWidth={2} />
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100">
                        <ClipboardList className="h-5 w-5 text-indigo-600" aria-hidden strokeWidth={2} />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-slate-950">
                          Обязательное обучение
                        </p>
                        <p className="text-xs text-slate-500">
                          47 из 50 сотрудников прошли курсы
                        </p>
                      </div>
                    </div>

                    <span className="text-sm font-bold text-indigo-600">94%</span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full"
                      style={{ width: '94%', backgroundColor: PRIMARY_CONTAINER }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-100 bg-white p-4">
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
                      <BookOpen className="h-5 w-5 text-blue-600" aria-hidden strokeWidth={2} />
                    </div>

                    <p className="text-2xl font-bold text-slate-950">128</p>
                    <p className="mt-1 text-sm text-slate-500">записей в цифровых журналах</p>
                  </div>

                  <div className="rounded-2xl border border-slate-100 bg-white p-4">
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-green-50">
                      <Award className="h-5 w-5 text-green-600" aria-hidden strokeWidth={2} />
                    </div>

                    <p className="text-2xl font-bold text-slate-950">36</p>
                    <p className="mt-1 text-sm text-slate-500">сертификатов сформировано</p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-green-100 bg-green-50 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white">
                      <CheckCircle2
                        className="h-6 w-6 fill-green-600 text-green-600"
                        aria-hidden
                        strokeWidth={2}
                      />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-950">
                        Компания готова к проверке
                      </p>
                      <p className="text-xs text-slate-500">
                        Данные, журналы и сертификаты собраны
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-green-600">
                    OK
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className="space-y-12">
          <div className="space-y-4 text-center">
            <h2
              className="text-2xl font-semibold tracking-[-0.01em] md:text-[32px] md:leading-10"
              style={{ color: ON_SURFACE }}
            >
              Комплексное решение для вашего бизнеса
            </h2>

            <div
              className="mx-auto h-1 w-24 rounded-full"
              style={{ backgroundColor: PRIMARY_CONTAINER }}
            />
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon

              return (
                <div
                  key={f.title}
                  className={`space-y-4 rounded-xl border border-slate-200 bg-white p-8 transition-transform duration-200 ease-out hover:-translate-y-0.5 ${premiumShadow}`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-indigo-50">
                    <Icon className="h-8 w-8 text-indigo-600" aria-hidden strokeWidth={1.75} />
                  </div>

                  <h3
                    className="text-xl font-semibold leading-8 tracking-[-0.01em] md:text-2xl"
                    style={{ color: ON_SURFACE }}
                  >
                    {f.title}
                  </h3>

                  <p className="text-base leading-6" style={{ color: ON_SURFACE_VARIANT }}>
                    {f.body}
                  </p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Stats */}
        <section
          className="relative overflow-hidden rounded-3xl p-8 text-white md:p-12"
          style={{ backgroundColor: PRIMARY }}
        >
          <div
            aria-hidden
            className="absolute right-0 top-0 h-full w-1/3 translate-x-20 rotate-12 bg-white opacity-10"
          />

          <div className="relative z-10 grid grid-cols-2 gap-8 text-center md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="space-y-2">
                <p className="text-3xl font-bold md:text-4xl">{s.value}</p>
                <p className="text-sm text-indigo-100">{s.label}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}