import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

const sections = [
  { id: 'cover', label: 'Обложка', number: 1 },
  { id: 'what-is', label: 'Что такое', number: 2 },
  { id: 'laws', label: 'Законы', number: 3 },
  { id: 'problem', label: 'Проблема', number: 4 },
  { id: 'quote', label: 'Цитата', number: 5 },
  { id: 'solution', label: 'Решение', number: 6 },
  // { id: 'traction', label: 'Traction', number: 7 },
  { id: 'audience', label: 'Аудитория', number: 7 },
  { id: 'business', label: 'Модель', number: 8 },
  { id: 'geography', label: 'География', number: 9 },
  { id: 'about', label: 'О нас', number: 10 },
  // { id: 'partners', label: 'Партнёры', number: 12 },
  { id: 'team', label: 'Команда', number: 11 },
  { id: 'contacts', label: 'Контакты', number: 12 },
]

export function PitchNavigation() {
  const [activeSection, setActiveSection] = useState('cover')

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + window.innerHeight / 3
      for (const section of sections) {
        const element = document.getElementById(section.id)
        if (element) {
          const { offsetTop, offsetHeight } = element
          if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
            setActiveSection(section.id)
            break
          }
        }
      }
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id)
    if (element) element.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <nav className="fixed right-4 top-1/2 -translate-y-1/2 z-50 hidden lg:block">
        <div className="bg-primary/90 backdrop-blur-sm rounded-full py-4 px-2 shadow-lg">
          <ul className="flex flex-col gap-2">
            {sections.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className={cn(
                    'nav-dot relative group',
                    activeSection === section.id && 'active'
                  )}
                  aria-label={section.label}
                >
                  <span className="absolute right-6 top-1/2 -translate-y-1/2 bg-primary text-primary-foreground px-3 py-1 rounded text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                    {section.number}. {section.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <nav className="fixed top-0 left-0 right-0 z-50 lg:hidden bg-primary shadow-lg">
        <div className="overflow-x-auto scrollbar-hide">
          <ul className="flex gap-1 px-4 py-2">
            {sections.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all',
                    activeSection === section.id
                      ? 'bg-primary-foreground text-primary'
                      : 'text-primary-foreground/70 hover:text-primary-foreground'
                  )}
                >
                  {section.number}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="hidden lg:block skillpass-vertical-label">
        SKILLPASS
      </div>

      <Link
        to="/"
        className="fixed top-4 left-4 z-50 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-gray-800/90 text-gray-800 dark:text-white text-sm font-medium shadow hover:bg-white dark:hover:bg-gray-800"
      >
        ← На главную
      </Link>
    </>
  )
}
