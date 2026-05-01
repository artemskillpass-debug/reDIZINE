// import { useMemo, useState, useCallback, useRef, useId } from 'react'
// import type { MotionValue } from 'motion/react'
// import {
//   motion,
//   useMotionValueEvent,
//   useReducedMotion,
//   useScroll,
//   useTransform,
// } from 'motion/react'
// import logoOld from '../../assets/logoNet.png'
// import logoNew from '../../assets/logo.png'

// const LEFT_TIMELINE: ReadonlyArray<{ year: string; text: string }> = [
//   { year: '2018', text: 'Первые клиенты — ТЦ и офисы Алматы' },
//   { year: '2020', text: '50+ компаний, 5 направлений безопасности' },
//   { year: '2022', text: 'Выявили: рынок страдает от бумажного хаоса' },
//   { year: '2023', text: 'Решение: нужна цифровая платформа' },
// ]

// const LEFT_TAG_STRINGS = [
//   'Сервисная компания',
//   'Офлайн-формат',
//   '50+ клиентов',
//   'Ручные журналы',
// ] as const

// const METRICS_IT = [
//   { val: '200+', lbl: 'Компаний', icon: '🏢', color: 'bg-violet-50 border-violet-100' },
//   { val: '13M ₸', lbl: 'MRR', icon: '📈', color: 'bg-emerald-50 border-emerald-100' },
//   { val: '13', lbl: 'Направлений', icon: '📚', color: 'bg-blue-50 border-blue-100' },
//   { val: '0', lbl: 'Штрафов', icon: '✅', color: 'bg-green-50 border-green-100' },
// ] as const

// const RIGHT_TAG_STRINGS = ['SaaS платформа', 'AI-ассистент', 'Astana Hub', 'B2B + B2G'] as const

// const ORBIT_CHIP_LABELS = [
//   { text: 'ПБ', angle: 0 },
//   { text: 'ОТ', angle: 90 },
//   { text: 'СЭС', angle: 180 },
//   { text: 'АТ', angle: 270 },
// ] as const

// const PROGRESS_STEP_LABELS = ['Сервис', 'Идея', 'Запуск', 'IT'] as const

// function clamp01(v: number): number {
//   if (!Number.isFinite(v)) return 0
//   return Math.min(1, Math.max(0, v))
// }

// function lerpNum(a: number, b: number, tRaw: number): number {
//   return a + (b - a) * clamp01(tRaw)
// }

// function hexToRgb(hex: string): { r: number; g: number; b: number } {
//   const h = hex.replace(/^#/, '')
//   const bigint = Number.parseInt(h.length === 6 ? h : h.slice(0, 6), 16)
//   return {
//     r: (bigint >> 16) & 255,
//     g: (bigint >> 8) & 255,
//     b: bigint & 255,
//   }
// }

// function lerpRgbHex(hexA: string, hexB: string, t: number): string {
//   const A = hexToRgb(hexA)
//   const B = hexToRgb(hexB)
//   const u = clamp01(t)
//   return `rgb(${Math.round(lerpNum(A.r, B.r, u))}, ${Math.round(
//     lerpNum(A.g, B.g, u),
//   )}, ${Math.round(lerpNum(A.b, B.b, u))})`
// }

// const ORB_A = 'radial-gradient(circle, rgba(41,55,69,0.15) 0%, transparent 70%)'
// const ORB_B = 'radial-gradient(circle, rgba(102,51,187,0.25) 0%, transparent 70%)'
// const ORB_C = 'radial-gradient(circle, rgba(99,102,241,0.4) 0%, transparent 70%)'

// const SHINE_A =
//   'linear-gradient(135deg, rgba(255,255,255,0.15) 0%, transparent 60%)'
// const SHINE_B =
//   'linear-gradient(135deg, rgba(255,255,255,0.2) 0%, transparent 60%)'
// const SHINE_C =
//   'linear-gradient(135deg, rgba(99,102,241,0.3) 0%, transparent 60%)'

// const SHADOW_1 = '0 12px 40px rgba(41, 55, 69, 0.22)'
// const SHADOW_2 = '0 24px 60px rgba(102, 51, 187, 0.35)'
// const SHADOW_3 =
//   '0 0 48px rgba(59, 130, 246, 0.45), 0 0 88px rgba(102, 51, 187, 0.4)'

// type ParticleConfig = {
//   id: number
//   left: string
//   top: string
//   size: number
//   delay: number
// }

// /** Частица фона — хуки useTransform только внутри компонента. */
// function FloatingParticle({
//   particle,
//   scrollYProgress,
// }: {
//   particle: ParticleConfig
//   scrollYProgress: MotionValue<number>
// }) {
//   const opacity = useTransform(scrollYProgress, (latest) => {
//     const sv = clamp01(latest)
//     if (sv <= 0.3 || sv >= 0.9) return 0
//     if (sv <= 0.5) return lerpNum(0, 0.8, (sv - 0.3) / 0.2)
//     return lerpNum(0.8, 0, (sv - 0.5) / 0.4)
//   })
//   const y = useTransform(scrollYProgress, (latest) =>
//     lerpNum(0, -(30 + particle.id * 8), clamp01(latest)),
//   )

