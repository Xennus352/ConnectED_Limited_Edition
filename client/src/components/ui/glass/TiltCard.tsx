"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";

interface TiltCardProps extends React.HTMLAttributes<HTMLDivElement> {
  intensity?: number;
  lift?: number;
  glare?: boolean;
}

/**
 * Smooth 3D liquid-glass perspective card with pointer-following specular glare.
 * Keeps text sharp and layout stable (no scale/shift collisions) and disables on touch / reduced-motion.
 */
export const TiltCard = React.forwardRef<HTMLDivElement, TiltCardProps>(
  ({ children, className, intensity = 4.5, lift = 3, glare = true, ...props }, forwardedRef) => {
    const localRef = React.useRef<HTMLDivElement | null>(null);
    const [enabled, setEnabled] = React.useState(false);

    const px = useMotionValue(0.5);
    const py = useMotionValue(0.5);
    const glareOpacity = useMotionValue(0);

    const spring = { stiffness: 260, damping: 26, mass: 0.6 };
    const rotateX = useSpring(useTransform(py, [0, 1], [intensity, -intensity]), spring);
    const rotateY = useSpring(useTransform(px, [0, 1], [-intensity, intensity]), spring);
    const translateY = useSpring(0, spring);
    const smoothOpacity = useSpring(glareOpacity, { stiffness: 240, damping: 28 });

    const glareX = useTransform(px, (v) => `${v * 100}%`);
    const glareY = useTransform(py, (v) => `${v * 100}%`);
    const glareBackground = useTransform(
      [glareX, glareY],
      ([x, y]) =>
        `radial-gradient(320px circle at ${x} ${y}, rgba(255,255,255,0.28), rgba(255,255,255,0.06) 40%, transparent 65%)`
    );

    React.useEffect(() => {
      const fine = window.matchMedia("(pointer: fine)").matches;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setEnabled(fine && !reduced);
    }, []);

    const setRef = (node: HTMLDivElement | null) => {
      localRef.current = node;
      if (typeof forwardedRef === "function") forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled || !localRef.current) return;
      const rect = localRef.current.getBoundingClientRect();
      px.set((e.clientX - rect.left) / rect.width);
      py.set((e.clientY - rect.top) / rect.height);
    };

    const onPointerEnter = () => {
      if (!enabled) return;
      translateY.set(-lift);
      glareOpacity.set(1);
    };

    const onPointerLeave = () => {
      if (!enabled) return;
      px.set(0.5);
      py.set(0.5);
      translateY.set(0);
      glareOpacity.set(0);
    };

    return (
      <div
        ref={setRef}
        style={{ perspective: 900 }}
        className={cn("relative", className)}
        onPointerMove={onPointerMove}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        {...props}
      >
        <motion.div
          style={enabled ? { rotateX, rotateY, y: translateY } : undefined}
          className="relative h-full w-full will-change-transform"
        >
          {children}
          {glare && enabled && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[22px]"
              style={{
                background: glareBackground,
                opacity: smoothOpacity,
              }}
            />
          )}
        </motion.div>
      </div>
    );
  }
);

TiltCard.displayName = "TiltCard";

export default TiltCard;
