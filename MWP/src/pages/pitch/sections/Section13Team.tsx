import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'
import { User } from 'lucide-react'

// Карточки команды: добавьте путь к фото (например '/pitch/team/ceo.jpg'), имя и должность
const TEAM_MEMBERS: { photo: string; name: string; position: string }[] = [
  { photo: '/pitch/team/coo.jpg', name: 'Кенжали Кайсар', position: 'SEO-специалист' }, // 1 — фото, имя, должность
  { photo: '', name: 'Себя', position: '' }, // 2
  { photo: '', name: 'Алмиманов Аслан', position: 'Проектный менеджер' }, // 3
  { photo: '', name: 'Аида', position: '' }, // 4
]

export function Section13Team() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="team" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content w-full max-w-5xl mx-auto">
        <div className="border-b-2 border-primary/20 pb-4 mb-6">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary/90">
            Команда
          </span>
        </div>
        <h2
          className={cn(
            'text-3xl lg:text-5xl font-bold text-primary text-center mb-10 lg:mb-14 opacity-0',
            'tracking-tight drop-shadow-[0_2px_8px_rgba(59,130,246,0.15)]',
            isIntersecting && 'animate-fade-in-up'
          )}
        >
          Наша команда
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {TEAM_MEMBERS.map((member, index) => (
            <div
              key={index}
              className={cn(
                'flex flex-col items-center text-center opacity-0',
                isIntersecting && 'animate-fade-in-up'
              )}
              style={{ animationDelay: `${(index + 1) * 100}ms` }}
            >
              <div className="relative w-full mb-4">
                <div
                  className={cn(
                    'w-full aspect-[3/4] rounded-2xl overflow-hidden flex items-center justify-center shadow-sm',
                    member.photo
                      ? 'bg-slate-100 dark:bg-slate-700/50'
                      : 'bg-slate-100 dark:bg-slate-700/50 border-2 border-dashed border-slate-300 dark:border-slate-600'
                  )}
                  aria-hidden
                >
                  {member.photo ? (
                    <img
                      src={member.photo}
                      alt={member.name || `Участник команды ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-12 h-12 text-slate-400 dark:text-slate-500" strokeWidth={1.5} />
                  )}
                </div>
              </div>
              {member.name ? (
                <span
                  className={cn(
                    'text-base lg:text-lg font-bold text-primary tracking-wide',
                    'drop-shadow-[0_1px_2px_rgba(59,130,246,0.2)]'
                  )}
                >
                  {member.name}
                </span>
              ) : (
                <div className="h-5 w-24 bg-slate-200 dark:bg-slate-600/50 rounded animate-pulse" aria-hidden />
              )}
              {member.position ? (
                <span className="inline-block mt-2 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary/90 bg-primary/10 rounded-full border border-primary/20">
                  {member.position}
                </span>
              ) : (
                <div className="h-4 w-20 mt-2 bg-slate-100 dark:bg-slate-600/30 rounded animate-pulse" aria-hidden />
              )}
            </div>
          ))}
        </div>
        {/* <div className="absolute bottom-2 left-6 text-2xl font-bold text-slate-500 z-10">14</div> */}
      </div>
    </section>
  )
}
