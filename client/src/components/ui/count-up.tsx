"use client";

import React, { useLayoutEffect, useRef } from "react";
import gsap from "gsap";

const isReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

interface CountUpProps {
  value: number;
  duration?: number;
}

const CountUp: React.FC<CountUpProps> = ({ value, duration = 0.9 }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (isReducedMotion()) {
      el.textContent = String(value);
      return;
    }
    const state = { n: 0 };
    const tween = gsap.to(state, {
      n: value,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        if (el) el.textContent = String(Math.round(state.n));
      },
    });
    return () => void tween.kill();
  }, [value, duration]);

  return <span ref={ref}>0</span>;
};

export default CountUp;
