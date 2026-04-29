import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'
import { Users, Settings, Search, DollarSign } from 'lucide-react'

const workerImage = '/pitch/about-worker.png'
const astanaHubLogo = '/pitch/astanaHUB.png'

const benefits = [
  { icon: Users, title: 'ОПЫТ', description: 'Мы работаем в сфере безопасности с 2018 года. Мы знаем реальные боли инженеров и организаций — не понаслышке.' },
  { icon: Settings, title: 'КОМПЛЕКС УСЛУГ', description: 'Мы предоставляем комплекс услуг, в области Пожарной безопасности, Антитеррора, Охраны труда, СЭС, Оснащение для маломобильных групп.' },
  { icon: Search, title: 'ГИБКОСТЬ И ПЕРСОНАЛИЗАЦИЯ', description: 'Наша платформа подстраивается под любую отрасль: от малого бизнеса до госструктур.' },
  { icon: DollarSign, title: 'ЭКОНОМИЯ ВРЕМЕНИ И ЗАТРАТ', description: 'Внедрение SkillPass сокращает расходы на обучение, и скорость онбординга.' },
]

export function Section11About() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="about" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-12 bg-primary" />
        <div className="lg:pl-16">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className={cn('relative opacity-0', isIntersecting && 'animate-fade-in-left')}>
              <div className="relative">
                <img src={workerImage} alt="SkillPass - О нас" className="w-full rounded-2xl shadow-lg" />
                <div className="absolute bottom-0 left-0 right-0 bg-primary p-6 rounded-b-2xl">
                  <h2 className="text-2xl lg:text-3xl font-extrabold text-white">Почему клиенты выбирают нас?</h2>
                </div>
              </div>
            </div>
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-right delay-200')}>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-slate-900 mb-8">О НАС</h2>
              <div className="space-y-6">
                {benefits.map((benefit, index) => (
                  <div key={index} className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <benefit.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-bold text-primary mb-1">{benefit.title}</h3>
                      <p className="text-slate-600 text-sm">{benefit.description}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-10 flex flex-wrap items-center justify-center lg:justify-start gap-4">
                <div className="flex items-center gap-3">
                  <img src={astanaHubLogo} alt="Astana Hub" className="h-14 object-contain" />
                  <span className="text-lg font-medium text-slate-600">Astana Hub</span>
                </div>
                <a
                  href="https://astanahub.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-colors"
                >
                  РЕЗИДЕНТСТВО
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
