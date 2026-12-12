"use client";

import * as React from "react";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import type { TUser } from "@/interfaces/user";

interface BlobNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  speed: number;
  depth: number; // 0.5..1.4 for 3D parallax & specular sheen
  colorIndex: number;
}

const ROLE_PALETTES: Record<
  string,
  { light: [string, string, string, string]; dark: [string, string, string, string] }
> = {
  admin: {
    light: ["#22d3ee", "#14b8a6", "#60a5fa", "#a7f3d0"],
    dark: ["#0891b2", "#0d9488", "#3b82f6", "#34d399"],
  },
  "super-admin": {
    light: ["#22d3ee", "#14b8a6", "#60a5fa", "#a7f3d0"],
    dark: ["#0891b2", "#0d9488", "#3b82f6", "#34d399"],
  },
  teacher: {
    light: ["#38bdf8", "#2dd4bf", "#818cf8", "#bae6fd"],
    dark: ["#0284c7", "#0d9488", "#6366f1", "#38bdf8"],
  },
  student: {
    light: ["#38bdf8", "#a78bfa", "#2dd4bf", "#c4b5fd"],
    dark: ["#0ea5e9", "#8b5cf6", "#14b8a6", "#60a5fa"],
  },
  parent: {
    light: ["#2dd4bf", "#fbbf24", "#60a5fa", "#fbcfe8"],
    dark: ["#0d9488", "#f59e0b", "#3b82f6", "#ec4899"],
  },
  driver: {
    light: ["#34d399", "#22d3ee", "#38bdf8", "#a7f3d0"],
    dark: ["#10b981", "#06b6d4", "#0284c7", "#34d399"],
  },
};

/**
 * Full-bleed 3D Fluid Liquid Canvas + SVG Refraction Layer.
 *
 * Inspired by HyperOS 4 & iOS 18 Liquid Glass:
 * - Renders volumetric 3D-shaded liquid droplets, caustic ribbons, and specular highlights on HTML5 Canvas
 * - Reacts smoothly to pointer movement with depth parallax
 * - Includes an SVG liquid filter & caustic wave overlay so the liquid looks crisp, organic, and distinct
 * - Automatically adapts palette per user role and light/dark theme, and pauses cleanly for prefers-reduced-motion
 */
