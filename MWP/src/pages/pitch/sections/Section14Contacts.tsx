import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import { cn } from '@/lib/utils'
import { Mail, Phone, Instagram, Download } from 'lucide-react'

const ceoImage = '/pitch/team/coo.jpg'
const contacts = [
  { icon: Phone, label: '+7 (707) 919 42 19', href: 'tel:+77079194219' },
  { icon: Instagram, label: 'kenzhalikk', href: 'https://instagram.com/kenzhalikk' },
  { icon: Mail, label: 'kenzhalikaisar.kk@gmail.com', href: 'mailto:kenzhalikaisar.kk@gmail.com' },
]

export function Section14Contacts() {
  const { ref, isIntersecting } = useIntersectionObserver()

  return (
    <section id="contacts" ref={ref} className="section-container min-h-[80vh] flex items-center bg-white">
      <div className="section-content w-full">
        <div className={cn('grid grid-cols-1 lg:grid-cols-[minmax(280px,42%)_1fr] gap-8 lg:gap-12 xl:gap-16 items-center w-full max-w-6xl mx-auto opacity-0', isIntersecting && 'animate-fade-in-up')}>
          <div className="w-full">
            <div className="bg-primary rounded-[32px] shadow-lg p-10 lg:p-12 text-white [&_a]:text-white [&_span]:text-white">
              <p className="!text-white font-bold text-base lg:text-lg mb-4">Контакты</p>
              <div className="h-px bg-white/40 mb-8" aria-hidden />
              <div className="flex items-center gap-6 mb-10">
                <img src={ceoImage} alt="Кенжали Кайсар" className="w-24 h-24 rounded-full object-cover flex-shrink-0 border-2 border-white/30" />
                <div>
                  <p className="!text-white text-2xl lg:text-3xl font-bold leading-tight">Кенжали</p>
                  <p className="!text-white text-2xl lg:text-3xl font-bold leading-tight">Кайсар</p>
                </div>
              </div>
              <div className="space-y-6">
                {contacts.map((item, index) => (
                  <a key={index} href={item.href} target={item.href.startsWith('http') ? '_blank' : undefined} rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined} className="flex items-center gap-4 !text-white hover:opacity-90 transition-opacity">
                    <item.icon className="w-7 h-7 lg:w-8 lg:h-8 flex-shrink-0 text-white" strokeWidth={2} stroke="currentColor" />
                    <span className="text-base lg:text-lg font-bold !text-white">{item.label}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-center lg:justify-start bg-primary rounded-[32px] p-8 lg:p-10">
            <h2 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-extrabold text-white leading-[1.1] text-center lg:text-left max-w-lg">
              Спасибо за
              <br />
              внимание!
            </h2>
          </div>
        </div>
        <div className="flex justify-center mt-8 lg:mt-10">
          <a
            href="/SkilpasQazInovation.pdf"
            download="SkilpasQazInovation.pdf"
            className={cn(
              'inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-white font-bold text-base px-5 py-3 rounded-xl shadow-lg hover:shadow-xl hover:scale-105 active:scale-100 transition-all duration-200 opacity-0',
              isIntersecting && 'animate-fade-in-up'
            )}
            style={{ animationDelay: '400ms' }}
          >
            <Download className="w-5 h-5 flex-shrink-0" strokeWidth={2.5} />
            Скачать PDF
          </a>
        </div>
      </div>
    </section>
  )
}
