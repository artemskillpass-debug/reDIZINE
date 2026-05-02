import {
  HERO_BADGE,
  HERO_CTA_PRIMARY,
  HERO_CTA_SECONDARY,
  HERO_SUBTITLE,
  HERO_TITLE,
} from '../../data/landingContent'
import heroVisual from '../../assets/4545 1.png'

const heroBackground = [
  'radial-gradient(circle at top left, rgba(247, 215, 116, 0.35), transparent 30%)',
  'radial-gradient(circle at top right, rgba(242, 182, 50, 0.18), transparent 28%)',
  'linear-gradient(135deg, #FFF8E8 0%, #FFF1C9 55%, #F7D774 100%)',
].join(', ')

export default function Hero() {
  return (
    <section
      className="relative overflow-hidden border-b border-[rgba(242,182,50,0.28)]"
      style={{ background: heroBackground }}
    >
      {/* Мягкие световые пятна — премиум-глубина без «плашки» */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-[12%] top-[8%] h-[min(52vw,28rem)] w-[min(52vw,28rem)] rounded-full bg-[#F7D774]/25 blur-[100px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-[8%] top-[22%] h-[min(48vw,24rem)] w-[min(48vw,24rem)] rounded-full bg-[#F2B632]/12 blur-[88px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-10%] left-1/3 h-[min(60vw,32rem)] w-[min(60vw,32rem)] -translate-x-1/2 rounded-full bg-[#FFF8E8]/90 blur-[80px]"
      />

      <div className="relative z-10 mx-auto max-w-[77rem] px-5 pb-12 pt-16 text-center md:px-8 md:pb-16 md:pt-20 lg:px-10 lg:pb-20 lg:pt-24">
        <div className="relative mx-auto max-w-4xl space-y-6">
          {HERO_BADGE ? (
            <p
              className="mx-auto inline-flex max-w-[90%] rounded-full border border-[rgba(242,182,50,0.35)] bg-[rgba(255,255,255,0.65)] px-4 py-2 text-sm font-medium text-[#1F1A12] shadow-[0_6px_24px_rgba(31,26,18,0.06)] backdrop-blur-sm"
            >
              {HERO_BADGE}
            </p>
          ) : null}

          <h1 className="font-['Poppins',sans-serif] text-3xl font-bold leading-tight tracking-tight text-[#1F1A12] sm:text-4xl md:text-5xl md:leading-[1.15] lg:text-[3.25rem]">
            {HERO_TITLE}
          </h1>

          <p
            className="mx-auto max-w-2xl text-base leading-relaxed md:text-lg md:leading-8"
            style={{ color: 'rgba(31, 26, 18, 0.78)' }}
          >
            {HERO_SUBTITLE}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 md:gap-4">
            <a
              href="/login"
              className="inline-flex min-h-12 min-w-[10rem] items-center justify-center rounded-3xl bg-[#1F1A12] px-8 text-base font-semibold text-white shadow-[0_16px_40px_rgba(31,26,18,0.18)] transition hover:bg-[#2d261a] hover:shadow-[0_20px_48px_rgba(31,26,18,0.22)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1A12]"
            >
              {HERO_CTA_PRIMARY}
            </a>

            <a
              href="/demo"
              className="inline-flex min-h-12 min-w-[10rem] items-center justify-center rounded-3xl border border-[rgba(31,26,18,0.12)] bg-white px-8 text-base font-semibold text-[#1F1A12] shadow-[0_8px_28px_rgba(31,26,18,0.07)] transition hover:border-[rgba(31,26,18,0.18)] hover:shadow-[0_12px_36px_rgba(31,26,18,0.1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1A12]"
            >
              {HERO_CTA_SECONDARY}
            </a>
          </div>
        </div>

        <div className="relative mx-auto mt-10 w-full max-w-6xl lg:mt-14">
          {/* Лёгкое свечение за карточкой скриншота */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 h-[72%] w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-[32px] bg-[#F2B632]/08 blur-[48px]"
          />
          <img
            src={heroVisual}
            alt="Интерфейс Skill Pass: обучение, аналитика и мобильное приложение для безопасности на производстве"
            className="relative mx-auto w-full rounded-[24px] border border-[rgba(242,182,50,0.35)] bg-white object-contain shadow-[0_24px_60px_rgba(31,26,18,0.1)] md:rounded-[28px]"
            width={1440}
            height={900}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </div>
      </div>
    </section>
  )
}