//   return (
//     <motion.div
//       className="pointer-events-none absolute rounded-full bg-sc-brand/40"
//       style={{
//         left: particle.left,
//         top: particle.top,
//         width: particle.size,
//         height: particle.size,
//         opacity,
//         y,
//       }}
//     />
//   )
// }

// /** Степ-индикатор прогресса. */
// function ProgressStepDot({
//   label,
//   stepIndex,
//   scrollYProgress,
// }: {
//   label: string
//   stepIndex: number
//   scrollYProgress: MotionValue<number>
// }) {
//   const t = stepIndex * 0.25
//   const dotLowRaw = Math.max(0, t - 0.05)
//   const dotHighRaw = Math.min(1, t + 0.05)
//   const dotLow = dotHighRaw > dotLowRaw ? dotLowRaw : Math.max(0, dotHighRaw - 1e-3)
//   const dotHigh = dotLow < dotHighRaw ? dotHighRaw : Math.min(1, dotLow + 1e-3)

//   const labelLowRaw = Math.max(0, t - 0.1)
//   const labelHighRaw = Math.min(1, t + 0.1)
//   const labelLow =
//     labelHighRaw > labelLowRaw ? labelLowRaw : Math.max(0, labelHighRaw - 1e-3)
//   const labelHigh =
//     labelLow < labelHighRaw ? labelHighRaw : Math.min(1, labelLow + 1e-3)

//   const dotBg = useTransform(scrollYProgress, (latest) => {
//     const sv = clamp01(latest)
//     const span = dotHigh - dotLow
//     if (span <= 0) return '#6633bb'
//     const u = clamp01((sv - dotLow) / span)
//     return lerpRgbHex('#cbd5e1', '#6633bb', u)
//   })

//   const dotScale = useTransform(scrollYProgress, (latest) => {
//     const sv = clamp01(latest)
//     const span = dotHigh - dotLow
//     if (span <= 0) return 1.8
//     const u = clamp01((sv - dotLow) / span)
//     return lerpNum(1, 1.8, u)
//   })

//   const labelOpacity = useTransform(scrollYProgress, (latest) => {
//     const sv = clamp01(latest)
//     const span = labelHigh - labelLow
//     if (span <= 0) return 1
//     const u = clamp01((sv - labelLow) / span)
//     return lerpNum(0.3, 1, u)
//   })

//   const labelColor = useTransform(scrollYProgress, (latest) => {
//     const sv = clamp01(latest)
//     const span = dotHigh - dotLow
//     if (span <= 0) return '#6633bb'
//     const u = clamp01((sv - dotLow) / span)
//     return lerpRgbHex('#94a3b8', '#6633bb', u)
//   })

//   return (
//     <motion.div className="flex flex-col items-center gap-1">
//       <motion.div style={{ scale: dotScale }}>
//         <motion.div
//           className="h-1.5 w-1.5 rounded-full"
//           style={{ backgroundColor: dotBg }}
//         />
//       </motion.div>
//       <motion.span
//         className="text-[9px] font-semibold uppercase tracking-wide"
//         style={{ opacity: labelOpacity, color: labelColor }}
//       >
//         {label}
//       </motion.span>
//     </motion.div>
//   )
// }

// function TransformationActive() {
//   const sectionRef = useRef<HTMLElement>(null)
//   const dotsPatternId = `trans-dots-${useId().replace(/:/g, '')}`

//   const { scrollYProgress } = useScroll({
//     target: sectionRef,
//     offset: ['start start', 'end end'],
//   })

//   const morphProgress = useTransform(scrollYProgress, [0.4, 0.8], [0, 1], {
//     clamp: true,
//   })

//   const logoFadeOld = useTransform(morphProgress, [0, 0.4, 1], [1, 0, 0])
//   const logoFadeNew = useTransform(morphProgress, [0, 0.4, 1], [0, 1, 1])

//   const logoScale = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.4) return lerpNum(0.6, 1, sv / 0.4)
//     if (sv <= 0.8) return 1
//     return lerpNum(1, 0.75, (sv - 0.8) / 0.2)
//   })

//   const leftOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.38) return 1
//     if (sv <= 0.55) return lerpNum(1, 0, (sv - 0.38) / (0.55 - 0.38))
//     return 0
//   })

//   const rightOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.6) return 0
//     if (sv <= 0.74) return lerpNum(0, 1, (sv - 0.6) / (0.74 - 0.6))
//     return 1
//   })

//   const captionOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.78) return 0
//     if (sv >= 0.92) return 1
//     return (sv - 0.78) / (0.92 - 0.78)
//   })

//   const captionY = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.78) return 8
//     if (sv >= 0.92) return 0
//     return lerpNum(8, 0, (sv - 0.78) / (0.92 - 0.78))
//   })

//   const labelServiceOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.45) return 1
//     if (sv >= 0.5) return 0
//     return (0.5 - sv) / 0.05
//   })

