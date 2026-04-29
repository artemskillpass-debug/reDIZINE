// src/components/TextScroll.tsx
import React, { useRef, useLayoutEffect, useState } from "react";
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useMotionValue,
  useVelocity,
  useAnimationFrame,
} from "motion/react";

type TextScrollProps = {
  text: string;
  reverse?: boolean;
  className?: string;
};

function useElementWidth<T extends HTMLElement>(
  ref: React.RefObject<T | null>
): number {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const update = () => {
      if (ref.current) setWidth(ref.current.offsetWidth);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [ref]);

  return width;
}

const TextScroll: React.FC<TextScrollProps> = ({
  text,
  reverse = false,
  className = "",
}) => {
  // 👉 скорость и «длина» строки
  const BASE_VELOCITY = 150;
  const NUM_COPIES = 12; // больше — плотнее и длиннее лента
  const DAMPING = 40;
  const STIFFNESS = 300;

  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: DAMPING,
    stiffness: STIFFNESS,
  });

  const velocityFactor = useTransform(
    smoothVelocity,
    [0, 1000],
    [0, 5],
    { clamp: false }
  );

  const spanRef = useRef<HTMLSpanElement | null>(null);
  const copyWidth = useElementWidth(spanRef);

  function wrap(min: number, max: number, v: number): number {
    const range = max - min;
    const mod = (((v - min) % range) + range) % range;
    return mod + min;
  }

  const x = useTransform(baseX, (v) => {
    if (!copyWidth) return "0px";
    return `${wrap(-copyWidth, 0, v)}px`;
  });

  const directionFactor = useRef(1);

  useAnimationFrame((_, delta) => {
    let moveBy =
      directionFactor.current *
      (reverse ? -BASE_VELOCITY : BASE_VELOCITY) *
      (delta / 1000);

    if (velocityFactor.get() < 0) {
      directionFactor.current = -1;
    } else if (velocityFactor.get() > 0) {
      directionFactor.current = 1;
    }

    moveBy += directionFactor.current * moveBy * velocityFactor.get();
    baseX.set(baseX.get() + moveBy);
  });

  const items = Array.from({ length: NUM_COPIES }, (_, i) => (
    <span
      key={i}
      ref={i === 0 ? spanRef : null}
      // 👉 расстояние между повторами текста по горизонтали
      className="flex-shrink-0 px-12"
    >
      {text}
    </span>
  ));

  return (
    <div
      className={`
        relative w-full overflow-hidden
        bg-[#050816]/90 backdrop-blur-sm
        ${className}
      `}
    >
      <motion.div
        // 👉 размер БЛОКА по высоте = py-6
        // 👉 размер ТЕКСТА = text-3xl / md:text-5xl / lg:text-6xl
        className="flex whitespace-nowrap py-6 text-2xl md:text-5xl lg:text-5xl font-semibold text-blue-900"
        style={{ x }}
      >
        {items}
      </motion.div>
    </div>
  );
};

export default TextScroll;


