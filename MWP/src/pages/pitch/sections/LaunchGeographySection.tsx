import { useRef, useState, useCallback } from 'react'
import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const mapImg = '/pitch/map-cropped.png'

/** Включи true, чтобы подсветить маркеры красной обводкой для точной подгонки координат */
const MARKER_DEBUG = false

/**
 * Режим калибровки: клик по карте добавляет/двигает маркер, панель с Copy all.
 * После подгонки 4 точек — Copy all, вставить в MAP_PINS, выключить калибровку.
 */
const PIN_CALIBRATION = false

/** Координаты маркеров в процентах от размеров карты (left, top). Остриё булавки совпадает с точкой. */
const MAP_PINS: { left: string; top: string }[] = [
  { left: '52.5%', top: '44.5%' },
  { left: '40.2%', top: '68.8%' },
  { left: '50.3%', top: '64.6%' },
  { left: '58.1%', top: '64.1%' },
]

function formatPercent(value: number): string {
  return `${Math.max(0, Math.min(100, value)).toFixed(1)}%`
}

function MapPin({
  left,
  top,
  showLabel,
}: {
  left: string
  top: string
  showLabel?: boolean
}) {
  return (
    <div
      className={cn(
        'absolute z-10 flex items-end justify-center pointer-events-none',
        !PIN_CALIBRATION && 'hidden lg:flex',
        MARKER_DEBUG && 'outline outline-1 outline-red-500'
      )}
      style={{
        left,
        top,
        transform: 'translate(-50%, -100%)',
      }}
      aria-hidden
    >
      <div className="relative">
        {showLabel && (
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] bg-black/70 text-white px-2 py-0.5 rounded whitespace-nowrap">
            {left} / {top}
          </div>
        )}
        <div className="w-5 h-5 rounded-full bg-red-500 shadow-[0_0_0_3px_rgba(255,255,255,0.8),0_4px_12px_rgba(220,38,38,0.6)]" />
        <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[8px] border-t-red-500 drop-shadow-sm" />
      </div>
    </div>
  )
}