export const LiquidBackground: React.FC<{ className?: string; forcePalette?: string }> = ({
  className,
  forcePalette,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const user = useAuthUser<TUser>() as TUser | null;
  const roleKey = (forcePalette || user?.role || "admin").toLowerCase();

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75);

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const baseSize = Math.min(width, height);
    const blobCount = isMobile ? 5 : 7;
    const blobs: BlobNode[] = Array.from({ length: blobCount }, (_, i) => ({
      x: ((i + 0.5) / blobCount) * width + (Math.sin(i * 2.1) * width) * 0.14,
      y: ((i % 3) * 0.34 + 0.18) * height,
      vx: (i % 2 === 0 ? 1 : -1) * (0.22 + (i % 3) * 0.12),
      vy: (i % 3 === 0 ? 1 : -1) * (0.18 + (i % 2) * 0.12),
      radius: Math.max(130, baseSize * (0.2 + (i % 3) * 0.085)),
      phase: i * 1.35,
      speed: 0.00055 + (i % 4) * 0.00018,
      depth: 0.6 + (i % 4) * 0.25,
      colorIndex: i % 4,
    }));

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.ty = (e.clientY / Math.max(1, height) - 0.5) * 2;
    };
    if (!reducedMotion && !isMobile) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }
    window.addEventListener("resize", resize);

    let rafId = 0;

    const drawLiquidBlob = (
      cx: number,
      cy: number,
      r: number,
      phase: number,
      color: string,
      isDark: boolean
    ) => {
      // Organic morphing liquid contour using 8 harmonic control points
      const points = 10;
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const wobble =
          1 +
          0.11 * Math.sin(angle * 2 + phase) +
          0.07 * Math.cos(angle * 3 - phase * 1.3) +
          0.04 * Math.sin(angle * 4 + phase * 0.7);
        pts.push({
          x: cx + Math.cos(angle) * r * wobble,
          y: cy + Math.sin(angle) * r * wobble,
        });
      }

      ctx.beginPath();
      for (let i = 0; i < points; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % points];
        const mx = (p0.x + p1.x) * 0.5;
        const my = (p0.y + p1.y) * 0.5;
        if (i === 0) {
          const prev = pts[points - 1];
          ctx.moveTo((prev.x + p0.x) * 0.5, (prev.y + p0.y) * 0.5);
        }
        ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
      }
      ctx.closePath();

      // 3D volumetric radial lighting inside each liquid body
      const grad = ctx.createRadialGradient(
        cx - r * 0.28,
        cy - r * 0.3,
        r * 0.06,
        cx,
        cy,
        r * 1.15
      );
      if (isDark) {
        grad.addColorStop(0, `${color}99`);
        grad.addColorStop(0.45, `${color}48`);
        grad.addColorStop(0.82, `${color}16`);
        grad.addColorStop(1, `${color}00`);
      } else {
        grad.addColorStop(0, `${color}88`);
        grad.addColorStop(0.48, `${color}44`);
        grad.addColorStop(0.84, `${color}14`);
        grad.addColorStop(1, `${color}00`);
      }

      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle 3D specular highlight crescent (HyperOS / iOS 18 glossy droplet sheen)
      const spec = ctx.createRadialGradient(
        cx - r * 0.32,
        cy - r * 0.34,
        1,
        cx - r * 0.26,
        cy - r * 0.28,
        r * 0.44
      );
      spec.addColorStop(0, isDark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.68)");
      spec.addColorStop(0.55, isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.16)");
      spec.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = spec;
      ctx.fill();
    };

    const drawLiquidRibbon = (t: number, colors: string[], isDark: boolean) => {
      // Flowing silk-liquid ribbon wave across viewport
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
      for (let layer = 0; layer < 2; layer++) {
        ctx.beginPath();
        const baseY = height * (layer === 0 ? 0.28 : 0.74);
        const amp = Math.min(90, height * 0.09) * (layer === 0 ? 1 : 0.85);
        ctx.moveTo(-40, baseY);
        const steps = 8;
        for (let i = 0; i <= steps; i++) {
          const x = (i / steps) * (width + 80) - 40;
          const y =
            baseY +
            Math.sin(i * 0.9 + t * (0.00055 + layer * 0.0002) + layer * 2) * amp +
            Math.cos(i * 0.45 - t * 0.00035) * (amp * 0.45);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width + 40, height + 40);
        ctx.lineTo(-40, height + 40);
        ctx.closePath();

        const ribbonGrad = ctx.createLinearGradient(0, baseY - amp, width, baseY + amp * 2);
        const c1 = colors[layer];
        const c2 = colors[(layer + 2) % 4];
        ribbonGrad.addColorStop(0, isDark ? `${c1}14` : `${c1}18`);
        ribbonGrad.addColorStop(0.5, isDark ? `${c2}1c` : `${c2}22`);
        ribbonGrad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = ribbonGrad;
        ctx.fill();
      }
      ctx.restore();
    };

    const render = (time: number) => {
      const isDark = document.documentElement.classList.contains("dark");
      const palette = ROLE_PALETTES[roleKey] ?? ROLE_PALETTES.admin;
      const colors = isDark ? palette.dark : palette.light;

      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      ctx.clearRect(0, 0, width, height);

      // Soft flowing liquid ribbons
      drawLiquidRibbon(time, colors, isDark);

      // Volumetric 3D liquid droplets
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "lighter" : "source-over";
      for (const b of blobs) {
        if (!reducedMotion) {
          b.x += b.vx;
          b.y += b.vy;
          b.phase += b.speed * 16.6;

          const pad = b.radius * 0.65;
          if (b.x < -pad) b.vx = Math.abs(b.vx);
          if (b.x > width + pad) b.vx = -Math.abs(b.vx);
          if (b.y < -pad) b.vy = Math.abs(b.vy);
          if (b.y > height + pad) b.vy = -Math.abs(b.vy);
        }

        const px = b.x + pointer.x * 28 * b.depth;
        const py = b.y + pointer.y * 22 * b.depth;
        drawLiquidBlob(px, py, b.radius, b.phase, colors[b.colorIndex], isDark);
      }
      ctx.restore();

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [roleKey]);

  return (
    <div
      aria-hidden="true"
      className={[
        "liquid-3d-stage pointer-events-none fixed inset-0 -z-10 overflow-hidden",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Hidden SVG filter defs for optical liquid glass & gooey highlights */}
      <svg className="absolute h-0 w-0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="connected-liquid-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
          <linearGradient id="connected-liquid-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="hsl(var(--accent-primary))" stopOpacity="0.65" />
            <stop offset="50%" stopColor="hsl(var(--accent-secondary))" stopOpacity="0.35" />
            <stop offset="100%" stopColor="hsl(var(--accent-tertiary))" stopOpacity="0.6" />
          </linearGradient>
        </defs>
      </svg>

      {/* Base atmospheric gradient */}
      <div className="liquid-3d-stage__base" />

      {/* 60fps HTML5 3D Fluid Liquid Canvas */}
      <canvas ref={canvasRef} className="liquid-3d-stage__canvas" />

      {/* Crisp SVG caustic wave threads for distinct liquid depth */}
      <svg
        className="liquid-3d-stage__waves"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
      >
        <path
          className="liquid-wave-path liquid-wave-path--one"
          d="M-60,260 C240,140 480,390 780,260 C1060,140 1260,340 1500,220"
          fill="none"
          stroke="url(#connected-liquid-stroke)"
          strokeWidth="1.5"
        />
        <path
          className="liquid-wave-path liquid-wave-path--two"
          d="M-60,640 C280,520 560,760 880,620 C1140,510 1320,690 1500,590"
          fill="none"
          stroke="url(#connected-liquid-stroke)"
          strokeWidth="1.25"
        />
      </svg>
    </div>
  );
};

export default LiquidBackground;
