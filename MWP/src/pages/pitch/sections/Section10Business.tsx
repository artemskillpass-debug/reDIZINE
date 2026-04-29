import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'
import { Users2, TrendingUp, Tag } from 'lucide-react'

const forecastItems = [
  'За 5 лет — 150',
  'Прирост в месяц в 2025 году — 5',
  'Темп прироста выручки — 0,05',
  'Индекс инфляции — 0,08',
  'Индекс инфляции в месяц — 0,01',
  'Рост расходов ежемесячно — 0,02',
]

const cardBase = 'rounded-2xl p-6 lg:p-8 transition-all duration-300 ease-out'
const blueCard = 'bg-primary text-white shadow-lg hover:shadow-xl hover:scale-[1.02]'
const whiteCard = 'bg-white border-2 border-primary text-slate-900 shadow-lg hover:shadow-xl hover:scale-[1.02]'

export function Section10Business() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="business" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-12 bg-primary" />
        <div className="lg:pl-16">
          <h2 className={cn('text-4xl lg:text-5xl xl:text-6xl font-extrabold text-slate-900 mb-8 lg:mb-12 text-left opacity-0', isIntersecting && 'animate-fade-in-up')}>
            Бизнес модель
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-up delay-100')}>
              <div className={cn(cardBase, blueCard, 'h-full flex flex-col justify-between')}>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-white/90 text-lg lg:text-xl font-medium mb-1">Клиенты</p>
                    <p className="text-3xl lg:text-4xl xl:text-5xl font-extrabold">B2B/B2C</p>
                  </div>
                  <Users2 className="w-16 h-16 lg:w-20 lg:h-20 opacity-20 flex-shrink-0" aria-hidden />
                </div>
              </div>
            </div>
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-up delay-200')}>
              <div className={cn(cardBase, blueCard, 'h-full flex flex-col')}>
                <div className="flex justify-between items-start mb-6">
                  <h3 className="text-xl lg:text-2xl font-extrabold">Прогноз:</h3>
                  <TrendingUp className="w-14 h-14 lg:w-16 lg:h-16 opacity-20 flex-shrink-0" aria-hidden />
                </div>
                <ul className="space-y-2 text-base lg:text-lg">
                  {forecastItems.map((item, i) => (
                    <li key={i} className="font-medium text-white/90">{item}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-up delay-300')}>
              <div className={cn(cardBase, whiteCard, 'h-full flex flex-col')}>
                <p className="text-base lg:text-lg mb-4">Средняя стоимость на подписку нашего продукта:</p>
                <p className="text-4xl lg:text-5xl xl:text-6xl font-extrabold text-primary mb-6">500.000₸</p>
                <p className="text-base lg:text-lg mb-4">При постепенном увеличении клиентской базы, к концу 2025 года проект принесет:</p>
                <p className="text-4xl lg:text-5xl xl:text-6xl font-extrabold text-primary">198.598.710₸</p>
              </div>
            </div>
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-up delay-400')}>
              <div className={cn(cardBase, whiteCard, 'h-full flex flex-col relative')}>
                <p className="text-base lg:text-lg mb-4">Средняя стоимость за предоставления права пользования платформой:</p>
                <p className="text-4xl lg:text-5xl xl:text-6xl font-extrabold text-primary">500.000₸</p>
                <Tag className="absolute bottom-6 right-6 w-16 h-16 lg:w-20 lg:h-20 text-primary/20" aria-hidden />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
