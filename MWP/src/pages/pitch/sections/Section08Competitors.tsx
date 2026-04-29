import { useIntersectionObserver } from '@/hooks/useIntersectionObserver';
import { cn } from '@/lib/utils';
import { Check, X } from 'lucide-react';

const criteria = [
  'Модуль ПБ',
  'Модуль ОТ',
  'Модуль СЭС',
  'Модуль антитеррор + инклюзия',
  'ИИ-помощник',
  'Кастомизация курсов',
  'Тестирование',
  'Сертификаты',
  'Аналитика',
  'Загрузка документов',
  'Напоминания',
  'Подписка',
];

const competitors = [
  {
    name: 'SKILLPASS',
    logo: 'SKILLPASS',
    values: ['Есть', 'Есть', 'Есть', 'Есть', 'Есть', 'Есть', 'Есть', 'Есть', 'Есть', 'Частично', 'Есть', 'Подписка'],
    highlight: true,
  },
  {
    name: 'МЦФЭР-Казахстан',
    logo: 'МЦФЭР',
    values: ['Нет', 'Нет', 'Нет', 'Нет', 'Частично', 'Частично', 'Есть', 'Есть', 'Есть', 'Частично', 'Частично', 'Подписка'],
  },
  {
    name: 'ПАРАГРАФ',
    logo: 'ПАРАГРАФ',
    values: ['Нет', 'Нет', 'Нет', 'Нет', 'Нет', 'Нет', 'Нет', 'Частично', 'Нет', 'Нет', 'Нет', 'Подписка'],
  },
  {
    name: 'Учёт',
    logo: 'Учёт',
    values: ['Нет', 'Нет', 'Нет', 'Нет', 'Частично', 'Частично', 'Есть', 'Есть', 'Есть', 'Нет', 'Нет', 'Подписка'],
  },
];

function CellValue({ value, highlight }: { value: string; highlight?: boolean }) {
  if (value === 'Есть') {
    return (
      <span className={cn('inline-flex items-center gap-1', highlight ? 'text-primary font-bold' : 'text-green-600')}>
        <Check className="w-4 h-4" /> Есть
      </span>
    );
  }
  if (value === 'Нет') {
    return (
      <span className="inline-flex items-center gap-1 text-red-500">
        <X className="w-4 h-4" /> Нет
      </span>
    );
  }
  return <span className="text-muted-foreground text-sm">{value}</span>;
}

export function Section08Competitors() {
  const { ref, isIntersecting } = useIntersectionObserver();

  return (
    <section
      id="competitors"
      ref={ref}
      className="section-container bg-background flex items-center"
    >
      <div className="section-content">
        {/* SKILLPASS vertical label placeholder */}
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-12 bg-primary" />
        
        <div className="lg:pl-16">
          <h2
            className={cn(
              'text-3xl lg:text-4xl font-extrabold text-foreground mb-8 text-center opacity-0',
              isIntersecting && 'animate-fade-in-up'
            )}
          >
            Сравнение с конкурентами
          </h2>

          <div
            className={cn(
              'overflow-x-auto -mx-6 lg:mx-0 opacity-0',
              isIntersecting && 'animate-fade-in-up delay-200'
            )}
          >
            <table className="w-full min-w-[800px] border-collapse">
              <thead>
                <tr>
                  <th className="text-left px-4 py-3 font-bold text-lg border-b-2 border-primary">КРИТЕРИИ</th>
                  {competitors.map((comp, i) => (
                    <th
                      key={i}
                      className={cn(
                        'px-4 py-3 text-center font-bold border-b-2',
                        comp.highlight ? 'text-primary border-primary' : 'border-border'
                      )}
                    >
                      {comp.logo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {criteria.map((criterion, i) => (
                  <tr key={i} className="border-b border-border hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-sm">{criterion}</td>
                    {competitors.map((comp, j) => (
                      <td key={j} className="px-4 py-3 text-center">
                        <CellValue value={comp.values[i]} highlight={comp.highlight} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Slide number */}
        <div className="absolute bottom-6 left-6 text-2xl font-bold text-muted-foreground">
          8
        </div>
      </div>
    </section>
  );
}
