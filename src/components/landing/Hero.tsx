import {
  HERO_BADGE,
  HERO_CTA_PRIMARY,
  HERO_CTA_SECONDARY,
  HERO_IMAGE,
} from '../../data/landingContent'

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-sc-soft bg-gradient-to-br from-white via-sc-soft/40 to-white">
      <div className="pointer-events-none absolute left-[-8rem] top-16 h-72 w-72 rounded-full bg-sc-brand/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 right-[-8rem] h-80 w-80 rounded-full bg-sc-soft/80 blur-3xl" />

      <div className="relative mx-auto max-w-[77rem] px-5 pb-10 pt-10 md:px-8 lg:px-0 lg:pb-14 lg:pt-12">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/70 bg-white/90 px-6 py-12 text-center shadow-xl shadow-slate-900/5 backdrop-blur md:px-12 md:py-16 lg:px-20">
          <div className="pointer-events-none absolute left-[-6rem] top-[-6rem] h-72 w-72 rounded-full bg-sc-brand/10 blur-3xl" />
          <div className="pointer-events-none absolute bottom-[-8rem] right-[-8rem] h-80 w-80 rounded-full bg-sc-soft blur-3xl" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.08),transparent_35%)]" />

          <div className="relative mx-auto max-w-5xl">
            <p className="mx-auto inline-flex rounded-full border border-sc-brand/20 bg-sc-brand/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-sc-brand">
              {HERO_BADGE}
            </p>

            <h1 className="mt-6 font-['Poppins',sans-serif] text-3xl font-semibold leading-tight tracking-tight text-sc-navy sm:text-4xl md:text-5xl lg:text-[3.25rem]">
              SkillPass — ведущая платформа для корпоративного обучения и управления комплаенсом в
              Казахстане
            </h1>

            <p className="mx-auto mt-5 max-w-3xl text-base leading-8 text-sc-muted md:text-lg">
              Мы помогаем компаниям эффективно обучать сотрудников, обеспечивать соответствие
              нормативным требованиям и повышать профессиональный уровень команды.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:mt-10 md:gap-4">
              <a
                href="#"
                className="inline-flex min-h-12 min-w-[10rem] items-center justify-center rounded-full bg-sc-brand px-8 text-base font-semibold text-white shadow-lg shadow-violet-900/10 transition hover:-translate-y-0.5 hover:bg-sc-brand-hover"
              >
                {HERO_CTA_PRIMARY}
              </a>

              <a
                href="#"
                className="inline-flex min-h-12 min-w-[10rem] items-center justify-center rounded-full border border-slate-200 bg-white px-8 text-base font-semibold text-sc-brand transition hover:-translate-y-0.5 hover:border-sc-brand/40 hover:bg-white"
              >
                {HERO_CTA_SECONDARY}
              </a>
            </div>
          </div>
        </div>

        <div className="relative mx-auto mt-10 max-w-5xl lg:mt-14">
          <div className="pointer-events-none absolute -inset-x-4 -inset-y-6 rounded-[2rem] bg-linear-to-b from-violet-500/5 via-transparent to-transparent blur-3xl" />

          <img
            src={HERO_IMAGE}
            alt="Главная страница SkillPass"
            className="relative z-10 mx-auto w-full rounded-2xl object-contain shadow-2xl shadow-slate-900/10 md:rounded-3xl"
            width={1200}
            height={720}
            loading="eager"
            fetchPriority="high"
          />
        </div>
      </div>
    </section>
  )
}