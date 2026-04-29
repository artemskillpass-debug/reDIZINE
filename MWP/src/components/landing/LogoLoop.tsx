// src/components/LogoLoop.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";

export type LogoItem =
  | {
      /** Вариант: логотип изображением */
      src: string;
      alt?: string;
      href?: string;
      title?: string;
    }
  | {
      /** Вариант: логотип как React-иконка */
      node: React.ReactNode;
      alt?: string;
      href?: string;
      title?: string;
    };

interface LogoLoopProps {
  logos: LogoItem[];
  /** скорость в пикселях в секунду (по умолчанию 80) */
  speed?: number;
  /** направление движения (по умолчанию "left") */
  direction?: "left" | "right";
  /** высота логотипа в px (по умолчанию 32) */
  logoHeight?: number;
  /** расстояние между логотипами в px (по умолчанию 40) */
  gap?: number;
  /** остановка / замедление при наведении (по умолчанию true = пауза) */
  pauseOnHover?: boolean;
  /** скорость при наведении (если нужно не останавливать, а замедлять) */
  hoverSpeed?: number;
  /** затемнение по краям */
  fadeOut?: boolean;
  className?: string;
}

const SMOOTH_TAU = 0.25; // отвечает за плавность смены скорости

const LogoLoop: React.FC<LogoLoopProps> = ({
  logos,
  speed = 80,
  direction = "left",
  logoHeight = 32,
  gap = 40,
  pauseOnHover = true,
  hoverSpeed,
  fadeOut = true,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const seqRef = useRef<HTMLUListElement | null>(null);

  const [seqWidth, setSeqWidth] = useState(0);
  const [copyCount, setCopyCount] = useState(3);
  const [isHovered, setIsHovered] = useState(false);

  // ВАЖНО: смещение, скорость и последний timestamp храним в ref,
  // чтобы они не сбрасывались при каждом ховере / ререндере.
  const offsetRef = useRef(0);
  const velocityRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);

  // --- измеряем ширину одной последовательности логотипов и считаем,
  // сколько копий нужно, чтобы полоса бесконечно крутилась без дырок
  useEffect(() => {
    const updateDimensions = () => {
      const containerWidth = containerRef.current?.clientWidth ?? 0;
      const seqRect = seqRef.current?.getBoundingClientRect();
      const sequenceWidth = seqRect?.width ?? 0;

      if (!containerWidth || !sequenceWidth) return;

      setSeqWidth(Math.ceil(sequenceWidth));

      const copiesNeeded = Math.ceil(containerWidth / sequenceWidth) + 2;
      setCopyCount(Math.max(2, copiesNeeded));
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);

    // пересчитываем, когда догружаются картинки
    const images = seqRef.current?.querySelectorAll("img") ?? [];
    images.forEach((img) => {
      const htmlImg = img as HTMLImageElement;
      if (!htmlImg.complete) {
        htmlImg.addEventListener("load", updateDimensions, { once: true });
        htmlImg.addEventListener("error", updateDimensions, { once: true });
      }
    });

    return () => {
      window.removeEventListener("resize", updateDimensions);
      images.forEach((img) => {
        img.removeEventListener("load", updateDimensions);
        img.removeEventListener("error", updateDimensions);
      });
    };
  }, [logos, gap, logoHeight]);

  const effectiveHoverSpeed = useMemo(() => {
    if (hoverSpeed !== undefined) return hoverSpeed;
    if (pauseOnHover) return 0;
    return undefined; // значит, при hover ничего не меняем
  }, [hoverSpeed, pauseOnHover]);

  // --- основной анимационный цикл
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !seqWidth) return;

    const baseSpeed = Math.abs(speed);
    const directionMultiplier = direction === "left" ? 1 : -1;
    const baseTargetVelocity = directionMultiplier * baseSpeed;

    let rafId: number | null = null;

    const animate = (ts: number) => {
      if (lastTsRef.current == null) {
        lastTsRef.current = ts;
      }
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;

      const target =
        isHovered && effectiveHoverSpeed !== undefined
          ? directionMultiplier * effectiveHoverSpeed // 0 → пауза
          : baseTargetVelocity;

      // плавное приближение текущей скорости к целевой
      const easingFactor = 1 - Math.exp(-dt / SMOOTH_TAU);
      velocityRef.current += (target - velocityRef.current) * easingFactor;

      let nextOffset = offsetRef.current + velocityRef.current * dt;
      // зацикливаем по ширине одной последовательности
      nextOffset = ((nextOffset % seqWidth) + seqWidth) % seqWidth;
      offsetRef.current = nextOffset;

      track.style.transform = `translate3d(${-nextOffset}px, 0, 0)`;

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
      // сбрасываем только время, чтобы при новом запуске dt был корректным,
      // но offset и velocity остаются — позиция не прыгает.
      lastTsRef.current = null;
    };
  }, [seqWidth, speed, direction, isHovered, effectiveHoverSpeed]);

  const handleMouseEnter = () => {
    if (effectiveHoverSpeed !== undefined) setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (effectiveHoverSpeed !== undefined) setIsHovered(false);
  };

  // генерируем копии списка логотипов
  const logoLists = useMemo(
    () =>
      Array.from({ length: copyCount }, (_, copyIndex) => (
        <ul
          key={copyIndex}
          ref={copyIndex === 0 ? seqRef : undefined}
          className="flex items-center"
          aria-hidden={copyIndex > 0}
        >
          {logos.map((logo, index) => {
            let content: React.ReactNode;

            /* Менять цвет текста на белый/синий */
            if ("node" in logo) {
              content = (
                <span
                  className="
          inline-flex items-center justify-center text-blue-900
          transition-transform duration-300 ease-out
          group-hover:scale-110
        "
                  style={{ height: logoHeight }}
                >
                  {logo.node}
                </span>
              );
            } else {
              content = (
                <img
                  src={logo.src}
                  alt={logo.alt}
                  style={{ height: logoHeight }}
                  className="
          w-auto object-contain pointer-events-none select-none opacity-80
          transition-transform duration-300 ease-out
          group-hover:scale-110
        "
                  loading="lazy"
                />
              );
            }

            const wrapped = logo.href ? (
              <a
                href={logo.href}
                target="_blank"
                rel="noreferrer"
                className="
        inline-flex items-center
        opacity-80 hover:opacity-100
        transition-opacity
        group
      "
              >
                {content}
              </a>
            ) : (
              <span className="group inline-flex items-center">{content}</span>
            );

            return (
              <li
                key={`${copyIndex}-${index}`}
                className="flex items-center justify-center group"
                style={{ marginRight: gap }}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              >
                {wrapped}
              </li>
            );
          })}
        </ul>
      )),
    [copyCount, logos, gap, logoHeight, effectiveHoverSpeed]
  );

  return (
    <div
      ref={containerRef}
      className={`
        relative w-full overflow-hidden
        ${className}
      `}
    >
      {fadeOut && (
        <>
          {/* лево */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#050816] via-[#050816]/60 to-transparent z-10" />
          {/* право */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#050816] via-[#050816]/60 to-transparent z-10" />
        </>
      )}

      <div
        ref={trackRef}
        className="flex will-change-transform"
        style={{ padding: "24px 0" }} // высота блока
      >
        {logoLists}
      </div>
    </div>
  );
};

export default LogoLoop;
