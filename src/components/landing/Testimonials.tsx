import { useRef } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import logoNet from '../../assets/logoNet.png'
import logoSkill from '../../assets/logo.png'

const NET_TAGS = [
  'Пожарная безопасность',
  'Охрана труда',
  'Антитеррор',
  'СЭЗ и парамедика',
  '100% гарантия',
]

const SKILL_TAGS = [
  'Видеоуроки',
  'Чек-листы',
  'Astana Hub',
  'B2B + B2G',
  'Электронные журналы',
]

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * Math.min(1, Math.max(0, t))
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number) {
  const u = Math.min(1, Math.max(0, t))
  return `rgb(${Math.round(lerp(a[0], b[0], u))}, ${Math.round(
    lerp(a[1], b[1], u),
  )}, ${Math.round(lerp(a[2], b[2], u))})`
}

const NET_BG: [number, number, number] = [255, 248, 220]
const MID_BG: [number, number, number] = [255, 246, 232]
const SKILL_BG: [number, number, number] = [255, 244, 214]

const NET_ACCENT: [number, number, number] = [230, 168, 32]
const SKILL_ACCENT: [number, number, number] = [31, 26, 18]

type TagsRowProps = {
  tags: ReadonlyArray<string>
  opacity: MotionValue<number>
  y: MotionValue<number>
  align: 'left' | 'right'
  accentColor: string
}

function TagsRow({ tags, opacity, y, align, accentColor }: TagsRowProps) {
  return (
    <motion.div
      className={`flex flex-wrap gap-2 ${align === 'right' ? 'justify-end' : 'justify-start'}`}
      style={{ opacity, y }}
    >
      {tags.map((t) => (
        <span
          key={t}
          className="rounded-full border bg-white/70 px-3 py-1 text-xs font-semibold backdrop-blur-sm"
          style={{ borderColor: `${accentColor}40`, color: accentColor }}
        >
          {t}
        </span>
      ))}
    </motion.div>
  )
}

