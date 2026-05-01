/**
 * Карусель логотипов партнёров (Logo Loop по мотивам React Bits — marquee, speed / direction).
 * Исходник анимации: MWP `src/components/landing/LogoLoop.tsx` (совместимо с демо reactbits.dev/logo-loop).
 */
import { useEffect, useMemo, useRef, useState, type FC, type ReactNode } from 'react'

import { PARTNERS_MARQUEE_TITLE } from '../../data/landingContent'

const PITCH_PARTNERS = '/pitch/partners'

type LogoItem =
  | { src: string; alt?: string; href?: string; title?: string }
  | { node: ReactNode; alt?: string; href?: string; title?: string }

const PARTNER_LOGOS: LogoItem[] = [
  { src: `${PITCH_PARTNERS}/astana-motors.webp`, alt: 'ASTANA MOTORS' },
  { src: `${PITCH_PARTNERS}/magnum.webp`, alt: 'Magnum' },
  { src: `${PITCH_PARTNERS}/helios.webp`, alt: 'Helios' },
  { src: `${PITCH_PARTNERS}/esentaimall.webp`, alt: 'Esentai Mall' },
  { src: `${PITCH_PARTNERS}/globus.webp`, alt: 'Globus' },
  { src: `${PITCH_PARTNERS}/wb.webp`, alt: 'Wildberries' },
  { src: `${PITCH_PARTNERS}/alibaba.webp`, alt: 'Alibaba.com' },
  { src: `${PITCH_PARTNERS}/kinopark.webp`, alt: 'KINOPARK' },
  { src: `${PITCH_PARTNERS}/ufc-gym.webp`, alt: 'UFC GYM' },
  { src: `${PITCH_PARTNERS}/atakent.webp`, alt: 'Atakent' },
  { src: `${PITCH_PARTNERS}/technodom.webp`, alt: 'TECHNODOM' },
  { src: `${PITCH_PARTNERS}/almaty-towers.webp`, alt: 'ALMATY TOWERS' },
  { src: `${PITCH_PARTNERS}/adidas.webp`, alt: 'adidas' },
  { src: `${PITCH_PARTNERS}/moskva.webp`, alt: 'MOSKVA' },
  { src: `${PITCH_PARTNERS}/gazprom.webp`, alt: 'ГАЗПРОМ' },
  { src: `${PITCH_PARTNERS}/dostar-med.webp`, alt: 'Dostar Med' },
  { src: `${PITCH_PARTNERS}/rahat-palace.webp`, alt: 'RAHAT PALACE' },
  { src: `${PITCH_PARTNERS}/promenade.webp`, alt: 'PROMENADE' },
  { src: `${PITCH_PARTNERS}/bi-group.webp`, alt: 'BI GROUP' },
  { src: `${PITCH_PARTNERS}/footlab.webp`, alt: 'FOOTLAB' },
  { src: `${PITCH_PARTNERS}/technofit.webp`, alt: 'TECHNOFIT' },
]

const SMOOTH_TAU = 0.25

interface LogoLoopProps {
  logos: LogoItem[]
  speed?: number
  direction?: 'left' | 'right'
  logoHeight?: number
  gap?: number
  pauseOnHover?: boolean
  hoverSpeed?: number
  fadeOut?: boolean
  className?: string
  /** Классы для градиентов по краям (светлая тема лендинга) */
  fadeFromClass?: string
}

