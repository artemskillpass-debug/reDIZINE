// Иконки как компоненты
const Shield = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
)

const FileCheck = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)

const BarChart3 = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
  </svg>
)

const Database = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
  </svg>
)
import Card from '@/shared/ui/Card'
import { useReveal } from '@/hooks/useReveal'
import { useTranslation } from 'react-i18next'

export function WhySkillPassSection() {
  useReveal()
  const { t } = useTranslation()

  const features = [
    {
      icon: Shield,
      title: t('landing.benefits.benefit1.title'),
      description: t('landing.benefits.benefit1.description'),
    },
    {
      icon: FileCheck,
      title: t('landing.benefits.benefit2.title'),
      description: t('landing.benefits.benefit2.description'),
    },
    {
      icon: Database,
      title: t('landing.benefits.benefit3.title'),
      description: t('landing.benefits.benefit3.description'),
    },
    {
      icon: BarChart3,
      title: t('landing.benefits.benefit4.title'),
      description: t('landing.benefits.benefit4.description'),
    },
  ]

  return (
    <section className="py-20 md:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div data-animate="fade-up" className="text-center max-w-3xl mx-auto mb-16 md:mb-20">
          <h2 className="font-bold text-3xl md:text-4xl lg:text-5xl mb-4 text-neutral dark:text-white">
            {t('landing.benefits.title')}
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            {t('landing.benefits.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8 max-w-7xl mx-auto">
          {features.map((feature, index) => {
            const IconComponent = feature.icon
            return (
              <div
                key={index}
                data-animate="fade-up"
                style={{ "--stagger-index": index } as any}
              >
                <Card
                  hover
                  padding="lg"
                  className="transition-all duration-300 ease-out transform hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] hover:shadow-blue-500/50 dark:hover:shadow-[0_0_40px_rgba(59,130,246,0.6)] group h-full flex flex-col"
                  data-testid={`card-feature-${index + 1}`}
                >
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-lg bg-primary/10 mb-6 group-hover:bg-primary/20 transition-colors">
                    <IconComponent className="w-7 h-7 text-primary" />
                  </div>
                  <h3 className="font-semibold text-xl md:text-2xl mb-3 text-neutral dark:text-white min-h-[3rem] md:min-h-[4.5rem]">{feature.title}</h3>
                  <p className="text-gray-600 dark:text-gray-400 leading-relaxed flex-1">
                    {feature.description}
                  </p>
                </Card>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

