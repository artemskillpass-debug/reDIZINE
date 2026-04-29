import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'

const schools = [
  { name: 'Школа-гимназия №123', amount: '169 000' },
  { name: 'Школа искусств"', amount: '200 000' },
  { name: 'КГУ Гимназия № 27', amount: '356 000' },
  { name: 'КГУ Гимназия № 27', amount: '240 000' },
  { name: 'Гимназия №111', amount: '540 000' },
  { name: 'Школа-гимназия № 78', amount: '110 000' },
  { name: 'КГУ "Гимназия №35', amount: '1 800 000' },
  { name: 'КГУ Общеобразовательная школа № 98', amount: '1 219 812' },
]

export function Section07Traction() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="traction" ref={ref} className="section-container bg-white dark:bg-gray-50 flex items-center">
      <div className="section-content">
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-12 bg-primary" />
        <div className="lg:pl-16">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-16 items-start">
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-left')}>
              <div className="bg-primary text-white rounded-2xl p-8">
                <h2 className="text-4xl lg:text-5xl font-extrabold mb-4">TRACTION</h2>
                <p className="text-white/90 text-sm mb-8">текст</p>
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-bold mb-4">Алматы:</h3>
                    <div className="bg-white/10 rounded-2xl p-6 space-y-4">
                      <div className="text-center">
                        <p className="text-5xl lg:text-6xl font-extrabold">8+</p>
                        <p className="text-white/90 text-lg mt-2">Компаний</p>
                      </div>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-6 mt-4">
                      <div className="text-center">
                        <p className="text-5xl lg:text-6xl font-extrabold">4.3млн+</p>
                        <p className="text-white/90 text-lg mt-2">Тенге</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className={cn('opacity-0', isIntersecting && 'animate-fade-in-right delay-200')}>
              <div className="skillpass-card">
                <p className="text-lg text-slate-900 mb-4">
                  <strong>На этапе MVP мы провели пилоты в 8 школах Алматы и продали услуги на сумму свыше 4,3 млн ₸.</strong>
                </p>
                <p className="text-slate-600 mb-6">
                  Это подтвердило рыночный спрос — система протестирована и готова к масштабированию, осталось внедрить ИИ-модуль.
                </p>
                <div className="overflow-x-auto -mx-6">
                  <table className="w-full border-collapse min-w-full">
                    <thead>
                      <tr>
                        <th className="bg-primary text-white px-4 py-3 text-left font-semibold">Школа</th>
                        <th className="bg-primary text-white px-4 py-3 text-right font-semibold">Сумма ₸</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schools.map((school, index) => (
                        <tr key={index} className="border-b border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="px-4 py-3 font-medium text-slate-900">{school.name}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">{school.amount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