export function LaunchGeographySection() {
  const { ref, isIntersecting } = useIntersectionObserver()
  const mapRef = useRef<HTMLDivElement>(null)
  const [calPins, setCalPins] = useState<{ left: string; top: string }[]>([])
  const [addMode, setAddMode] = useState(true)

  const handleMapClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!PIN_CALIBRATION || !mapRef.current) return
      const rect = mapRef.current.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * 100
      const y = ((e.clientY - rect.top) / rect.height) * 100
      const left = formatPercent(x)
      const top = formatPercent(y)
      setCalPins((prev) => {
        if (addMode || prev.length === 0) {
          return [...prev, { left, top }]
        }
        const next = [...prev]
        next[next.length - 1] = { left, top }
        return next
      })
    },
    [addMode]
  )

  const undo = useCallback(() => {
    setCalPins((prev) => prev.slice(0, -1))
  }, [])

  const reset = useCallback(() => {
    setCalPins([])
  }, [])

  const copyLast = useCallback(() => {
    if (calPins.length === 0) return
    const last = calPins[calPins.length - 1]
    const text = `{ left: '${last.left}', top: '${last.top}' },`
    void navigator.clipboard.writeText(text)
  }, [calPins])

  const copyAll = useCallback(() => {
    const lines = calPins.map((p) => `  { left: '${p.left}', top: '${p.top}' },`).join('\n')
    const text = `const MAP_PINS = [\n${lines}\n]`
    void navigator.clipboard.writeText(text)
    console.log('MAP_PINS', calPins)
  }, [calPins])

  const isCal = PIN_CALIBRATION
  const pinsToShow = isCal ? calPins : MAP_PINS

  return (
    <section id="geography" ref={ref} className="section-container min-h-screen bg-white dark:bg-gray-50 flex items-center py-12 lg:py-16">
      <div className="section-content w-full flex flex-col justify-center">
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-12 bg-primary" />
        <div className="lg:pl-16 flex flex-col items-center">
          <div className={cn('w-full max-w-6xl mb-10 lg:mb-14 opacity-0', isIntersecting && 'animate-fade-in-up')}>
            <p className="text-primary font-semibold text-lg lg:text-xl uppercase tracking-[0.25em] mb-4">ГЕОГРАФИЯ</p>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl 2xl:text-8xl font-extrabold text-slate-900 leading-[1.05] max-w-4xl">
              География запуска
              <br />
              проекта
            </h2>
          </div>
          <div className="w-full flex flex-col lg:block">
            <div className={cn('relative w-full max-w-[1200px] mx-auto rounded-2xl overflow-hidden opacity-0', isIntersecting && 'animate-fade-in-up delay-200')}>
              <div
                ref={mapRef}
                className={cn('map-wrapper relative w-full', isCal && 'cursor-crosshair')}
                onClick={handleMapClick}
                role={isCal ? 'button' : undefined}
                tabIndex={isCal ? 0 : undefined}
                onKeyDown={isCal ? (e) => e.key === 'Enter' && (e.target as HTMLElement).click() : undefined}
                aria-label={isCal ? 'Клик: добавить или подвинуть последний маркер' : undefined}
              >
                <img
                  src={mapImg}
                  alt="География запуска проекта"
                  className="map-image block w-full h-auto pointer-events-none select-none"
                  draggable={false}
                />
                {pinsToShow.map((pin, i) => (
                  <MapPin key={i} left={pin.left} top={pin.top} showLabel={false} />
                ))}
              </div>

              {/* Панель калибровки */}
              {isCal && (
                <div className="absolute top-2 right-2 z-20 flex flex-col gap-2 bg-slate-900/95 text-white rounded-lg px-3 py-2 text-sm shadow-lg min-w-[140px]">
                  <span className="font-medium">Pins: {calPins.length}</span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setAddMode(true) }}
                      className={cn('px-2 py-1 rounded text-xs font-medium whitespace-nowrap', addMode ? 'bg-primary text-white' : 'bg-white/20 hover:bg-white/30')}
                    >
                      Add pin
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setAddMode(false) }}
                      className={cn('px-2 py-1 rounded text-xs font-medium whitespace-nowrap', !addMode && calPins.length > 0 ? 'bg-primary text-white' : 'bg-white/20 hover:bg-white/30')}
                    >
                      Move last
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button type="button" onClick={(e) => { e.stopPropagation(); undo() }} className="px-2 py-1 rounded bg-white/20 hover:bg-white/30 text-xs font-medium">
                      Undo
                    </button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); reset() }} className="px-2 py-1 rounded bg-white/20 hover:bg-white/30 text-xs font-medium">
                      Reset
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1 border-t border-white/20 pt-2 mt-1">
                    {calPins.length > 0 && (
                      <button type="button" onClick={(e) => { e.stopPropagation(); copyLast() }} className="px-2 py-1 rounded bg-white/20 hover:bg-white/30 text-xs font-medium">
                        Copy
                      </button>
                    )}
                    <button type="button" onClick={(e) => { e.stopPropagation(); copyAll() }} className="px-2 py-1 rounded bg-primary hover:bg-primary/90 text-xs font-medium">
                      Copy all
                    </button>
                  </div>
                </div>
              )}

              <div className="hidden lg:flex absolute top-[12%] right-[8%] w-[380px] min-h-[140px] xl:w-[420px] xl:min-h-[160px] bg-primary text-white rounded-3xl p-6 xl:p-8 shadow-lg flex-col justify-center z-10">
                <p className="flex items-center gap-3 font-extrabold text-2xl xl:text-3xl mb-2">
                  <span aria-hidden className="text-3xl">🇰🇿</span> Казахстан
                </p>
                <p className="text-white/90 text-lg xl:text-xl">Первичный запуск - 2025 год</p>
              </div>
              <div className="hidden lg:flex absolute bottom-[22%] left-[6%] w-[340px] min-h-[120px] xl:w-[380px] xl:min-h-[140px] bg-white rounded-3xl p-6 xl:p-7 shadow-lg border border-slate-200 text-slate-900 flex-col justify-center z-10">
                <p className="flex items-center gap-3 font-bold text-xl xl:text-2xl mb-2">
                  <span aria-hidden className="text-2xl">🇦🇿</span> Азербайджан
                </p>
                <p className="text-base xl:text-lg text-slate-600">2027 - 2028 год</p>
              </div>
              <div className="hidden lg:flex absolute bottom-[4%] right-[10%] w-[360px] min-h-[120px] xl:w-[400px] xl:min-h-[140px] bg-white rounded-3xl p-6 xl:p-7 shadow-lg border border-slate-200 text-slate-900 flex-col justify-center z-10">
                <p className="flex items-center gap-2 font-bold text-xl xl:text-2xl mb-2">
                  <span aria-hidden className="text-2xl">🇰🇬</span>
                  <span aria-hidden className="text-2xl">🇺🇿</span>
                  Кыргызстан, Узбекистан
                </p>
                <p className="text-base xl:text-lg text-slate-600">2026 - 2027 год</p>
              </div>
            </div>
            <div className={cn('flex flex-col gap-6 mt-8 lg:hidden opacity-0 max-w-2xl mx-auto w-full', isIntersecting && 'animate-fade-in-up delay-300')}>
              <div className="bg-primary text-white rounded-3xl p-6 shadow-lg min-h-[100px] flex flex-col justify-center">
                <p className="flex items-center gap-3 font-extrabold text-xl"><span aria-hidden className="text-2xl">🇰🇿</span> Казахстан</p>
                <p className="text-white/90 text-lg mt-2">Первичный запуск - 2025 год</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl p-6 shadow-lg text-slate-900 border border-slate-200 min-h-[100px] flex flex-col justify-center">
                  <p className="flex items-center gap-3 font-bold text-xl"><span aria-hidden className="text-xl">🇦🇿</span> Азербайджан</p>
                  <p className="text-base text-slate-600 mt-2">2027 - 2028 год</p>
                </div>
                <div className="bg-white rounded-3xl p-6 shadow-lg text-slate-900 border border-slate-200 min-h-[100px] flex flex-col justify-center">
                  <p className="flex items-center gap-2 font-bold text-xl"><span aria-hidden className="text-xl">🇰🇬</span><span aria-hidden className="text-xl">🇺🇿</span> Кыргызстан, Узбекистан</p>
                  <p className="text-base text-slate-600 mt-2">2026 - 2027 год</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}