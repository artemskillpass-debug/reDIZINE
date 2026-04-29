import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const heroImage = '/pitch/hero-illustration.png'

export function Section01Cover() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section
      id="cover"
      ref={ref}
      className="section-container flex items-center relative overflow-hidden bg-white dark:bg-gray-50"
    >
      <div
        className={cn(
          'absolute inset-0 overflow-hidden pointer-events-none transition-opacity duration-700 z-0',
          isIntersecting ? 'opacity-100' : 'opacity-0'
        )}
      >
        <img
          src={heroImage}
          alt=""
          aria-hidden
          className="absolute right-0 bottom-0 h-[85%] w-auto min-w-[55%] max-w-[75%] object-contain object-right-bottom"
        />
      </div>

      <div className="section-content relative z-10 w-full flex flex-col">
        <div className={cn('opacity-0 w-full', isIntersecting && 'animate-fade-in-up')}>
          <div className="flex items-center justify-between w-full mb-6 lg:mb-8">
            <p className="text-primary font-extrabold text-2xl lg:text-3xl tracking-wide">
              SKILLPASS
            </p>
            <p className="text-slate-600 text-sm lg:text-base font-medium">
              Pitch Deck · 2025
            </p>
          </div>
          <h1 className="text-4xl lg:text-6xl xl:text-7xl font-extrabold text-primary leading-tight mb-8 max-w-2xl">
            Цифровая платформа для комплексного обучения на основе ИИ
          </h1>
          <div className="bg-primary text-white px-6 py-3 rounded-xl font-bold text-xl tracking-wider inline-block">
            SKILLPASS
          </div>
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-4 bg-primary/20 z-0" aria-hidden />
    </section>
  )
}
