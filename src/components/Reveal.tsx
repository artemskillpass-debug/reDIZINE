import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

type RevealProps = {
  children: ReactNode
  className?: string
  /** Лёгкий сдвиг снизу в пикселях */
  y?: number
  /** Длительность в ms */
  duration?: number
  /** Задержка перед стартом (ms) */
  delay?: number
}

function readReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** Элемент уже в зоне видимости — без ожидания скролла */
function isInViewport(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  const vh = window.innerHeight || document.documentElement.clientHeight
  return r.top < vh * 0.94 && r.bottom > 0
}

/**
 * Плавное появление блока при скролле (opacity + лёгкий translateY).
 * Учитывает prefers-reduced-motion.
 */
export default function Reveal({
  children,
  className = '',
  y = 14,
  duration = 560,
  delay = 0,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [reduceMotion, setReduceMotion] = useState(() =>
    typeof window !== 'undefined' ? readReducedMotion() : false
  )
  const [visible, setVisible] = useState(() =>
    typeof window !== 'undefined' ? readReducedMotion() : false
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduceMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useLayoutEffect(() => {
    if (reduceMotion) return

    const el = ref.current
    if (!el) return

    if (isInViewport(el)) {
      setVisible(true)
      return
    }

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          obs.disconnect()
        }
      },
      { root: null, rootMargin: '0px 0px -6% 0px', threshold: 0.02 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [reduceMotion])

  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
  const transition = `opacity ${duration}ms ${ease} ${delay}ms, transform ${duration}ms ${ease} ${delay}ms`

  const style: CSSProperties = reduceMotion
    ? { opacity: 1, transform: 'none' }
    : {
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0)' : `translate3d(0, ${y}px, 0)`,
        // transition должен быть задан и в «скрытом» состоянии — иначе первый вход не анимируется
        transition,
      }

  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  )
}
