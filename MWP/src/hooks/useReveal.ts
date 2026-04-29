import { useEffect } from "react";

const prefers_reduced_motion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useReveal() {
  useEffect(() => {
    if (prefers_reduced_motion()) {
      // Если пользователь предпочитает меньше анимаций, просто показываем всё
      document.querySelectorAll("[data-animate]").forEach((el) => {
        el.classList.add("is-inview");
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Добавляем класс для анимации
            entry.target.classList.add("is-inview");
            // ВАЖНО: unobserve остановляет наблюдение, поэтому класс остаётся навсегда
            observer.unobserve(entry.target);
          }
        });
      },
      { 
        threshold: 0.15,
        rootMargin: "0px 0px -50px 0px"
      }
    );

    // Наблюдаем все элементы с data-animate атрибутом
    const elements = document.querySelectorAll("[data-animate]");
    elements.forEach((el) => observer.observe(el));
    
    return () => observer.disconnect();
  }, []);
}