function CompanyEvolutionStatic() {
  return (
    <section className="relative bg-gradient-to-b from-sc-soft via-white to-sc-soft py-16 md:py-24">
      <div className="mx-auto max-w-5xl px-5 md:px-8">
        <div className="mb-12 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-sc-brand">Наш путь</p>
          <h2 className="mt-3 font-['Poppins',sans-serif] text-3xl font-bold leading-tight text-sc-navy md:text-5xl">
            От NETPOZHARA — к SkillPass
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <article className="rounded-[24px] border border-[rgba(230,168,32,0.35)] bg-white p-8 shadow-[0_20px_50px_rgba(31,26,18,0.08)]">
            <div className="flex h-24 items-center justify-center">
              <img src={logoNet} alt="NETPOZHARA" className="h-24 w-auto object-contain" />
            </div>
            <h3 className="mt-6 font-['Poppins',sans-serif] text-xl font-bold text-sc-navy">
              NETPOZHARA — с 2018 года
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-sc-muted">
              Услуги «под ключ» по пожарной безопасности и охране труда: обучение, технические
              работы, освидетельствование, документация. 100% гарантия — при предписании
              исправляем за свой счёт или возмещаем штраф.
            </p>
          </article>

          <article className="rounded-[24px] border border-[rgba(230,168,32,0.45)] bg-white p-8 shadow-[0_20px_50px_rgba(31,26,18,0.08)]">
            <div className="flex min-h-[5.5rem] items-center justify-center pt-1">
              {/*
                Логотип с прозрачным PNG: белый PASS читается на тёмной подложке.
                Плашка — только размер блока текста логотипа, не во всю ширину карточки.
              */}
              <div className="inline-flex items-center justify-center rounded-xl bg-[#2A241B] px-5 py-2.5 ring-1 ring-[rgba(247,183,44,0.22)] shadow-[0_10px_30px_rgba(31,26,18,0.12)]">
                <img src={logoSkill} alt="SkillPass" className="h-11 w-auto object-contain md:h-12" />
              </div>
            </div>
            <h3 className="mt-6 font-['Poppins',sans-serif] text-xl font-bold text-sc-navy">
              SkillPass — IT-платформа
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-sc-muted">
              Видеоуроки на базе AI-генератора, чек-листы для ответственных,
              тесты и сертификаты. Помогаем заранее подготовиться к проверкам и снизить риск
              штрафов. Резидент Astana Hub.
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}

export default function CompanyEvolution() {
  const reduce = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  })

  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    mass: 0.4,
  })

  const netOpacity = useTransform(progress, [0, 0.32, 0.5], [1, 1, 0])
  const netY = useTransform(progress, [0, 0.5], [0, -24])

  const skillOpacity = useTransform(progress, [0.5, 0.68, 1], [0, 1, 1])
  const skillY = useTransform(progress, [0.5, 1], [24, 0])

  const logoNetOpacity = useTransform(progress, [0.35, 0.55], [1, 0])
  const logoNetScale = useTransform(progress, [0.3, 0.55], [1, 0.82])
  const logoNetRotate = useTransform(progress, [0.3, 0.55], [0, -8])
  const logoNetBlur = useTransform(progress, [0.3, 0.55], [0, 6])
  const logoNetFilter = useTransform(logoNetBlur, (b) => `blur(${b}px)`)

  const logoSkillOpacity = useTransform(progress, [0.45, 0.65], [0, 1])
  const logoSkillScale = useTransform(progress, [0.45, 0.7, 1], [0.82, 1.02, 1])
  const logoSkillRotate = useTransform(progress, [0.45, 0.7], [8, 0])
  const logoSkillBlur = useTransform(progress, [0.45, 0.65], [6, 0])
  const logoSkillFilter = useTransform(logoSkillBlur, (b) => `blur(${b}px)`)

  const cardScale = useTransform(progress, [0, 0.5, 1], [1, 1.06, 1])
  const cardRotate = useTransform(progress, [0, 0.5, 1], [0, 2, 0])
  const cardBg = useTransform(progress, (v) => {
    if (v < 0.45) return 'rgba(31, 26, 18, 0)'
    const t = Math.min(1, (v - 0.45) / 0.25)
    return `rgba(31, 26, 18, ${t})`
  })
  const cardShadow = useTransform(progress, (v) => {
    if (v < 0.45) return '0 0 0 rgba(0,0,0,0)'
    const t = Math.min(1, (v - 0.45) / 0.25)
    return `0 30px 80px -20px rgba(31, 26, 18, ${0.42 * t}), 0 12px 32px -12px rgba(31, 26, 18, ${0.28 * t})`
  })
  const shineOpacity = useTransform(progress, [0.45, 0.7], [0, 1])

  const bgColor = useTransform(progress, (v) =>
    v < 0.5
      ? lerpColor(NET_BG, MID_BG, v / 0.5)
      : lerpColor(MID_BG, SKILL_BG, (v - 0.5) / 0.5),
  )

  const accentColor = useTransform(progress, (v) => lerpColor(NET_ACCENT, SKILL_ACCENT, v))
  const accentSolidNet = `rgb(${NET_ACCENT.join(',')})`
  const accentSolidSkill = `rgb(${SKILL_ACCENT.join(',')})`

  const yearLabelNet = useTransform(progress, [0, 0.4], [1, 0])
  const yearLabelSkill = useTransform(progress, [0.6, 1], [0, 1])

  const orbA = useTransform(progress, (v) => {
    const opacity = lerp(0.55, 0, v)
    return `radial-gradient(45% 45% at 30% 35%, rgba(251, 191, 36, ${opacity}), transparent 70%)`
  })
  const orbB = useTransform(progress, (v) => {
    const opacity = lerp(0, 0.5, v)
    return `radial-gradient(45% 45% at 70% 65%, rgba(247, 183, 44, ${opacity}), transparent 70%)`
  })

  const ringRotate = useTransform(progress, [0, 1], [0, 180])
  const ringRotateInverse = useTransform(progress, [0, 1], [0, -180])

  const barScaleX = progress
  const dotPos = useTransform(progress, (v) => `${lerp(0, 100, v)}%`)

  if (reduce) {
    return <CompanyEvolutionStatic />
  }

  return (
    <section ref={sectionRef} className="relative h-[260vh]">
      <motion.div
        className="sticky top-0 flex h-screen w-full flex-col overflow-hidden"
        style={{ backgroundColor: bgColor }}
      >
        {/* Animated background orbs */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: orbA }}
        />
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: orbB }}
        />

        <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl flex-col px-5 pb-10 pt-10 md:px-8 md:pb-14 md:pt-14 lg:px-10">
          {/* Header */}
          <div className="mb-6 flex items-center justify-center md:mb-8">
            <div className="flex items-center gap-3 rounded-full border border-white/70 bg-white/70 px-4 py-1.5 backdrop-blur-md">
              <motion.span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              <p
                className="text-[11px] font-bold uppercase tracking-[0.22em]"
                style={{ color: 'rgb(71, 85, 105)' }}
              >
                Наш путь
              </p>
            </div>
          </div>

          {/* Main grid: left text — center logo — right text */}
          <div className="grid flex-1 grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr] md:gap-8 lg:gap-10">
            {/* LEFT: NETPOZHARA */}
            <motion.div
              className="order-2 hidden min-w-0 max-w-md flex-col gap-5 md:order-1 md:flex"
              style={{ opacity: netOpacity, y: netY }}
            >
              <div className="flex items-center gap-2">
                <span className="h-px w-8 rounded bg-sc-gold" />
                <motion.span
                  className="text-[11px] font-bold uppercase tracking-[0.22em]"
                  style={{ color: accentSolidNet, opacity: yearLabelNet }}
                >
                  2018 — сегодня
                </motion.span>
              </div>

              <h2 className="font-['Poppins',sans-serif] text-3xl font-bold leading-tight text-slate-900 md:text-[34px] md:leading-[1.1]">
                NETPOZHARA
              </h2>

              <p className="text-sm leading-relaxed text-slate-600 md:text-base">
                С 2018 года работаем на рынке услуг пожарной безопасности и охраны труда.
                Выполняем работы «под ключ»: обучение, технические работы, освидетельствование,
                документация — готовим объект к проверке гос. надзорных органов. Даём 100%
                гарантию: при предписании исправляем за свой счёт или возмещаем штраф.
              </p>

              <TagsRow
                tags={NET_TAGS}
                opacity={netOpacity}
                y={netY}
                align="left"
                accentColor={accentSolidNet}
              />
            </motion.div>

            {/* CENTER: morphing logo card */}
            <div className="order-1 flex shrink-0 items-center justify-center md:order-2">
              <div className="relative flex items-center justify-center" style={{ width: 320, height: 320 }}>
                {/* Decorative rotating rings */}
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute -inset-10 rounded-full border-2 border-dashed"
                  style={{
                    rotate: ringRotate,
                    borderColor: accentColor,
                    opacity: 0.18,
                  }}
                />
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute -inset-20 rounded-full border"
                  style={{
                    rotate: ringRotateInverse,
                    borderColor: accentColor,
                    opacity: 0.12,
                  }}
                />

                {/* Glow halo */}
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-[2rem] blur-2xl"
                  style={{
                    backgroundColor: accentColor,
                    opacity: 0.22,
                    scale: cardScale,
                  }}
                />

                {/* Logo card */}
                <motion.div
                  className="relative flex items-center justify-center overflow-hidden rounded-[2rem]"
                  style={{
                    width: 260,
                    height: 260,
                    backgroundColor: cardBg,
                    boxShadow: cardShadow,
                    scale: cardScale,
                    rotate: cardRotate,
                  }}
                >
                  {/* Inner shine — viewable only when dark card materializes */}
                  <motion.div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 rounded-[2rem]"
                    style={{
                      opacity: shineOpacity,
                      background:
                        'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 55%)',
                    }}
                  />

                  <motion.img
                    src={logoNet}
                    alt="NETPOZHARA"
                    draggable={false}
                    className="absolute inset-0 m-auto h-[96%] w-[96%] object-contain"
                    style={{
                      opacity: logoNetOpacity,
                      scale: logoNetScale,
                      rotate: logoNetRotate,
                      filter: logoNetFilter,
                    }}
                  />

                  <motion.img
                    src={logoSkill}
                    alt="SkillPass"
                    draggable={false}
                    className="absolute inset-0 m-auto h-[64%] w-[80%] object-contain"
                    style={{
                      opacity: logoSkillOpacity,
                      scale: logoSkillScale,
                      rotate: logoSkillRotate,
                      filter: logoSkillFilter,
                    }}
                  />
                </motion.div>

                {/* Year pill below card */}
                <div className="absolute -bottom-12 left-1/2 -translate-x-1/2">
                  <div className="relative h-7 w-32">
                    <motion.span
                      className="absolute inset-0 flex items-center justify-center rounded-full bg-white/80 text-[11px] font-bold uppercase tracking-widest text-[#B7791F] shadow-sm backdrop-blur-sm"
                      style={{ opacity: yearLabelNet }}
                    >
                      Сервис · 2018
                    </motion.span>
                    <motion.span
                      className="absolute inset-0 flex items-center justify-center rounded-full bg-white/80 text-[11px] font-bold uppercase tracking-widest text-[#1F1A12] shadow-sm backdrop-blur-sm"
                      style={{ opacity: yearLabelSkill }}
                    >
                      Платформа · 2025
                    </motion.span>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: SKILLPASS */}
            <motion.div
              className="order-3 hidden min-w-0 max-w-md flex-col gap-5 md:flex md:items-end md:text-right"
              style={{ opacity: skillOpacity, y: skillY }}
            >
              <div className="flex items-center gap-2">
                <motion.span
                  className="text-[11px] font-bold uppercase tracking-[0.22em]"
                  style={{ color: accentSolidSkill, opacity: yearLabelSkill }}
                >
                  2025 — будущее
                </motion.span>
                <span className="h-px w-8 rounded bg-sc-light-yellow" />
              </div>

              <h2 className="font-['Poppins',sans-serif] text-3xl font-bold leading-tight text-slate-900 md:text-[34px] md:leading-[1.1]">
                SkillPass
              </h2>

              <p className="text-sm leading-relaxed text-slate-600 md:text-base">
                Превращаем семь лет экспертизы в платформу для инженеров и бизнеса. AI-ассистент
                и видеоуроки на базе AI-генератора, чек-листы для ответственных лиц, тесты и
                внутренние сертификаты — помогаем заранее подготовиться к проверкам, снизить
                риск штрафов и сократить затраты на безопасность. Резидент Astana Hub.
              </p>

              <TagsRow
                tags={SKILL_TAGS}
                opacity={skillOpacity}
                y={skillY}
                align="right"
                accentColor={accentSolidSkill}
              />
            </motion.div>
          </div>

          {/* Mobile text: stacked vertical */}
          <div className="mt-8 grid grid-cols-1 gap-6 md:hidden">
            <motion.div
              className="space-y-3"
              style={{ opacity: netOpacity, y: netY }}
            >
              <p
                className="text-[11px] font-bold uppercase tracking-[0.22em]"
                style={{ color: accentSolidNet }}
              >
                NETPOZHARA · с 2018
              </p>
              <p className="text-sm leading-relaxed text-slate-600">
                Услуги «под ключ» по пожарной безопасности и охране труда: обучение, тех.
                работы, документация. 100% гарантия — при предписании исправляем или возмещаем
                штраф.
              </p>
            </motion.div>
            <motion.div
              className="space-y-3"
              style={{ opacity: skillOpacity, y: skillY }}
            >
              <p
                className="text-[11px] font-bold uppercase tracking-[0.22em]"
                style={{ color: accentSolidSkill }}
              >
                SKILLPASS · 2025
              </p>
              <p className="text-sm leading-relaxed text-slate-600">
                Платформа с видеоуроками, чек-листы и сертификаты — готовим
                к проверкам без штрафов. Резидент Astana Hub.
              </p>
            </motion.div>
          </div>

          {/* Bottom progress track */}
          <div className="mt-10 flex flex-col items-center gap-3">
            <div className="relative h-1.5 w-64 overflow-hidden rounded-full bg-white/60 backdrop-blur-sm">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  width: '100%',
                  scaleX: barScaleX,
                  transformOrigin: '0% 50%',
                  background:
                    'linear-gradient(90deg, #E6A820 0%, #F7B72C 50%, #1F1A12 100%)',
                }}
              />
              <motion.div
                className="absolute top-1/2 -mt-1.5 h-3 w-3 rounded-full bg-white shadow"
                style={{
                  left: dotPos,
                  x: '-50%',
                  borderColor: accentColor,
                  borderWidth: 2,
                  borderStyle: 'solid',
                }}
              />
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              Прокрутите, чтобы увидеть трансформацию
            </p>
          </div>
        </div>
      </motion.div>
    </section>
  )
}
