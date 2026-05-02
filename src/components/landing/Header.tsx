import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import skillpassLogo from '../../assets/logo.png'
import {
  HEADER_PRODUCT_MENU,
  HEADER_SOLUTIONS_MENU,
  HEADER_SUPPORT_MENU,
  NAV_CUSTOMERS,
  NAV_LANG_LABEL,
  NAV_LOGIN,
  NAV_MOBILE_ITEMS,
  NAV_PRICING,
  NAV_PRODUCT,
  NAV_SIGNUP_FREE,
  NAV_SOLUTIONS,
  NAV_SUPPORT,
} from '../../data/landingContent'

type ColumnGroup = {
  heading: string
  links: string[]
}

function ChevronDown() {
  return (
    <svg
      className="ml-1.5 h-3.5 w-3.5 shrink-0 text-current"
      fill="none"
      viewBox="0 0 12 8"
      aria-hidden="true"
    >
      <path
        d="M1 1.5L6 6.5L11 1.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`ml-1.5 h-3.5 w-3.5 shrink-0 text-current transition-transform duration-200 ${
        open ? 'rotate-180' : ''
      }`}
      fill="none"
      viewBox="0 0 12 8"
      aria-hidden="true"
    >
      <path
        d="M1 1.5L6 6.5L11 1.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function LoginIcon() {
  return (
    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M10 7V5.8C10 4.8 10.8 4 11.8 4H18.2C19.2 4 20 4.8 20 5.8V18.2C20 19.2 19.2 20 18.2 20H11.8C10.8 20 10 19.2 10 18.2V17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M4 12H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M12 8.5L15.5 12L12 15.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const HEADER_MENUS = [
  { id: 'product', label: NAV_PRODUCT, cols: HEADER_PRODUCT_MENU as ColumnGroup[] },
  { id: 'solutions', label: NAV_SOLUTIONS, cols: HEADER_SOLUTIONS_MENU as ColumnGroup[] },
  { id: 'support', label: NAV_SUPPORT, cols: HEADER_SUPPORT_MENU as ColumnGroup[] },
] as const

/** Как у ряда шапки: px-5 sm:px-6 lg:px-8 xl:px-10 */
function headerPaddingX(): number {
  const w = window.innerWidth
  if (w >= 1280) return 40
  if (w >= 1024) return 32
  if (w >= 640) return 24
  return 20
}

function clampPanelCenterX(anchorRect: DOMRect, panelHalfWidth: number): number {
  const gutter = headerPaddingX()
  const vw = window.innerWidth
  const anchorCx = anchorRect.left + anchorRect.width / 2
  const minCx = gutter + panelHalfWidth
  const maxCx = vw - gutter - panelHalfWidth
  if (maxCx < minCx) return vw / 2
  return Math.max(minCx, Math.min(anchorCx, maxCx))
}

function MegaPanelFixed({
  top,
  left,
  panelRef,
  children,
}: {
  top: number
  left: number
  panelRef: React.RefObject<HTMLDivElement | null>
  children: ReactNode
}) {
  const gutter = headerPaddingX()

  return (
    <div
      ref={panelRef}
      className="fixed z-[70] -translate-x-1/2 rounded-[24px] border border-[rgba(31,26,18,0.12)] bg-[#FFF4D6] shadow-[0_24px_60px_rgba(0,0,0,0.35)]"
      style={{
        top,
        left,
        width: `min(820px, calc(100vw - ${gutter * 2}px))`,
      }}
      role="dialog"
    >
      {children}
    </div>
  )
}

export default function Header() {
  const [open, setOpen] = useState<string | null>(null)
  const [panelPos, setPanelPos] = useState<{ top: number; left: number } | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const itemWrapRefs = useRef<Partial<Record<string, HTMLDivElement>>>({})
  const megaPanelRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open) {
      setPanelPos(null)
      return
    }

    const menuId = open

    function place() {
      const node = itemWrapRefs.current[menuId]
      if (!node) return

      const r = node.getBoundingClientRect()
      const gutter = headerPaddingX()
      const vw = window.innerWidth
      const panelW = Math.min(820, vw - 2 * gutter)
      const estimateHalf = panelW / 2
      const panel = megaPanelRef.current
      const halfW = panel ? panel.getBoundingClientRect().width / 2 : estimateHalf
      const left = clampPanelCenterX(r, halfW)

      setPanelPos({ top: r.bottom + 12, left })
    }

    place()
    let raf1 = 0
    let raf2 = 0
    raf1 = requestAnimationFrame(() => {
      place()
      raf2 = requestAnimationFrame(place)
    })

    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)

    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open])

  /** Закрытие по клику снаружи: слушатель вешаем после текущего клика (иначе открытие иногда перехватывается). Учитываем и панель — ref у fixed-узла надёжнее, чем только nav. */
  useEffect(() => {
    if (!open) return

    function onDoc(e: MouseEvent) {
      const target = e.target as Node
      const insideNav = wrapRef.current?.contains(target)
      const insidePanel = megaPanelRef.current?.contains(target)
      if (insideNav || insidePanel) return
      setOpen(null)
    }

    const t = window.setTimeout(() => {
      document.addEventListener('click', onDoc, true)
    }, 0)

    return () => {
      clearTimeout(t)
      document.removeEventListener('click', onDoc, true)
    }
  }, [open])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''

    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  const activeMenuItem = open ? HEADER_MENUS.find((m) => m.id === open) : undefined

  return (
    <header
      className="sticky top-0 z-50 overflow-visible border-b border-[rgba(247,183,44,0.18)] shadow-[0_12px_40px_rgba(0,0,0,0.25)]"
      style={{
        background: 'linear-gradient(180deg, var(--header-bg) 0%, var(--header-bg-deep) 100%)',
      }}
    >
      <div className="flex h-[96px] w-full items-center justify-between gap-6 overflow-visible px-5 sm:px-6 lg:px-8 xl:px-10">
        <a href="/" className="flex shrink-0 items-center" aria-label="SkillPass home">
          <img
            src={skillpassLogo}
            alt="SkillPass"
            width={240}
            height={72}
            className="h-[52px] w-auto object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)] sm:h-[56px]"
            decoding="async"
          />
        </a>

        <nav
          ref={wrapRef}
          className="relative hidden flex-1 items-center justify-center gap-8 overflow-visible xl:flex"
          aria-label="Main navigation"
        >
          {HEADER_MENUS.map((item) => (
            <div
              key={item.id}
              ref={(node) => {
                if (node) itemWrapRefs.current[item.id] = node
                else delete itemWrapRefs.current[item.id]
              }}
              className="relative"
            >
              <button
                type="button"
                className={`flex items-center rounded-lg px-1 py-2 text-[18px] font-bold tracking-[-0.02em] transition-colors ${
                  open === item.id
                    ? 'text-[#F7B72C]'
                    : 'text-white/[0.88] hover:text-[#FFD36A]'
                }`}
                aria-expanded={open === item.id}
                onClick={(e) => {
                  e.stopPropagation()
                  setOpen((v) => (v === item.id ? null : item.id))
                }}
              >
                {item.label}
                <Chevron open={open === item.id} />
              </button>
            </div>
          ))}

          {activeMenuItem &&
            panelPos &&
            createPortal(
              <MegaPanelFixed panelRef={megaPanelRef} top={panelPos.top} left={panelPos.left}>
                <div
                  className="grid w-full gap-6 p-8"
                  style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
                >
                  {activeMenuItem.cols.map((col) => (
                    <div key={col.heading} className="min-w-0">
                      <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-[#1F1A12]/55">
                        {col.heading}
                      </p>

                      <ul className="space-y-1">
                        {col.links.map((link) => (
                          <li key={link}>
                            <a
                              href="#"
                              className="block rounded-lg px-3 py-2 text-[14px] font-semibold leading-snug text-[#1F1A12] break-words hyphens-auto transition hover:bg-[rgba(31,26,18,0.06)] hover:text-[#F7B72C]"
                            >
                              {link}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </MegaPanelFixed>,
              document.body
            )}
          {/* <a
            href="/pricing"
            className="rounded-lg px-1 py-2 text-[18px] font-bold tracking-[-0.02em] text-white/90 transition hover:text-[#FFC400]"
          >
            {NAV_PRICING}
          </a> */}
        </nav>

        <div className="hidden shrink-0 items-center gap-4 xl:flex">
          <button
            type="button"
            className="flex items-center gap-2 rounded-xl px-2 py-2 text-[18px] font-medium tracking-[-0.02em] text-white/[0.88] transition-colors hover:text-[#FFD36A]"
          >
            <span className="text-[18px] leading-none">🇷🇺</span>
            <span>{NAV_LANG_LABEL}</span>
            <ChevronDown />
          </button>

          <a
            href="/login"
            className="inline-flex h-[48px] items-center justify-center gap-2.5 rounded-xl border border-[rgba(255,255,255,0.16)] bg-[rgba(255,255,255,0.08)] px-6 text-[18px] font-semibold tracking-[-0.02em] text-white transition hover:bg-[rgba(255,255,255,0.14)]"
          >
            <LoginIcon />
            {NAV_LOGIN}
          </a>

          <a
            href="/demo"
            className="inline-flex h-[48px] items-center justify-center rounded-xl bg-[#F7B72C] px-8 text-[18px] font-bold tracking-[-0.02em] text-[#1F1A12] shadow-[0_10px_30px_rgba(247,183,44,0.28)] transition hover:bg-[#FFD36A]"
          >
            {NAV_SIGNUP_FREE}
          </a>
        </div>

        <button
          type="button"
          className="inline-flex rounded-xl p-3 text-white transition hover:bg-white/10 xl:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-drawer"
          onClick={() => setMobileOpen((v) => !v)}
        >
          <span className="sr-only">Открыть меню</span>

          {mobileOpen ? (
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          ) : (
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 7h16M4 12h16M4 17h16"
              />
            </svg>
          )}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="mobile-drawer"
          className="fixed inset-x-0 top-[96px] z-40 h-[calc(100vh-96px)] overflow-y-auto border-t border-[rgba(247,183,44,0.18)] bg-[#1F1A12] px-6 pb-10 pt-6 xl:hidden"
        >
          <div className="space-y-1 border-b border-[rgba(255,255,255,0.1)] pb-5">
            {NAV_MOBILE_ITEMS.map((item) => (
              <a
                key={item}
                href={item === NAV_PRICING ? '/pricing' : item === NAV_CUSTOMERS ? '/customers' : '#'}
                className="flex items-center justify-between rounded-xl px-3 py-4 text-xl font-bold text-white/[0.88] transition hover:bg-white/[0.06] hover:text-[#FFD36A] active:text-[#F7B72C]"
              >
                {item}
                {[NAV_PRODUCT, NAV_SOLUTIONS, NAV_SUPPORT].includes(item) && <ChevronDown />}
              </a>
            ))}
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-xl px-3 py-3 text-lg font-medium text-white/[0.88]">
            <span className="text-xl">🇷🇺</span>
            <span>{NAV_LANG_LABEL}</span>
            <ChevronDown />
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <a
              href="/login"
              className="inline-flex h-14 items-center justify-center gap-3 rounded-xl border border-[rgba(255,255,255,0.16)] bg-[rgba(255,255,255,0.08)] text-lg font-semibold text-white transition hover:bg-[rgba(255,255,255,0.14)]"
            >
              <LoginIcon />
              {NAV_LOGIN}
            </a>

            <a
              href="/demo"
              className="inline-flex h-14 items-center justify-center rounded-xl bg-[#F7B72C] text-lg font-bold text-[#1F1A12] shadow-[0_10px_30px_rgba(247,183,44,0.28)] transition hover:bg-[#FFD36A]"
            >
              {NAV_SIGNUP_FREE}
            </a>
          </div>
        </div>
      )}
    </header>
  )
}