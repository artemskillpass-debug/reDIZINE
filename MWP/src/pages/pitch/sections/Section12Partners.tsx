import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const P = '/pitch/partners'
const partners: { name: string; logo?: string }[] = [
  { name: 'ASTANA MOTORS', logo: `${P}/astana-motors.png` },
  { name: 'magnum', logo: `${P}/magnum.png` },
  { name: 'helios', logo: `${P}/helios.png` },
  { name: 'esentaimall', logo: `${P}/esentaimall.png` },
  { name: 'Globus', logo: `${P}/globus.png` },
  { name: 'wb', logo: `${P}/wb.png` },
  { name: 'Alibaba.com', logo: `${P}/alibaba.png` },
  { name: 'KINOPARK', logo: `${P}/kinopark.png` },
  { name: 'UFC GYM', logo: `${P}/ufc-gym.png` },
  { name: 'atakent', logo: `${P}/atakent.png` },
  { name: 'TECHNODOM', logo: `${P}/technodom.png` },
  { name: 'ALMATY TOWERS', logo: `${P}/almaty-towers.png` },
  { name: 'adidas', logo: `${P}/adidas.png` },
  { name: 'MOSKVA', logo: `${P}/moskva.png` },
  { name: 'ГАЗПРОМ', logo: `${P}/gazprom.png` },
  { name: 'Dostar Med', logo: `${P}/dostar-med.png` },
  { name: 'RAHAT PALACE', logo: `${P}/rahat-palace.png` },
  { name: 'PROMENADE', logo: `${P}/promenade.png` },
  { name: 'BI GROUP', logo: `${P}/bi-group.png` },
  { name: 'FOOTLAB', logo: `${P}/footlab.png` },
  { name: 'TECHNOFIT', logo: `${P}/technofit.png` },
]

export function Section12Partners() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="partners" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <div className="border-b border-gray-200 dark:border-gray-600 pb-4 mb-12">
          <h2 className={cn('text-lg font-medium text-slate-600 opacity-0', isIntersecting && 'animate-fade-in-up')}>
            С нами уже работают
          </h2>
        </div>
        <div className={cn('grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-10 lg:gap-12 items-center opacity-0', isIntersecting && 'animate-fade-in-up delay-200')}>
          {partners.map((partner, index) => (
            <div key={index} className="h-40 md:h-44 lg:h-48 flex items-center justify-center transition-all duration-300 cursor-pointer hover:scale-105">
              {partner.logo ? (
                <img src={partner.logo} alt={partner.name} className="max-h-36 md:max-h-40 lg:max-h-44 max-w-full object-contain" />
              ) : (
                <span className="text-sm font-bold text-slate-600 hover:text-primary transition-colors text-center">{partner.name}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
