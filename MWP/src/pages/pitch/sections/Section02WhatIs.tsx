import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const PITCH = '/pitch'
const directions = [
  { image: `${PITCH}/categories/fire-safety.png`, title: 'Пожарная безопасность' },
  { image: `${PITCH}/categories/labor-safety.png`, title: 'Охрана труда' },
  { image: `${PITCH}/categories/sanitary.png`, title: 'СЭЗ' },
  { image: `${PITCH}/categories/antiterror.png`, title: 'Антитеррор' },
  { image: `${PITCH}/categories/accessibility.png`, title: 'Оснащение для инвалидов ' },
]

const HELMET_IMG = `${PITCH}/helmet.png`

export function Section02WhatIs() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section
      id="what-is"
      ref={ref}
      className="section-container bg-white dark:bg-gray-50 flex items-center"
    >
      <div className="section-content relative">
        <div
          className={cn(
            'relative rounded-[26px] border-2 border-primary/80 bg-white overflow-hidden',
            'px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10',
            'shadow-[0_10px_35px_rgba(2,6,23,0.08)]'
          )}
        >
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-12 items-center">
            {/* LEFT */}
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-left')}>
              <div className="relative">
                <div className="text-primary font-extrabold tracking-wide text-4xl sm:text-5xl lg:text-6xl">
                  SKILLPASS
                </div>

                <div className="mt-4 max-w-[520px]">
                  <p className="text-base sm:text-lg lg:text-xl text-slate-900 leading-relaxed">
                    Это <strong className="text-slate-900">закрытая</strong> онлайн-платформа,
                    <br />
                    <strong className="text-slate-900">объединяющая систему</strong> обязательного обучения сотрудников
                    <br />
                    согласно Законодательству
                  </p>
                </div>

                <div className="mt-8 rounded-2xl border-2 border-primary/60 bg-white px-4 py-4 sm:px-6 sm:py-5 max-w-[520px]">
                  <p className="text-xs sm:text-sm font-semibold text-slate-900">
                    Согласно Статье 22. ТК РК
                    <br />
                    <span className="font-bold">Основные права и обязанности работника</span>
                  </p>
                  <p className="mt-2 text-[11px] sm:text-sm text-slate-600 leading-relaxed">
                    Соблюдать требования по безопасности и охране труда, пожарной безопасности, промышленной безопасности
                    и производственной санитарии на рабочем месте
                  </p>
                </div>

                <img
                  src={HELMET_IMG}
                  alt=""
                  className="hidden lg:block absolute -bottom-6 left-[55%] w-[150px] h-auto pointer-events-none select-none"
                  onError={(e) => {
                    ;(e.currentTarget as HTMLImageElement).style.display = 'none'
                  }}
                />
              </div>
            </div>

            {/* RIGHT */}
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-right delay-200')}>
              <div className="relative w-full min-h-[360px] sm:min-h-[420px] lg:min-h-[520px] flex items-center justify-center">
                {/* Основная иллюстрация */}
                <img
                  src={encodeURI('/pitch/1414141414 1.png')}
                  alt="SkillPass — направления обучения"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
                />

                {/* Список направлений - опущен ниже */}
                <div
                  className={cn(
                    'absolute z-10',
                    'left-[12%] top-[22%] w-[52%]',
                    'sm:left-[14%] sm:top-[22%] sm:w-[50%]',
                    'lg:left-[16%] lg:top-[22%] lg:w-[48%]'
                  )}
                  aria-label="Направления обучения"
                >
                  <div className="flex flex-col gap-3 sm:gap-4 lg:gap-5">
                    {directions.map((dir, index) => (
                      <div key={index} className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 flex-shrink-0 rounded-full overflow-hidden bg-white shadow-sm flex items-center justify-center">
                          <img src={dir.image} alt="" className="w-[85%] h-[85%] object-contain" />
                        </div>

                        <span className="font-semibold text-slate-900 text-xs sm:text-sm lg:text-base leading-tight">
                          {dir.title}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Номер слайда */}
        </div>
      </div>
    </section>
  )
}