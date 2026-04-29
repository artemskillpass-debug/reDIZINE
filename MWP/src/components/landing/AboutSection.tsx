import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Building2,
  Target,
  Users,
  Award,
  Lightbulb,
  Shield,
} from "lucide-react";
import Button from "@/shared/ui/Button";
import { useReveal } from "@/hooks/useReveal";
import { useTranslation } from "react-i18next";
import LogoLoop, { LogoItem } from '@/components/landing/LogoLoop'

type AboutItem = {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  description: string;
};

const AUTO_PLAY_DELAY = 3000; // секунды между слайдами

export function AboutSection() {
  useReveal();
  const { t } = useTranslation();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  // Формируем данные с переводами
  const aboutData: AboutItem[] = useMemo(() => [
    {
      icon: Target,
      title: t('landing.about.items.item1.title'),
      description: t('landing.about.items.item1.description'),
    },
    {
      icon: Users,
      title: t('landing.about.items.item2.title'),
      description: t('landing.about.items.item2.description'),
    },
    {
      icon: Award,
      title: t('landing.about.items.item3.title'),
      description: t('landing.about.items.item3.description'),
    },
    {
      icon: Lightbulb,
      title: t('landing.about.items.item4.title'),
      description: t('landing.about.items.item4.description'),
    },
    {
      icon: Shield,
      title: t('landing.about.items.item5.title'),
      description: t('landing.about.items.item5.description'),
    },
  ], [t]);

  const goToPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + aboutData.length) % aboutData.length);
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev + 1) % aboutData.length);
  };

  // Автопрокрутка слайдов
  useEffect(() => {
    if (isHovered) return; // если мышка над карточкой — не листаем

    const timerId = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % aboutData.length);
    }, AUTO_PLAY_DELAY);

    return () => {
      clearInterval(timerId);
    };
  }, [isHovered]);

  const CurrentIcon = aboutData[currentIndex].icon;

  // ⚠️ ВРЕМЕННО отключаем реальные логотипы
// const companyLogos: LogoItem[] = [
//   { src: '/assets/logos/company1.png', alt: 'Компания 1' },
//   { src: '/assets/logos/company2.png', alt: 'Компания 2' },
//   { src: '/assets/logos/company3.png', alt: 'Компания 3' },
//   { src: '/assets/logos/company4.png', alt: 'Компания 4' },
// ];

