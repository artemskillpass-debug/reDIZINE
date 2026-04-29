import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const PITCH = '/pitch'
const features = [
  { image: `${PITCH}/solution/calendar.png`, title: 'КАЛЕНДАРЬ И НАПОМИНАНИЯ', description: 'Сроки инструктажей, проверок, технических обслуживаний, перезарядки огнетушителей, плановых работ', color: 'text-orange-500' },
  { image: `${PITCH}/solution/account.png`, title: 'ЛИЧНЫЙ КАБИНЕТ', description: 'Создаются шаблоны задач (например: "перезарядка ОП", "проверка ППА", "обновить паспорт объекта")', color: 'text-purple-500' },
  { image: `${PITCH}/solution/training.png`, title: 'ОБУЧЕНИЕ И ТЕСТЫ', description: 'Видеоуроки и обучающие модули по ПБ, ОТ, СЭЗ, антитеррору', color: 'text-red-500' },
  { image: `${PITCH}/solution/reports.png`, title: 'ИСТОРИЯ И ОТЧЁТЫ', description: 'Отметки: кто, когда и что выполнил', color: 'text-blue-500' },
  { image: `${PITCH}/solution/checklist.png`, title: 'ЧЕК-ЛИСТЫ ПО РАБОТАМ', description: 'Персонализированный список действий, который формируется на основе типа объекта (школа, склад, больница и т.д.)', color: 'text-green-500' },
  { image: `${PITCH}/solution/ai-assistant.png`, title: 'ИИ-ПОМОЩНИК', description: 'Интеллектуальный помощник для ответов на вопросы по безопасности', color: 'text-cyan-500' },
  { image: `${PITCH}/solution/Digital-documents.png`, title: 'ЦИФРОВЫЕ ЖУРНАЛЫ', description: 'Электронные журналы по всем направлениям безопасности: пожарная безопасность, охрана труда, СЭС, антитеррор и другие', color: 'text-amber-500', iconScale: true },
  { image: `${PITCH}/solution/Documentation-generation.png`, title: 'ГЕНЕРАЦИЯ ДОКУМЕНТАЦИИ', description: 'Автоматическая генерация обязательной документации: планы эвакуации, паспорта антитеррористической защищённости и другие регламентированные формы', color: 'text-indigo-500', iconScale: true },
  { image: `${PITCH}/solution/marketplace.png`, title: 'МАРКЕТПЛЕЙС', description: 'Закупайте всё необходимое для безопасности в одном месте. Проверенные поставщики, безопасная оплата — без рисков и лишних звонков', color: 'text-pink-500' },
]

export function Section06Solution() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="solution" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-12 bg-primary" />
        <div className="lg:pl-16">
          <h2 className={cn('text-4xl lg:text-5xl font-extrabold text-primary mb-12 opacity-0', isIntersecting && 'animate-fade-in-up')}>
            Решение
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
            {features.map((feature, index) => (
                <div
                  key={index}
                  className={cn('flex items-start gap-4 opacity-0', isIntersecting && 'animate-fade-in-up')}
                  style={{ animationDelay: `${(index + 1) * 100}ms` }}
                >
                  <div className="w-20 h-20 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden">
                    <img
                      src={feature.image}
                      alt={feature.title}
                      className={cn('w-full h-full object-contain', 'iconScale' in feature && feature.iconScale && 'scale-150')}
                    />
                  </div>
                  <div>
                    <h3 className={cn('font-bold text-sm mb-1', feature.color)}>{feature.title}</h3>
                    <p className="text-sm text-slate-600">{feature.description}</p>
                  </div>
                </div>
              ))}
          </div>
          <div className={cn('bg-white rounded-2xl p-6 border border-slate-200 shadow-sm opacity-0', isIntersecting && 'animate-fade-in-up delay-500')}>
            <p className="text-lg text-slate-900">
              <strong className="text-primary">SkillPass</strong> — это единая цифровая система, где не просто обучают и допускают,
              а планируют, проверяют, проводят и документируют всё, что связано с требованиями по безопасности,
              в том числе технические мероприятия
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
