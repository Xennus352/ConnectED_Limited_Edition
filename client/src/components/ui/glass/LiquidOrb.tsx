"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * 3D Animated Liquid-Glass School Community Emblem for ConnectED.
 *
 * Depicts a translucent 3D graduation cap hovering above an illuminated open book,
 * encircled by 5 glowing orbital connection nodes representing Students, Teachers,
 * Parents, Drivers, and School Admins.
 */
export const LiquidOrb: React.FC<{ className?: string }> = ({ className }) => {
  const uid = React.useId().replace(/:/g, "");

  return (
    <div
      aria-hidden="true"
      className={cn(
        "liquid-3d-orb pointer-events-none select-none relative size-32 sm:size-40 shrink-0",
        className
      )}
    >
      <svg viewBox="0 0 220 220" className="h-full w-full overflow-visible">
        <defs>
          <radialGradient id={`halo-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="hsl(var(--accent-primary))" stopOpacity="0.34" />
            <stop offset="55%" stopColor="hsl(var(--accent-secondary))" stopOpacity="0.16" />
            <stop offset="100%" stopColor="hsl(var(--accent-tertiary))" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`cap-top-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
            <stop offset="35%" stopColor="#2dd4bf" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.92" />
          </linearGradient>

          <linearGradient id={`cap-base-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.88" />
          </linearGradient>

          <linearGradient id={`book-left-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.82" />
          </linearGradient>

          <linearGradient id={`book-right-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#99f6e4" stopOpacity="0.78" />
          </linearGradient>

          <linearGradient id={`orbit-ring-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.7" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.7" />
          </linearGradient>

          <filter id={`soft-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Soft volumetric liquid aura */}
        <circle cx="110" cy="112" r="88" fill={`url(#halo-${uid})`} />

        {/* Rotating orbital connection ring (5 school roles connected) */}
        <g className="liquid-orb-halo">
          <ellipse
            cx="110"
            cy="112"
            rx="84"
            ry="58"
            transform="rotate(-18 110 112)"
            fill="none"
            stroke={`url(#orbit-ring-${uid})`}
            strokeWidth="1.6"
            strokeDasharray="6 5"
          />
          {/* 5 Role Connection Nodes (Admin, Teacher, Student, Parent, Driver) */}
          <circle cx="188" cy="86" r="6" fill="#14b8a6" stroke="#ffffff" strokeWidth="2" filter={`url(#soft-glow-${uid})`} />
          <circle cx="34" cy="136" r="5.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" filter={`url(#soft-glow-${uid})`} />
          <circle cx="152" cy="158" r="5" fill="#8b5cf6" stroke="#ffffff" strokeWidth="2" />
          <circle cx="68" cy="64" r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />
          <circle cx="118" cy="54" r="4.5" fill="#10b981" stroke="#ffffff" strokeWidth="1.8" />
        </g>

        {/* Floating 3D Open Book Base */}
        <g className="liquid-orb-core-svg">
          {/* Book shadow */}
          <ellipse cx="110" cy="160" rx="52" ry="12" fill="#0f172a" fillOpacity="0.12" />

          {/* Left Page */}
          <path
            d="M110,148 L60,136 C56,135 54,131 55,127 L64,104 C65,101 69,100 72,101 L110,113 Z"
            fill={`url(#book-left-${uid})`}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          {/* Right Page */}
          <path
            d="M110,148 L160,136 C164,135 166,131 165,127 L156,104 C155,101 151,100 148,101 L110,113 Z"
            fill={`url(#book-right-${uid})`}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          {/* Book spine highlight */}
          <line x1="110" y1="113" x2="110" y2="148" stroke="#0d9488" strokeWidth="2" strokeOpacity="0.45" />

          {/* 3D Isometric Glass Graduation Cap hovering above the book */}
          <g className="liquid-orb-sat--1">
            {/* Cap crown cylinder */}
            <path
              d="M84,84 L84,98 C84,104 96,109 110,109 C124,109 136,104 136,98 L136,84 Z"
              fill={`url(#cap-base-${uid})`}
              stroke="#ffffff"
              strokeWidth="1.2"
              strokeOpacity="0.65"
            />
            {/* Cap diamond mortarboard */}
            <polygon
              points="110,54 162,76 110,98 58,76"
              fill={`url(#cap-top-${uid})`}
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinejoin="round"
              filter={`url(#soft-glow-${uid})`}
            />
            {/* Specular highlight line across mortarboard */}
            <path
              d="M82,74 L110,62 L138,74"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeOpacity="0.82"
            />
            {/* Golden tassel cord */}
            <path
              d="M110,76 C126,78 144,82 148,96 L148,110"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="148" cy="112" r="4" fill="#fbbf24" stroke="#ffffff" strokeWidth="1.2" />
            <circle cx="110" cy="76" r="3.5" fill="#ffffff" />
          </g>
        </g>
      </svg>
    </div>
  );
};

export default LiquidOrb;