//   const labelItOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.45) return 0
//     if (sv >= 0.5) return 1
//     return (sv - 0.45) / 0.05
//   })

//   const boxShadowMv = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv < 0.45) return SHADOW_1
//     if (sv < 1) {
//       const t = (sv - 0.45) / (1 - 0.45)
//       return t < 0.55 ? SHADOW_2 : SHADOW_3
//     }
//     return SHADOW_3
//   })

//   const [glow, setGlow] = useState<{ xPct: number; yPct: number }>({
//     xPct: 50,
//     yPct: 50,
//   })

//   const onMouseMoveGlow = useCallback((e: React.MouseEvent<HTMLElement>) => {
//     const el = e.currentTarget
//     const rect = el.getBoundingClientRect()
//     const xPct = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100
//     const yPct = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100
//     setGlow({ xPct, yPct })
//   }, [])

//   const barScaleX = useTransform(scrollYProgress, (v) =>
//     Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0,
//   )

//   const bgColor = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     return sv <= 0.5 ? lerpRgbHex('#ffffff', '#f0ebfa', sv / 0.5) : lerpRgbHex('#f0ebfa', '#0f0a1e', (sv - 0.5) / 0.5)
//   })

//   const dotGridOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.3) return lerpNum(0.4, 0.6, sv / 0.3)
//     if (sv <= 0.7) return lerpNum(0.6, 0.3, (sv - 0.3) / 0.4)
//     return lerpNum(0.3, 0.1, (sv - 0.7) / 0.3)
//   })

//   const orbBackground = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv < 1 / 3) return ORB_A
//     if (sv < 2 / 3) return ORB_B
//     return ORB_C
//   })

//   const PARTICLES = useMemo(
//     () =>
//       Array.from({ length: 12 }, (_, i) => ({
//         id: i,
//         left: `${10 + ((i * 7.3) % 80)}%`,
//         top: `${5 + ((i * 11.7) % 90)}%`,
//         size: 3 + (i % 3) * 2,
//         delay: i * 0.4,
//       })),
//     [],
//   )

//   const ring1Scale = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.3) return 1
//     if (sv >= 0.7) return 1.15
//     return lerpNum(1, 1.15, (sv - 0.3) / (0.7 - 0.3))
//   })

//   const ring1Opacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.2 || sv >= 0.9) return 0
//     if (sv <= 0.5) return lerpNum(0, 0.6, (sv - 0.2) / (0.5 - 0.2))
//     return lerpNum(0.6, 0, (sv - 0.5) / (0.9 - 0.5))
//   })

//   const ring2Scale = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.3) return 0.9
//     if (sv >= 0.8) return 1.2
//     return lerpNum(0.9, 1.2, (sv - 0.3) / (0.8 - 0.3))
//   })

//   const ring2Opacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.3) return 0
//     if (sv <= 0.6) return lerpNum(0, 0.4, (sv - 0.3) / (0.6 - 0.3))
//     if (sv >= 1) return 0
//     return lerpNum(0.4, 0, (sv - 0.6) / (1 - 0.6))
//   })

//   const ring3Rotate = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.4) return 0
//     return lerpNum(0, 180, (sv - 0.4) / (1 - 0.4))
//   })
//   const ring3Opacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.4) return 0
//     if (sv >= 0.6) return 1
//     return (sv - 0.4) / (0.6 - 0.4)
//   })

//   const shineOverlay = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv < 1 / 3) return SHINE_A
//     if (sv < 2 / 3) return SHINE_B
//     return SHINE_C
//   })

//   const progressYear2018Color = useTransform(scrollYProgress, (v) =>
//     lerpRgbHex('#64748b', '#cbd5e1', clamp01(v) <= 0.5 ? clamp01(v) / 0.5 : 1),
//   )

//   const progressYear2018Opacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.5) return lerpNum(1, 0.5, sv / 0.5)
//     if (sv <= 0.7) return lerpNum(0.5, 0.3, (sv - 0.5) / (0.7 - 0.5))
//     return 0.3
//   })

//   const progressYear2025Opacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.4) return 0
//     if (sv <= 0.7) return lerpNum(0, 0.7, (sv - 0.4) / (0.7 - 0.4))
//     return lerpNum(0.7, 1, (sv - 0.7) / (1 - 0.7))
//   })

//   const shimmerLeft = useTransform(barScaleX, (b) => `${lerpNum(-8, 224, clamp01(b))}px`)

//   const textOnDark = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.55) return 0
//     if (sv >= 0.7) return 1
//     return (sv - 0.55) / (0.7 - 0.55)
//   })

//   const dividerRightColor = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     const lo = 0.55
//     const hi = 0.78
//     const t = clamp01((sv - lo) / (hi - lo))
//     const r = Math.round(lerpNum(221, 255, t))
//     const g = Math.round(lerpNum(214, 255, t))
//     const b = Math.round(lerpNum(254, 255, t))
//     const a = lerpNum(1, 0.25, t)
//     return `rgba(${r}, ${g}, ${b}, ${a})`
//   })

