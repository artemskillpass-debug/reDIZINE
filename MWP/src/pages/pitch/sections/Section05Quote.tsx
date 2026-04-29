import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const presidentImage = '/pitch/president.jpg'

export function Section05Quote() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="quote" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-12 bg-primary" />
        <div className="lg:pl-16">
          <h2 className={cn('text-2xl lg:text-3xl font-bold text-primary mb-2 opacity-0', isIntersecting && 'animate-fade-in-up')}>
            Согласно посланию Президента Республики Казахстан,
          </h2>
          <p className={cn('text-lg text-slate-600 mb-12 opacity-0', isIntersecting && 'animate-fade-in-up delay-100')}>
            особое внимание уделяется вопросам цифровизации и внедрению инноваций.
          </p>
          <div className={cn('flex flex-col lg:flex-row items-center gap-8 mb-12 opacity-0', isIntersecting && 'animate-fade-in-up delay-200')}>
            <div className="w-64 lg:w-80 flex-shrink-0">
              <img src={presidentImage} alt="Касым-Жомарт Токаев" className="w-full rounded-2xl shadow-lg" />
            </div>
            <div className="quote-block flex-1">
              <p className="quote-text">
                «Вы знаете, я уделяю повышенное внимание вопросам цифровизации и внедрения инноваций.
                Перед нами стоит стратегически важная задача – превратить Казахстан в ИТ-страну.»
              </p>
              <div className="mt-6 text-right">
                <p className="font-bold text-slate-900">Касым-Жомарт Токаев</p>
                <p className="text-sm text-slate-600">Президент Республики Казахстан</p>
              </div>
            </div>
          </div>
          <div className={cn('bg-white rounded-2xl p-6 border border-slate-200 shadow-sm opacity-0', isIntersecting && 'animate-fade-in-up delay-300')}>
            <p className="text-lg text-slate-900">
              <strong>Платформа <span className="text-primary">SkillPass</span> предлагает цифровое решение, соответствующее этим задачам,</strong>{' '}
              и направлена на развитие культуры безопасности и соответствия законодательству с применением ИТ-инструментов.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