// ✅ Временные демо-логотипы через lucide-react
const companyLogos: LogoItem[] = [
  { node: <Building2 size={36} />, alt: 'Demo Logo 1' },
  { node: <Users size={36} />, alt: 'Demo Logo 2' },
  { node: <Shield size={36} />, alt: 'Demo Logo 3' },
  { node: <Award size={36} />, alt: 'Demo Logo 4' },
];


  return (
    <section
      id="about"
      className="pt-20 md:pt-28 pb-48 md:pb-76 relative overflow-hidden"
    >
      {/* Background decorations */}
      <div className="absolute inset-0 opacity-5">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
            backgroundSize: "60px 60px",
          }}
        />
      </div>
      <div className="absolute -left-40 top-20 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
      <div className="absolute -right-40 bottom-20 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />

      <div className="container relative mx-auto px-4 sm:px-6 lg:px-8">
        {/* Заголовок секции */}
        <div
          data-animate="fade-up"
          className="text-center max-w-3xl mx-auto mb-16 md:mb-20"
        >
          <h2 className="font-bold text-3xl md:text-4xl lg:text-5xl mb-4 text-neutral dark:text-white">
            {t('landing.about.title')}
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            {t('landing.about.subtitle')}
          </p>
        </div>

        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          {/* Left side - Static info */}
          <motion.div
            data-animate="fade-up"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
          >
            {/* Иконка компании */}
            <div className="mb-4 flex items-end gap-0">
              <img 
                src="/assets/generated_images/Logo.png" 
                alt="SkillPass" 
                className="h-16 w-16 md:h-20 md:w-20 object-contain"
              />
              <span className="inline-block rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
                {t('landing.about.badge')}
              </span>
            </div>

            <h3 className="mb-6 font-bold text-2xl md:text-3xl lg:text-4xl tracking-tight text-neutral dark:text-white">
              {t('landing.about.heading')}
              <span className="text-primary"> {t('landing.about.headingHighlight')}</span>
            </h3>

            <p className="mb-8 text-lg leading-relaxed text-gray-600 dark:text-gray-400">
              {t('landing.about.description')}
            </p>

            {/* Цифры эффективности */}
            <div className="flex flex-col sm:flex-row flex-wrap gap-6 sm:gap-6">
              <div className="text-center flex-1 min-w-0">
                <div className="text-3xl font-bold text-primary whitespace-nowrap">70%</div>
                <div className="text-sm text-gray-600 dark:text-gray-400 break-words">
                  {t('landing.about.stats.hrTime')}
                </div>
              </div>

              <div className="text-center flex-1 min-w-0">
                <div className="text-3xl font-bold text-primary whitespace-nowrap">100%</div>
                <div className="text-sm text-gray-600 dark:text-gray-400 break-words">
                  {t('landing.about.stats.control')}
                </div>
              </div>

              <div className="text-center flex-1 min-w-0">
                <div className="text-3xl font-bold text-primary whitespace-nowrap">24/7</div>
                <div className="text-sm text-gray-600 dark:text-gray-400 break-words">
                  {t('landing.about.stats.access')}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right side - Dynamic card with autoplay */}
          <motion.div
            data-animate="fade-up"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            viewport={{ once: true }}
            className="relative"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <div className="relative overflow-hidden rounded-3xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 shadow-soft md:p-10 transition-all duration-300 ease-out transform hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] hover:shadow-blue-500/50 dark:hover:shadow-[0_0_40px_rgba(59,130,246,0.6)]">
              {/* Card background gradient */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5" />

              <div className="relative z-10 min-h-[280px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentIndex}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.35, ease: "easeInOut" }}
                  >
                    <div className="mb-6 inline-flex items-center justify-center rounded-xl bg-primary/10 p-4">
                      <CurrentIcon className="h-10 w-10 text-primary" />
                    </div>

                    <h3 className="mb-2 font-semibold text-2xl text-neutral dark:text-white md:text-3xl">
                      {aboutData[currentIndex].title}
                    </h3>

                    {/* <p className="mb-2 text-xs text-gray-500 dark:text-gray-500">
                      {currentIndex + 1} / {aboutData.length}
                    </p> */}

                    <p className="text-lg leading-relaxed text-gray-600 dark:text-gray-400">
                      {aboutData[currentIndex].description}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Navigation inside card */}
              <div className="relative z-10 mt-8 flex items-center justify-between border-t border-gray-200 dark:border-gray-700 pt-6">
                <div className="flex gap-3">
                  {aboutData.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentIndex(index)}
                      className={`h-2.5 w-2.5 rounded-full transition-all duration-300 ${
                        index === currentIndex
                          ? "bg-primary shadow-[0_0_8px_hsl(43,96%,56%)]"
                          : "bg-gray-400 dark:bg-gray-600 hover:bg-gray-500 dark:hover:bg-gray-500"
                      }`}
                      aria-label={`Перейти к слайду ${index + 1}`}
                    />
                  ))}
                </div>

                <div className="flex gap-2">
                  {/* Кнопки для переключения слайдов */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToPrev}
                    className="h-10 w-10 rounded-full p-0 border-gray-300 dark:border-gray-600 hover:border-primary hover:bg-primary/10 transition-all duration-300"
                    aria-label="Предыдущий слайд"
                  >
                    <ChevronLeft className="h-5 w-5 text-primary" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToNext}
                    className="h-10 w-10 rounded-full p-0 border-gray-300 dark:border-gray-600 hover:border-primary hover:bg-primary/10 transition-all duration-300"
                    aria-label="Следующий слайд"
                  >
                    <ChevronRight className="h-5 w-5 text-primary" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Decorative elements */}
            <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-primary/20 blur-2xl" />
            <div className="absolute -bottom-4 -left-4 h-32 w-32 rounded-full bg-accent/20 blur-2xl" />
          </motion.div>
        </div>
      </div>

      <div className="mt-12">
        <LogoLoop
          logos={companyLogos}
          speed={90}          // скорость
          hoverSpeed={0}    // скорость при наведении
          direction="left"   // можно "right"
          logoHeight={36}    // высота логотипов
          gap={48}           // расстояние между ними
          pauseOnHover       // при наведении — пауза
          fadeOut            // мягкое скрытие по краям
          className="bg-[#050816]/90 rounded-2xl border border-white/10"
        />
      </div>

    </section>
  );
}