//   const captionTextColor = useTransform(scrollYProgress, (v) =>
//     lerpRgbHex('#4a5d6d', '#cbd5e1', clamp01((clamp01(v) - 0.45) / (0.78 - 0.45))),
//   )

//   const rightHeadingColor = useTransform(scrollYProgress, (v) =>
//     lerpRgbHex('#293745', '#ffffff', clamp01((clamp01(v) - 0.55) / (0.75 - 0.55))),
//   )

//   const rightDescColor = useTransform(scrollYProgress, (v) =>
//     lerpRgbHex('#4a5d6d', '#cbd5e1', clamp01((clamp01(v) - 0.55) / (0.75 - 0.55))),
//   )

//   const rightTagBorder = useTransform(scrollYProgress, (v) => {
//     const t = clamp01((clamp01(v) - 0.6) / (0.8 - 0.6))
//     const r = Math.round(lerpNum(102, 255, t))
//     const g = Math.round(lerpNum(51, 255, t))
//     const b = Math.round(lerpNum(187, 255, t))
//     const a = lerpNum(0.3, 0.2, t)
//     return `rgba(${r}, ${g}, ${b}, ${a})`
//   })

//   const rightTagBackground = useTransform(scrollYProgress, (v) => {
//     const t = clamp01((clamp01(v) - 0.6) / (0.8 - 0.6))
//     const r = Math.round(lerpNum(102, 255, t))
//     const g = Math.round(lerpNum(51, 255, t))
//     const b = Math.round(lerpNum(187, 255, t))
//     const a = lerpNum(0.05, 0.08, t)
//     return `rgba(${r}, ${g}, ${b}, ${a})`
//   })

//   const rightTagColor = useTransform(scrollYProgress, (v) =>
//     lerpRgbHex('#6633bb', '#e2d9f3', clamp01((clamp01(v) - 0.6) / (0.8 - 0.6))),
//   )

//   const orbitChipOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.5) return 0
//     if (sv >= 0.7) return 1
//     return (sv - 0.5) / 0.2
//   })

//   const dashboardCardOpacity = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.05) return 0
//     if (sv <= 0.18) return lerpNum(0, 1, (sv - 0.05) / (0.18 - 0.05))
//     if (sv <= 0.38) return 1
//     if (sv <= 0.52) return lerpNum(1, 0, (sv - 0.38) / (0.52 - 0.38))
//     return 0
//   })

//   const dashboardCardX = useTransform(scrollYProgress, (v) => {
//     const sv = clamp01(v)
//     if (sv <= 0.05) return 24
//     if (sv <= 0.18) return lerpNum(24, 0, (sv - 0.05) / 0.13)
//     return 0
//   })

//   return (
//     <section ref={sectionRef} className="relative h-[250vh]">
//       <motion.div
//         aria-label="Наш путь: морфинг логотипа SkillPass"
//         className="relative sticky top-0 flex min-h-0 h-[100svh] flex-col overflow-x-clip bg-[#fff]"
//         style={{ backgroundColor: bgColor }}
//         onMouseMove={onMouseMoveGlow}
//       >
//         <motion.div
//           className="pointer-events-none absolute inset-0"
//           style={{ opacity: dotGridOpacity }}
//           aria-hidden="true"
//         >
//           <svg className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
//             <defs>
//               <pattern id={dotsPatternId} x={0} y={0} width={24} height={24} patternUnits="userSpaceOnUse">
//                 <circle cx={1} cy={1} r={1} fill="rgba(102,51,187,0.25)" />
//               </pattern>
//             </defs>
//             <rect width="100%" height="100%" fill={`url(#${dotsPatternId})`} />
//           </svg>
//         </motion.div>

//         <motion.div
//           className="pointer-events-none absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px]"
//           style={{ background: orbBackground }}
//           aria-hidden="true"
//         />

//         {PARTICLES.map((p) => (
//           <FloatingParticle key={p.id} particle={p} scrollYProgress={scrollYProgress} />
//         ))}

//         <div
//           className="pointer-events-none absolute inset-0 transition-opacity duration-300"
//           style={{
//             opacity: 0.35,
//             background: `radial-gradient(55% 45% at ${glow.xPct}% ${glow.yPct}%, rgba(102, 51, 187, 0.14), transparent 60%)`,
//           }}
//         />

//         <div className="relative z-[1] mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-6 px-5 py-8 md:px-8 lg:px-10 [&>*]:shrink-0">
//           <motion.div style={{ opacity: leftOpacity }} className="order-1 min-w-0 w-[260px] space-y-4 md:order-1 xl:w-[300px]">
//             <div className="flex items-center gap-3">
//               <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl shadow-sm shadow-slate-200/80">
//                 🏢
//               </div>
//               <div>
//                 <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-widest text-slate-500">
//                   2018 — 2024
//                 </span>
//               </div>
//             </div>

//             <h2 className="font-['Poppins',sans-serif] text-2xl font-bold leading-snug text-[#293745] md:text-3xl">
//               Классический
//               <br />
//               бизнес
//             </h2>

