import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { LandingNavigation } from '@/components/landing/LandingNavigation'
import { LandingFooter } from '@/components/landing/LandingFooter'
import { HeroSection } from '@/components/landing/HeroSection'
import { HowItWorksSection } from '@/components/landing/HowItWorksSection'
import { WhySkillPassSection } from '@/components/landing/WhySkillPassSection'
import { CoursesSection } from '@/components/landing/CoursesSection'
import { AboutSection } from '@/components/landing/AboutSection'
// import { CTASection } from '@/components/landing/CTASection'
import { ContactPopup } from '@/components/landing/ContactPopup'
import { ChatAssistant } from '@/components/landing/ChatAssistant'

export default function LandingPage() {
  const location = useLocation()

  // КРИТИЧЕСКИ ВАЖНО: Отключаем восстановление позиции скролла СРАЗУ
  // Это должно быть выполнено до любых других действий
  if (typeof window !== 'undefined' && 'scrollRestoration' in history) {
    history.scrollRestoration = 'manual'
  }

  // КРИТИЧЕСКИ ВАЖНО: Скроллим наверх СРАЗУ при монтировании компонента
  // Это должно произойти до рендеринга любых дочерних компонентов
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.replace('#', '')
    if (!hash) {
      // Мгновенный скролл наверх БЕЗ анимации
      window.scrollTo(0, 0)
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
    }
  }

  // При первой загрузке ВСЕГДА скроллим наверх, если нет hash
  useEffect(() => {
    const hash = window.location.hash.replace('#', '')
    
    // Функция для скролла наверх
    const scrollToTop = () => {
      window.scrollTo(0, 0)
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
    }

    // Сразу скроллим наверх, если нет hash
    if (!hash) {
      // Мгновенный скролл наверх СРАЗУ
      scrollToTop()
      
      // Множественные попытки для надежности
      const intervals: NodeJS.Timeout[] = []
      
      // Скролл через разные интервалы
      intervals.push(setTimeout(scrollToTop, 0))
      intervals.push(setTimeout(scrollToTop, 10))
      intervals.push(setTimeout(scrollToTop, 50))
      intervals.push(setTimeout(scrollToTop, 100))
      intervals.push(setTimeout(scrollToTop, 200))
      intervals.push(setTimeout(scrollToTop, 500))
      
      // Через requestAnimationFrame
      requestAnimationFrame(() => {
        scrollToTop()
        requestAnimationFrame(() => {
          scrollToTop()
        })
      })

      // При полной загрузке страницы
      const handleLoad = () => {
        scrollToTop()
      }
      
      if (document.readyState === 'complete') {
        scrollToTop()
      } else {
        window.addEventListener('load', handleLoad, { once: true })
      }

      // Также при изменении readyState
      const handleReadyStateChange = () => {
        if (document.readyState === 'complete') {
          scrollToTop()
        }
      }
      document.addEventListener('readystatechange', handleReadyStateChange)

      return () => {
        intervals.forEach(clearTimeout)
        window.removeEventListener('load', handleLoad)
        document.removeEventListener('readystatechange', handleReadyStateChange)
      }
    }
  }, [])

  // Обработка якорей при загрузке страницы или изменении hash
  useEffect(() => {
    const hash = window.location.hash.replace('#', '')
    
    if (hash) {
      // Только если есть hash, скроллим к секции
      setTimeout(() => {
        const element = document.getElementById(hash)
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' })
        }
      }, 100)
    } else {
      // Если hash удален или его нет, ВСЕГДА скроллим наверх
      const scrollToTop = () => {
        window.scrollTo(0, 0)
        document.documentElement.scrollTop = 0
        document.body.scrollTop = 0
      }
      
      scrollToTop()
      requestAnimationFrame(scrollToTop)
      setTimeout(scrollToTop, 0)
      setTimeout(scrollToTop, 100)
    }

    // Обрабатываем изменения hash
    const handleHashChange = () => {
      const currentHash = window.location.hash.replace('#', '')
      if (currentHash) {
        setTimeout(() => {
          const element = document.getElementById(currentHash)
          if (element) {
            element.scrollIntoView({ behavior: 'smooth' })
          }
        }, 100)
      } else {
        // Если hash удален, скроллим наверх
        window.scrollTo(0, 0)
        document.documentElement.scrollTop = 0
        document.body.scrollTop = 0
      }
    }

    window.addEventListener('hashchange', handleHashChange)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [location.hash])

  return (
    <div className="min-h-screen">
      <LandingNavigation />
      <main>
        <HeroSection />
        <HowItWorksSection />
        <WhySkillPassSection />
        <CoursesSection />
        <AboutSection />
        {/* <CTASection /> */}
      </main>
      <LandingFooter />
      <ContactPopup />
      <ChatAssistant />
    </div>
  )
}