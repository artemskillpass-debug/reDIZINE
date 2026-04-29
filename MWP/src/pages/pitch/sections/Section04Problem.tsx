import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const PITCH = '/pitch'
const problems = [
  {
    title: 'Отсутствие автоматизации в обучении',
    description: 'Процесс инструктажа нестандартизирован: всё вручную, с задержками. Это противоречит требованиям закона и создаёт риски уже с первого рабочего дня.',
    image: `${PITCH}/problems/training.png`,
  },
  {
    title: 'Перегрузка инженеров по безопасности',
    description: 'Они обязаны обучать, встречать проверку, устранять нарушения и т.д. — при этом работают сразу по 5 направлениям: ПБ, ОТ, СЭС, антитеррор, доступная среда.',
    image: `${PITCH}/problems/angry.png`,
  },
  {
    title: 'Полное отсутствие системы учёта и контроля',
    description: 'Документы и сроки по ПБ, ОТ, СЭС и другим направлениям ведутся вручную и разрозненно.',
    image: `${PITCH}/problems/documents.png`,
  },
  {
    title: 'HR и руководство — не видят реальной картины в обучении',
    description: undefined,
    image: `${PITCH}/problems/confusion.png`,
  },
]

export function Section04Problem() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="problem" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <h2 className={cn('text-4xl lg:text-5xl font-extrabold text-slate-900 mb-12 text-center opacity-0', isIntersecting && 'animate-fade-in-up')}>
          Проблема рынка
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          {problems.map((problem, index) => (
            <div
              key={index}
              className={cn(
                'flex flex-col sm:flex-row gap-4 p-6 rounded-2xl bg-slate-100/80 shadow-sm border border-slate-200/60 opacity-0',
                isIntersecting && 'animate-fade-in-up',
                index === 0 && 'delay-100',
                index === 1 && 'delay-200',
                index === 2 && 'delay-300',
                index === 3 && 'delay-400'
              )}
            >
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-primary text-base mb-2">{problem.title}</h3>
                {problem.description && (
                  <p className="text-slate-700 text-sm leading-relaxed">{problem.description}</p>
                )}
              </div>
              <div className="flex-shrink-0 w-32 h-32 sm:w-40 sm:h-40 rounded-xl flex items-center justify-center overflow-hidden bg-white">
                <img src={problem.image} alt={problem.title} className="w-full h-full object-contain" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