//             <p className="text-sm leading-relaxed text-[#4a5d6d] md:text-base">
//               Работаем с 2018 года. Выезжаем к клиентам, проводим офлайн-инструктажи, ведём бумажные
//               журналы. Нарабатываем экспертизу в ОТ и ПБ по всему Казахстану.
//             </p>

//             <div className="relative space-y-0 pl-4">
//               <div className="absolute bottom-2 left-0 top-2 w-px bg-slate-200" />
//               {LEFT_TIMELINE.map((item) => (
//                 <div key={item.year} className="relative flex items-start gap-3 pb-4">
//                   <div className="absolute -left-[3px] top-2 z-[1] h-1.5 w-1.5 rounded-full bg-slate-300 ring-2 ring-white" />
//                   <div className="pl-4">
//                     <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
//                       {item.year}
//                     </span>
//                     <p className="mt-1 text-sm text-[#4a5d6d]">{item.text}</p>
//                   </div>
//                 </div>
//               ))}
//             </div>

//             <div className="flex flex-wrap gap-2 pt-1">
//               {LEFT_TAG_STRINGS.map((t) => (
//                 <span
//                   key={t}
//                   className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500"
//                 >
//                   {t}
//                 </span>
//               ))}
//             </div>
//           </motion.div>

//           <div className="relative order-2 flex flex-col items-center justify-center py-0 md:order-2">
//             <motion.div
//               className="pointer-events-none absolute z-[6] hidden lg:block"
//               style={{
//                 right: -180,
//                 top: '8%',
//                 opacity: dashboardCardOpacity,
//                 x: dashboardCardX,
//               }}
//             >
//               <div className="w-[200px] rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-xl shadow-slate-900/10 backdrop-blur-sm">
//                 <div className="mb-3 flex items-center justify-between">
//                   <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
//                     Статус компании
//                   </p>
//                   <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[10px]">
//                     ✓
//                   </span>
//                 </div>
//                 <div className="space-y-2.5">
//                   {[
//                     { label: 'Пожарная безопасность', pct: 92, color: '#6633bb' },
//                     { label: 'Охрана труда', pct: 87, color: '#10b981' },
//                     { label: 'Антитеррор', pct: 71, color: '#f59e0b' },
//                   ].map((item) => (
//                     <div key={item.label}>
//                       <div className="mb-1 flex justify-between">
//                         <span className="text-[10px] font-medium text-slate-600">{item.label}</span>
//                         <span className="text-[10px] font-bold" style={{ color: item.color }}>
//                           {item.pct}%
//                         </span>
//                       </div>
//                       <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
//                         <div
//                           className="h-full rounded-full"
//                           style={{ width: `${item.pct}%`, backgroundColor: item.color }}
//                         />
//                       </div>
//                     </div>
//                   ))}
//                 </div>
//                 <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2">
//                   <p className="text-[10px] font-bold text-emerald-700">✓ Готов к проверке МЧС</p>
//                 </div>
//               </div>
//             </motion.div>

//             <motion.div
//               className="pointer-events-none absolute z-[6] hidden lg:block"
//               style={{
//                 right: -160,
//                 bottom: '15%',
//                 opacity: dashboardCardOpacity,
//                 x: dashboardCardX,
//               }}
//             >
//               <div className="w-[176px] rounded-xl border border-amber-200/80 bg-amber-50/95 p-3 shadow-lg backdrop-blur-sm">
//                 <div className="flex items-start gap-2">
//                   <span className="text-base">🔔</span>
//                   <div>
//                     <p className="text-[10px] font-bold text-amber-800">Срок истекает</p>
//                     <p className="mt-0.5 text-[10px] text-amber-700">
//                       ОТ у 3 сотрудников — через 14 дней
//                     </p>
//                   </div>
//                 </div>
//               </div>
//             </motion.div>

//             <div className="relative mb-5 flex min-h-[1.5rem] w-full justify-center md:mb-6">
//               <motion.p
//                 className="absolute left-1/2 top-1/2 w-full max-w-[16rem] -translate-x-1/2 -translate-y-1/2 text-center font-['Noto Sans',sans-serif] text-xs font-semibold uppercase tracking-widest text-slate-400 md:text-sm"
//                 style={{ opacity: labelServiceOpacity }}
//               >
//                 Сервисный бизнес
//               </motion.p>
//               <motion.p
//                 className="absolute left-1/2 top-1/2 w-full max-w-[16rem] -translate-x-1/2 -translate-y-1/2 text-center font-['Noto Sans',sans-serif] text-xs font-semibold uppercase tracking-widest text-sc-brand md:text-sm"
//                 style={{ opacity: labelItOpacity }}
//               >
//                 IT-платформа
//               </motion.p>
//             </div>

//             <div className="relative flex-shrink-0 py-0" style={{ width: 280, height: 280 }}>
//               <motion.div
//                 className="pointer-events-none absolute inset-0 rounded-full border border-sc-brand/20"
//                 style={{ scale: ring1Scale, opacity: ring1Opacity }}
//               />
//               <motion.div
//                 className="pointer-events-none absolute -inset-8 rounded-full border border-sc-brand/10"
//                 style={{ scale: ring2Scale, opacity: ring2Opacity }}
//               />
//               <motion.div
//                 className="pointer-events-none absolute -inset-16 rounded-full"
//                 style={{
//                   rotate: ring3Rotate,
//                   opacity: ring3Opacity,
//                   background:
//                     'conic-gradient(from 0deg, rgba(102,51,187,0.3) 0%, transparent 60%, rgba(99,102,241,0.2) 100%)',
//                 }}
//               />