const LogoLoop: FC<LogoLoopProps> = ({
  logos,
  speed = 80,
  direction = 'left',
  logoHeight = 92,
  gap = 130,
  pauseOnHover = true,
  hoverSpeed,
  fadeOut = true,
  className = '',
  fadeFromClass = 'from-white via-white/80',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const seqRef = useRef<HTMLUListElement | null>(null)

  const [seqWidth, setSeqWidth] = useState(0)
  const [copyCount, setCopyCount] = useState(3)
  const [isHovered, setIsHovered] = useState(false)

  const offsetRef = useRef(0)
  const velocityRef = useRef(0)
  const lastTsRef = useRef<number | null>(null)

  useEffect(() => {
    const updateDimensions = () => {
      const containerWidth = containerRef.current?.clientWidth ?? 0
      const seqRect = seqRef.current?.getBoundingClientRect()
      const sequenceWidth = seqRect?.width ?? 0

      if (!containerWidth || !sequenceWidth) return

      setSeqWidth(Math.ceil(sequenceWidth))

      const copiesNeeded = Math.ceil(containerWidth / sequenceWidth) + 2
      setCopyCount(Math.max(2, copiesNeeded))
    }

    updateDimensions()
    window.addEventListener('resize', updateDimensions)

    const images = seqRef.current?.querySelectorAll('img') ?? []
    images.forEach((img) => {
      const htmlImg = img as HTMLImageElement

      if (!htmlImg.complete) {
        htmlImg.addEventListener('load', updateDimensions, { once: true })
        htmlImg.addEventListener('error', updateDimensions, { once: true })
      }
    })

    return () => {
      window.removeEventListener('resize', updateDimensions)

      images.forEach((img) => {
        img.removeEventListener('load', updateDimensions)
        img.removeEventListener('error', updateDimensions)
      })
    }
  }, [logos, gap, logoHeight])

  const effectiveHoverSpeed = useMemo(() => {
    if (hoverSpeed !== undefined) return hoverSpeed
    if (pauseOnHover) return 0
    return undefined
  }, [hoverSpeed, pauseOnHover])

  useEffect(() => {
    const track = trackRef.current
    if (!track || !seqWidth) return

    const baseSpeed = Math.abs(speed)
    const directionMultiplier = direction === 'left' ? 1 : -1
    const baseTargetVelocity = directionMultiplier * baseSpeed

    let rafId: number | null = null

    const animate = (ts: number) => {
      if (lastTsRef.current == null) {
        lastTsRef.current = ts
      }

      const dt = (ts - lastTsRef.current) / 1000
      lastTsRef.current = ts

      const target =
        isHovered && effectiveHoverSpeed !== undefined
          ? directionMultiplier * effectiveHoverSpeed
          : baseTargetVelocity

      const easingFactor = 1 - Math.exp(-dt / SMOOTH_TAU)
      velocityRef.current += (target - velocityRef.current) * easingFactor

      let nextOffset = offsetRef.current + velocityRef.current * dt
      nextOffset = ((nextOffset % seqWidth) + seqWidth) % seqWidth
      offsetRef.current = nextOffset

      track.style.transform = `translate3d(${-nextOffset}px, 0, 0)`

      rafId = requestAnimationFrame(animate)
    }

    rafId = requestAnimationFrame(animate)

    return () => {
      if (rafId != null) cancelAnimationFrame(rafId)
      lastTsRef.current = null
    }
  }, [seqWidth, speed, direction, isHovered, effectiveHoverSpeed])

  const handleMouseEnter = () => {
    if (effectiveHoverSpeed !== undefined) setIsHovered(true)
  }

  const handleMouseLeave = () => {
    if (effectiveHoverSpeed !== undefined) setIsHovered(false)
  }

  const logoLists = useMemo(
    () =>
      Array.from({ length: copyCount }, (_, copyIndex) => (
        <ul
          key={copyIndex}
          ref={copyIndex === 0 ? seqRef : undefined}
          className="flex items-center"
          aria-hidden={copyIndex > 0}
        >
          {logos.map((logo, index) => {
            let content: ReactNode

            if ('node' in logo) {
              content = (
                <span
                  className="inline-flex items-center justify-center text-sc-navy transition-transform duration-300 ease-out group-hover:scale-110"
                  style={{ height: logoHeight }}
                >
                  {logo.node}
                </span>
              )
            } else {
              content = (
                <img
                  src={logo.src}
                  alt={logo.alt ?? ''}
                  style={{ height: logoHeight }}
                  className="pointer-events-none w-auto max-w-[18rem] scale-[1.65] object-contain opacity-100 transition-transform duration-300 ease-out select-none group-hover:scale-[1.8] sm:max-w-[20rem] md:max-w-[22rem]"
                  loading="lazy"
                  decoding="async"
                />
              )
            }

            const wrapped = logo.href ? (
              <a
                href={logo.href}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center opacity-100 transition-opacity hover:opacity-100"
              >
                {content}
              </a>
            ) : (
              <span className="group inline-flex items-center">{content}</span>
            )

            return (
              <li
                key={`${copyIndex}-${index}`}
                className="group flex items-center justify-center"
                style={{ marginRight: gap }}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              >
                {wrapped}
              </li>
            )
          })}
        </ul>
      )),
    [copyCount, logos, gap, logoHeight, effectiveHoverSpeed],
  )

  return (
    <div ref={containerRef} className={`relative w-full overflow-hidden ${className}`}>
      {fadeOut && (
        <>
          <div
            className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-linear-to-r ${fadeFromClass} to-transparent sm:w-28 md:w-36`}
          />
          <div
            className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-linear-to-l ${fadeFromClass} to-transparent sm:w-28 md:w-36`}
          />
        </>
      )}

      <div ref={trackRef} className="flex will-change-transform py-12 md:py-16">
        {logoLists}
      </div>
    </div>
  )
}

export default function PartnersLogoMarquee() {
  return (
    <section
      className="border-b border-[rgba(230,168,32,0.25)] bg-sc-soft py-10 md:py-14"
      aria-labelledby="partners-marquee-heading"
    >
      <div className="mx-auto max-w-[96rem] px-5 md:px-8 lg:px-10">
        <p
          id="partners-marquee-heading"
          className="text-center font-['Poppins',sans-serif] text-lg font-bold uppercase tracking-[0.16em] text-sc-muted md:text-xl"
        >
          {PARTNERS_MARQUEE_TITLE}
        </p>

        <LogoLoop
          logos={PARTNER_LOGOS}
          speed={110}
          direction="right"
          logoHeight={92}
          gap={130}
          pauseOnHover
          fadeOut
          fadeFromClass="from-sc-soft via-sc-soft/80"
          className="mt-8 md:mt-10"
        />
      </div>
    </section>
  )
}