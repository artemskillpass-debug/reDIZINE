import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'
import { Users, Building2, UserCheck } from 'lucide-react'

const audiences = [
  { icon: Users, title: 'B2B', description: 'Компании всех размеров — от малого бизнеса до крупных корпораций', active: true },
  { icon: Building2, title: 'B2G', description: 'Государственные учреждения: школы, больницы, госорганы', active: true },
  { icon: UserCheck, title: 'B2C', description: 'Индивидуальные пользователи для самообучения', active: false, badge: 'Скоро 🔒' },
]

export function Section09Audience() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="audience" ref={ref} className="section-container bg-white flex items-center">
      <div className="section-content">
        <h2 className={cn('text-3xl lg:text-4xl font-extrabold text-slate-900 mb-12 text-center opacity-0', isIntersecting && 'animate-fade-in-up')}>
          Целевая аудитория
        </h2>
        <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {audiences.map((audience, index) => (
            <div
              key={index}
              className={cn('skillpass-card text-center relative opacity-0', isIntersecting && 'animate-fade-in-up')}
              style={{ animationDelay: `${(index + 1) * 150}ms` }}
            >
              {audience.badge && (
                <div className="absolute -top-3 right-4 bg-slate-800 text-white px-3 py-1 rounded-full text-xs font-bold">
                  {audience.badge}
                </div>
              )}
              <div className={cn('w-24 h-24 mx-auto rounded-2xl flex items-center justify-center mb-6', audience.active ? 'bg-primary/10' : 'bg-slate-200')}>
                <audience.icon className={cn('w-12 h-12', audience.active ? 'text-primary' : 'text-slate-500')} />
              </div>
              <h3 className={cn('text-2xl font-bold mb-3', audience.active ? 'text-primary' : 'text-slate-500')}>{audience.title}</h3>
              <p className={audience.active ? 'text-slate-600' : 'text-slate-500'}>{audience.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