//               {ORBIT_CHIP_LABELS.map((chip) => {
//                 const rad = (chip.angle * Math.PI) / 180
//                 const x = 140 + Math.cos(rad) * 150
//                 const y = 140 + Math.sin(rad) * 150
//                 return (
//                   <motion.div
//                     key={chip.text}
//                     className="absolute z-[5] -translate-x-1/2 -translate-y-1/2 rounded-full border border-sc-brand/30 bg-white/90 px-3 py-1 text-xs font-bold text-sc-brand shadow-sm backdrop-blur-sm"
//                     style={{
//                       left: x,
//                       top: y,
//                       opacity: orbitChipOpacity,
//                     }}
//                   >
//                     {chip.text}
//                   </motion.div>
//                 )
//               })}

//               <motion.div
//                 className="pointer-events-none relative flex-shrink-0 overflow-hidden rounded-3xl"
//                 style={{
//                   width: 280,
//                   height: 280,
//                   scale: logoScale,
//                   boxShadow: boxShadowMv,
//                   borderRadius: 24,
//                 }}
//               >
//                 <motion.div
//                   className="pointer-events-none absolute inset-0 z-[1] rounded-3xl"
//                   style={{ background: shineOverlay }}
//                 />

//                 <motion.img
//                   src={logoOld}
//                   alt="SkillPass — классический бизнес"
//                   className="absolute inset-0 z-0 h-full w-full rounded-3xl object-contain p-6"
//                   draggable={false}
//                   style={{ opacity: logoFadeOld }}
//                 />

//                 <motion.img
//                   src={logoNew}
//                   alt="SkillPass — IT платформа"
//                   className="absolute inset-0 z-0 h-full w-full rounded-3xl object-contain p-6"
//                   draggable={false}
//                   style={{ opacity: logoFadeNew }}
//                 />
//               </motion.div>
//             </div>

//             <div className="mt-8 flex flex-col items-center gap-3">
//               <div className="flex w-56 items-center justify-between">
//                 <motion.span
//                   className="text-[11px] font-bold uppercase tracking-widest"
//                   style={{ color: progressYear2018Color, opacity: progressYear2018Opacity }}
//                 >
//                   2018
//                 </motion.span>
//                 <motion.span
//                   className="text-[11px] font-bold uppercase tracking-widest text-sc-brand"
//                   style={{ opacity: progressYear2025Opacity }}
//                 >
//                   2025
//                 </motion.span>
//               </div>

//               <div className="relative h-2 w-56 overflow-hidden rounded-full bg-white/20 backdrop-blur-sm">
//                 <div className="absolute inset-0 rounded-full bg-slate-200/60" />
//                 <motion.div
//                   className="absolute left-0 top-0 h-full rounded-full"
//                   style={{
//                     scaleX: barScaleX,
//                     transformOrigin: '0% 50%',
//                     background: 'linear-gradient(90deg, #293745 0%, #6633bb 50%, #6366f1 100%)',
//                   }}
//                 />
//                 <motion.div
//                   className="pointer-events-none absolute top-0 h-full w-8 rounded-full bg-white/40 blur-sm"
//                   style={{ left: shimmerLeft }}
//                 />
//               </div>

//               <div className="flex w-56 justify-between">
//                 {PROGRESS_STEP_LABELS.map((step, i) => (
//                   <ProgressStepDot key={step} label={step} stepIndex={i} scrollYProgress={scrollYProgress} />
//                 ))}
//               </div>
//             </div>

//             <motion.p
//               className="mt-4 max-w-xs text-center font-['Noto Sans',sans-serif] text-xs md:text-sm"
//               style={{ opacity: captionOpacity, y: captionY, color: captionTextColor }}
//             >
//               От сервисной компании — к SaaS и ИИ без потери экспертизы.
//             </motion.p>
//           </div>

//           <motion.div
//             style={{ opacity: rightOpacity }}
//             className="relative order-3 min-w-0 w-[260px] space-y-4 text-right md:order-3 xl:w-[300px]"
//           >
//             <motion.div
//               className="pointer-events-none absolute -inset-6 -z-10 rounded-3xl bg-violet-400/15"
//               style={{ opacity: textOnDark }}
//               aria-hidden="true"
//             />

//             <div className="flex items-center gap-3 md:flex-row-reverse">
//               <motion.span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold uppercase tracking-widest text-sc-brand">
//                 2025 — сейчас
//               </motion.span>
//               <motion.span className="h-px flex-1 rounded-full" style={{ backgroundColor: dividerRightColor }} />
//             </div>

