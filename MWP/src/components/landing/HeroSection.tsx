import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import Badge from '@/shared/ui/Badge'
import { useReveal } from '@/hooks/useReveal'
import TextScroll from '@/components/landing/TextScroll'

// Изображение hero секции
const heroImage = '/assets/generated_images/Hero.png'

export function HeroSection() {
  useReveal()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const handleRequestAccess = () => {
    navigate('/access-request')
  }

  const handleOpenPitch = () => {
    navigate('/pitch')
  }

  return (
    <section
      id="hero"
      className="relative min-h-[600px] md:min-h-[700px] flex flex-col items-stretch overflow-hidden"
    >
      {/* Фон */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: `url(${heroImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/95 via-white/90 to-white/80 dark:from-gray-900/95 dark:via-gray-900/90 dark:to-gray-900/80" />
        <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent dark:from-gray-900 dark:via-transparent dark:to-transparent" />
      </div>

      {/* Контент Hero */}
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-24 pb-32 sm:pb-20 md:pb-24 flex-1 flex items-center">
        <div className="max-w-4xl mx-auto text-center">
          <div data-animate="zoom-in" className="mb-6 inline-block">
            <Badge
              variant="info"
              className="backdrop-blur-sm bg-white/50 dark:bg-gray-800/50"
              data-testid="badge-trusted"
            >
              {/* Доверяют 500+ компаний */}
            </Badge>
          </div>

          <h1
            data-animate="fade-up"
            className="font-bold text-4xl sm:text-5xl md:text-6xl lg:text-7xl leading-tight mb-6 text-neutral dark:text-white"
          >
            {t('landing.hero.title')}
            <span className="block text-primary mt-2">
              {t('landing.hero.titleConfidence')}
            </span>
          </h1>

          <p
            data-animate="fade-up"
            className="text-lg md:text-xl text-gray-600 dark:text-gray-400 mb-8 max-w-2xl mx-auto leading-relaxed"
          >
            {t('landing.hero.subtitle')}
          </p>

          <div
            data-animate="fade-up"
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Button
              size="lg"
              className="w-full sm:w-auto text-base px-8 backdrop-blur-md"
              onClick={handleRequestAccess}
              data-testid="button-hero-request-access"
            >
              {t('landing.hero.ctaPrimary')}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto text-base px-8 backdrop-blur-md bg-white/50 dark:bg-gray-800/50 border-gray-300 dark:border-gray-400 text-gray-700 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700/80"
              onClick={handleOpenPitch}
              data-testid="button-hero-presentation"
            >
              {t('landing.hero.ctaSecondary')}
            </Button>
          </div>

          <p
            data-animate="fade-up"
            className="text-sm text-gray-600 dark:text-gray-400 mt-8"
          >
            {t('landing.hero.footer')}
          </p>
        </div>
      </div>

      {/* Две бегущие строки под Hero */}
      <div className="relative z-10">
        <TextScroll
          text={t('test.textscroll.text1')}
        />
        <TextScroll
          reverse
          text={t('test.textscroll.text1')}
        />
      </div>
    </section>
  )
}
