import { type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import skillpassLogo from '../../assets/logo.png'

type AuthShellProps = {
  badge: string
  title: string
  subtitle: string
  children: ReactNode
  /** Контент правой колонки — список преимуществ/иллюстрация. */
  side: ReactNode
}

const pageBackground = [
  'radial-gradient(circle at top left, rgba(247, 215, 116, 0.4), transparent 32%)',
  'radial-gradient(circle at bottom right, rgba(242, 182, 50, 0.22), transparent 30%)',
  'linear-gradient(135deg, #FFF8E8 0%, #FFF1C9 55%, #F7D774 100%)',
].join(', ')

export default function AuthShell({ badge, title, subtitle, children, side }: AuthShellProps) {
  const reduce = useReducedMotion()

  return (
    <div
      className="relative min-h-screen overflow-hidden text-sc-navy"
      style={{ background: pageBackground }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -left-[10%] top-[6%] h-[min(54vw,30rem)] w-[min(54vw,30rem)] rounded-full bg-[#F7D774]/30 blur-[110px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-[6%] top-[24%] h-[min(46vw,24rem)] w-[min(46vw,24rem)] rounded-full bg-[#F2B632]/15 blur-[96px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-12%] left-1/2 h-[min(60vw,32rem)] w-[min(60vw,32rem)] -translate-x-1/2 rounded-full bg-[#FFF8E8]/90 blur-[80px]"
      />

      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <a href="/" className="flex shrink-0 items-center" aria-label="SkillPass home">
          <img
            src={skillpassLogo}
            alt="SkillPass"
            width={220}
            height={64}
            className="h-[44px] w-auto object-contain drop-shadow-[0_2px_6px_rgba(31,26,18,0.18)] sm:h-[52px]"
            decoding="async"
          />
        </a>

        <a
          href="/"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[rgba(31,26,18,0.12)] bg-white/80 px-4 text-sm font-semibold text-sc-navy shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-[rgba(230,168,32,0.45)] hover:bg-[#FFF4D6] sm:h-11 sm:px-5"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M15 6L9 12L15 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          На главную
        </a>
      </header>

      <main className="relative z-10 mx-auto grid max-w-[77rem] gap-10 px-5 pb-16 pt-6 md:px-8 md:pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:px-10 lg:pb-24 lg:pt-14">
        <motion.section
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-center"
        >
          <motion.span
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex w-fit items-center gap-2 rounded-full border border-[rgba(242,182,50,0.4)] bg-white/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1F1A12] shadow-[0_6px_24px_rgba(31,26,18,0.06)] backdrop-blur"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#F7B72C]" />
            {badge}
          </motion.span>

          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 font-['Poppins',sans-serif] text-3xl font-bold leading-tight tracking-tight text-[#1F1A12] sm:text-4xl md:text-[2.75rem] md:leading-[1.12]"
          >
            {title}
          </motion.h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 max-w-xl text-base leading-relaxed text-[rgba(31,26,18,0.78)] md:text-lg md:leading-8"
          >
            {subtitle}
          </motion.p>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8"
          >
            {side}
          </motion.div>
        </motion.section>

        <motion.section
          initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 translate-y-3 scale-[0.98] rounded-[28px] bg-[#F2B632]/15 blur-2xl"
          />
          <div className="relative overflow-hidden rounded-[28px] border border-[rgba(242,182,50,0.4)] bg-white/95 shadow-[0_24px_60px_rgba(31,26,18,0.14)] backdrop-blur">
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sc-brand/15 blur-3xl" />
            <div className="pointer-events-none absolute -left-20 bottom-[-6rem] h-60 w-60 rounded-full bg-sc-light-yellow/25 blur-3xl" />
            <div className="relative p-6 sm:p-8 md:p-10">{children}</div>
          </div>
        </motion.section>
      </main>
    </div>
  )
}