//             <motion.h2
//               style={{ color: rightHeadingColor }}
//               className="font-['Poppins',sans-serif] text-right text-2xl font-bold leading-snug md:text-2xl"
//             >
//               IT-компания
//               <br />
//               SkillPass
//             </motion.h2>

//             <motion.p
//               style={{ color: rightDescColor }}
//               className="ml-auto max-w-[280px] text-right text-sm leading-relaxed md:text-sm"
//             >
//               SaaS для охраны труда и безопасности в Казахстане. Цифровые журналы, AI, маркетплейс.
//             </motion.p>

//             <div className="ml-auto grid w-[280px] grid-cols-2 gap-2">
//               {METRICS_IT.map((s) => (
//                 <div key={s.lbl} className={`rounded-xl border p-3 ${s.color}`}>
//                   <div className="mb-1 text-base">{s.icon}</div>
//                   <p className="font-['Poppins',sans-serif] text-lg font-bold leading-none text-sc-navy">
//                     {s.val}
//                   </p>
//                   <p className="mt-0.5 text-[11px] text-sc-muted">{s.lbl}</p>
//                 </div>
//               ))}
//             </div>

//             <div className="flex flex-wrap justify-end gap-1.5">
//               {RIGHT_TAG_STRINGS.map((t) => (
//                 <motion.span
//                   key={t}
//                   className="rounded-full border px-2.5 py-0.5 text-[10px] font-semibold"
//                   style={{
//                     borderColor: rightTagBorder,
//                     backgroundColor: rightTagBackground,
//                     color: rightTagColor,
//                   }}
//                 >
//                   {t}
//                 </motion.span>
//               ))}
//             </div>

//             <motion.a
//               href="#"
//               className="ml-auto mt-2 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
//               style={{
//                 opacity: rightOpacity,
//                 backgroundColor: '#6633bb',
//                 boxShadow: '0 4px 20px rgba(102,51,187,0.35)',
//               }}
//             >
//               Запросить демо →
//             </motion.a>
//           </motion.div>
//         </div>

//         <div
//           className="pointer-events-none absolute inset-x-0 bottom-0 z-[10] h-32"
//           style={{
//             background: 'linear-gradient(to bottom, transparent, #0f0a1e)',
//           }}
//         />
//       </motion.div>
//     </section>
//   )
// }

// export function ScrollPctLabel({ progress }: { progress: MotionValue<number> }) {
//   const [label, setLabel] = useState(() => {
//     const v = progress.get()
//     return `${Math.round((Number.isFinite(v) ? v : 0) * 100)}%`
//   })

//   useMotionValueEvent(progress, 'change', (v) => {
//     const pct = Math.round((Number.isFinite(v) ? v : 0) * 100)
//     setLabel(`${pct}%`)
//   })

//   return <>{label}</>
// }

// function TransformationReduced() {
//   return (
//     <section className="border-y border-slate-200/80 bg-white py-16 md:py-24">
//       <div className="mx-auto flex max-w-6xl flex-col items-center gap-10 px-5 text-center md:px-8">
//         <div
//           className="flex size-[104px] items-center justify-center rounded-2xl px-4 shadow-lg"
//           style={{
//             backgroundColor: '#6633bb',
//             boxShadow: '0 0 32px rgba(59, 130, 246, 0.35)',
//           }}
//         >
//           <img src={logoNew} alt="SkillPass" className="h-14 w-auto max-w-[5.5rem] object-contain" />
//         </div>
//         <div className="max-w-xl space-y-4">
//           <p className="text-sm font-semibold uppercase tracking-widest text-sc-brand">Наш путь</p>
//           <h2 className="font-['Poppins',sans-serif] text-2xl font-bold text-sc-navy md:text-4xl">
//             SkillPass сегодня — IT-компания с душой
//           </h2>
//           <p className="text-sc-muted">
//             7 лет знаем боль клиентов. Теперь решаем её технологиями.
//           </p>
//           <a
//             href="#"
//             className="inline-flex min-h-12 items-center justify-center rounded-lg bg-sc-brand px-8 text-base font-semibold text-white shadow-md shadow-sc-brand/25 transition hover:bg-sc-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sc-brand"
//           >
//             Запросить демо
//           </a>
//         </div>
//       </div>
//     </section>
//   )
// }

// /** Секция «Наш путь»: залипающий скролл + crossfade логотипов (PNG). */
// export default function TransformationSection() {
//   const reduceMotion = useReducedMotion()

//   if (reduceMotion) {
//     return <TransformationReduced />
//   }

