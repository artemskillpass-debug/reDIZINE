import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const PITCH = '/pitch'
const leftItems = [
  { image: `${PITCH}/laws/compliance.png`, article: 'Ст. 22', text: 'Каждый работник обязан соблюдать требования по ПБ, ОТ, промышленной безопасности и санитарии.' },
  { image: `${PITCH}/laws/suspension.png`, article: 'Ст. 48', text: 'Работник может быть отстранён от работы, если его действия создают угрозу жизни и здоровью.' },
  { image: `${PITCH}/laws/violation.png`, article: 'Ст. 52', text: 'Нарушение правил ПБ или ОТ, повлёкшее (или могшее повлечь) тяжкие последствия — основание для увольнения.' },
  { image: `${PITCH}/laws/financing.png`, article: 'Ст. 180', text: 'Все мероприятия по безопасности обязательны к исполнению и финансируются за счёт работодателя.' },
]

const rightItems = [
  { title: 'Приказ МВД РК № 777', description: 'Обучение пожарно-техническому минимуму проводится независимо от направления деятельности', fine: 'Штраф статья 410 КоАП РК - от 5 до 300 МРП' },
  { title: 'Статья 180 ТК РК', description: 'Требования по охране труда и безопасности обязательны к исполнению для всех работодателей и работников на территории Республики Казахстан.', fine: 'Штраф статья 93 КоАП РК - от 20 до 240 МРП' },
  { title: 'Приказ МЗ РК № КР ДСМ-195/2020', description: 'Обучение по санитарным нормам обязательно для декретированных групп — работников медицины, образования, общепита, коммунального и соцобслуживания', fine: 'Штраф статья 425 КоАП РК - от 20 до 2 000 МРП' },
  { title: 'Согласно Закону РК № 416 и Приказу МОН № 117', description: 'Собственники и руководители обязаны проводить обучение персонала по антитеррористической защищённости на всех уязвимых объектах.', fine: 'Штраф статья 425 КоАП РК - от 100 до 1 000 МРП' },
  { title: 'Постановление Правительства РК № 326 от 28.05.2019', description: 'Обеспечение доступности обязательно для всех объектов социальной, транспортной, культурной и коммерческой инфраструктуры.', fine: 'Штраф статья 425 КоАП РК - от 20 до 600 МРП' },
]

export function Section03Laws() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="laws" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-16 items-start">
          <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-left')}>
            <h2 className="text-lg font-bold text-primary uppercase tracking-wide mb-4">ТРУДОВОЙ КОДЕКС РК</h2>
            <div className="border-2 border-primary rounded-xl p-6">
              {leftItems.map((item, index) => (
                <div key={index} className="flex items-start gap-4 py-4 border-b border-slate-200 last:border-0 last:pb-0 first:pt-0">
                  <div className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden bg-slate-50">
                    <img src={item.image} alt="" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <span className="font-bold text-primary text-sm block mb-1">{item.article}</span>
                    <p className="text-slate-900 text-sm leading-relaxed">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-right delay-200')}>
            <h2 className="text-lg font-bold text-primary uppercase tracking-wide mb-4">ЗАКОНЫ И ПОДЗАКОННЫЕ АКТЫ</h2>
            <div className="space-y-6">
              {rightItems.map((item, index) => (
                <div key={index}>
                  <h4 className="font-bold text-slate-900 text-sm mb-1">{item.title}</h4>
                  <p className="text-sm text-slate-700 leading-relaxed mb-2">{item.description}</p>
                  <p className="text-xs font-bold text-slate-900">{item.fine}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
