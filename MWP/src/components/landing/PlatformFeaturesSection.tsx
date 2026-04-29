// Иконки как компоненты
const GraduationCap = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14v9M4.5 4.5L12 14l7.5-9.5" />
  </svg>
)

const PenTool = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
  </svg>
)

const FileBarChart = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
)

const Lock = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
)
import Card from '@/shared/ui/Card'
import { useReveal } from '@/hooks/useReveal'

const platformFeatures = [
  {
    icon: GraduationCap,
    title: "Управление обучением",
    description:
      "Создавайте и назначайте курсы, отслеживайте прогресс, выдавайте сертификаты. Полный контроль над образовательным процессом.",
  },
  {
    icon: PenTool,
    title: "Электронные подписи",
    description:
      "Юридически обязывающие электронные подписи для документов и подтверждения завершения обучения с полным соответствием законодательству.",
  },
  {
    icon: FileBarChart,
    title: "Отчёты и комплаенс",
    description:
      "Автоматическая генерация отчётов для проверок и аудитов. Экспорт данных в нужных форматах для контролирующих органов.",
  },
  {
    icon: Lock,
    title: "Безопасность данных",
    description:
      "Шифрование, контроль доступа и соответствие требованиям GDPR/152-ФЗ. Ваши данные под надёжной защитой.",
  },
]

export function PlatformFeaturesSection() {
  useReveal()

  return (
    <section id="features" className="py-16 md:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div data-animate="fade-up" className="text-center max-w-3xl mx-auto mb-12 md:mb-16">
          <h2 className="font-bold text-3xl md:text-4xl lg:text-5xl mb-4 text-neutral dark:text-white">
            Возможности платформы
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            Всё необходимое для эффективного корпоративного обучения
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 max-w-5xl mx-auto">
          {platformFeatures.map((feature, index) => {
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
                  className="transition-all duration-300 ease-out transform hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] hover:shadow-blue-500/50 dark:hover:shadow-[0_0_40px_rgba(59,130,246,0.6)]"
                  data-testid={`card-platform-${index + 1}`}
                >
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-lg bg-primary/10 mb-6">
                    <IconComponent className="w-7 h-7 text-primary" />
                  </div>
                  <h3 className="font-semibold text-xl md:text-2xl mb-3 text-neutral dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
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