//   return (
//     <>
//       <section className="relative z-10 isolate bg-white px-5 pb-12 pt-16 md:px-8 md:pb-16 md:pt-20 lg:px-10 lg:pb-20">
//         <div className="mx-auto max-w-6xl">
//           <div className="mb-4 flex items-center gap-3">
//             <div className="h-px w-8 rounded bg-sc-brand" />
//             <p className="text-xs font-bold uppercase tracking-[0.2em] text-sc-brand">Наш путь</p>
//           </div>
//           <h2 className="font-['Poppins',sans-serif] text-3xl font-bold leading-tight text-sc-navy md:text-5xl">
//             Из сервиса —
//             <br />
//             <span className="text-sc-brand">в технологию</span>
//           </h2>
//           <p className="mt-4 max-w-xl leading-relaxed text-sc-muted md:text-lg">
//             С 2018 года мы знаем охрану труда изнутри. В 2025 году превратили эту экспертизу в
//             цифровую платформу для всего Казахстана.
//           </p>
//           {/* Отдельная «карточка» + min-w-0, чтобы длинная строка не ломала flex и не наезжала на следующий блок */}
//           <div
//             role="note"
//             className="mt-8 flex max-w-xl flex-col gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-3.5"
//           >
//             <div
//               className="flex h-7 w-4 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white"
//               aria-hidden="true"
//             >
//               <motion.div
//                 className="h-1.5 w-1 rounded-full bg-slate-400"
//                 animate={{ y: [0, 6, 0] }}
//                 transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
//               />
//             </div>
//             <p className="min-w-0 flex-1 text-balance text-sm leading-snug text-slate-500">
//               Прокрутите вниз, чтобы увидеть трансформацию
//             </p>
//           </div>
//         </div>
//       </section>

//       <TransformationActive />

//       <div
//         className="relative z-[1] -mt-1"
//         style={{
//           background: 'linear-gradient(to bottom, #0f0a1e 0%, #1a0f35 40%, #f8f5ff 100%)',
//         }}
//       >
//         <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20 lg:px-10">
//           <div className="flex flex-col items-center gap-6 text-center">
//             <div
//               className="flex h-20 w-20 items-center justify-center rounded-3xl"
//               style={{
//                 background: '#6633bb',
//                 boxShadow:
//                   '0 0 0 1px rgba(255,255,255,0.1), 0 0 32px rgba(102,51,187,0.6), 0 0 64px rgba(102,51,187,0.3)',
//               }}
//             >
//               <svg viewBox="0 0 100 120" className="h-14 w-14" aria-hidden>
//                 <path
//                   d="M30 20 L70 20 L90 40 L90 80 L70 100 L30 100 L10 80 L10 40 Z"
//                   fill="#6633bb"
//                   stroke="rgba(255,255,255,0.15)"
//                   strokeWidth={1.5}
//                 />
//                 {[
//                   { x: 40, y: 12, w: 6, h: 10 },
//                   { x: 54, y: 12, w: 6, h: 10 },
//                   { x: 40, y: 98, w: 6, h: 10 },
//                   { x: 54, y: 98, w: 6, h: 10 },
//                   { x: 2, y: 50, w: 10, h: 6 },
//                   { x: 2, y: 64, w: 10, h: 6 },
//                   { x: 88, y: 50, w: 10, h: 6 },
//                   { x: 88, y: 64, w: 10, h: 6 },
//                 ].map((pin, i) => (
//                   <rect key={i} x={pin.x} y={pin.y} width={pin.w} height={pin.h} rx={2} fill="rgba(255,255,255,0.9)" />
//                 ))}
//                 <text
//                   x={50}
//                   y={72}
//                   textAnchor="middle"
//                   fontSize={28}
//                   fontWeight={900}
//                   fill="white"
//                   fontFamily="Poppins, sans-serif"
//                 >
//                   S
//                 </text>
//               </svg>
//             </div>

//             <div className="space-y-3">
//               <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-4 py-1.5">
//                 <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
//                 <span className="text-xs font-bold uppercase tracking-widest text-violet-300">
//                   SkillPass сегодня
//                 </span>
//               </div>
//               <h3 className="font-['Poppins',sans-serif] text-2xl font-bold leading-tight text-white md:text-3xl">
//                 IT-компания с душой
//               </h3>
//               <p className="mx-auto max-w-md text-base leading-relaxed text-slate-400">
//                 7 лет экспертизы в охране труда Казахстана — теперь в цифровой платформе. Резидент
//                 Astana Hub. 200+ компаний в системе.
//               </p>
//             </div>

//             <div className="flex flex-wrap justify-center gap-4">
//               {[
//                 { val: '200+', lbl: 'Компаний' },
//                 { val: '0 ₸', lbl: 'Штрафов у клиентов' },
//                 { val: '13M ₸', lbl: 'MRR' },
//                 { val: '1 день', lbl: 'Запуск' },
//               ].map((s) => (
//                 <div
//                   key={s.lbl}
//                   className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-center backdrop-blur-sm"
//                 >
//                   <p className="font-['Poppins',sans-serif] text-xl font-bold text-white">{s.val}</p>
//                   <p className="mt-0.5 text-xs text-slate-400">{s.lbl}</p>
//                 </div>
//               ))}
//             </div>

//             <a
//               href="#"
//               className="inline-flex items-center gap-2 rounded-xl bg-sc-brand px-8 py-3.5 text-base font-bold text-white shadow-lg transition hover:bg-sc-brand-hover"
//               style={{ boxShadow: '0 4px 24px rgba(102,51,187,0.45)' }}
//             >
//               Запросить демо →
//             </a>
//           </div>
//         </div>
//       </div>
//     </>
//   )
// }
