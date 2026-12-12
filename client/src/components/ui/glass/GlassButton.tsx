"use client";

import * as React from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

interface GlassButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  variant?: "primary" | "glass" | "ghost" | "outline" | "danger";
  size?: "sm" | "md" | "lg" | "xl";
  fullWidth?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
}

const sizeClasses = {
  sm: "px-3 py-2 text-sm gap-1.5",
  md: "px-5 py-3 text-base gap-2",
  lg: "px-6 py-4 text-lg gap-2.5",
  xl: "px-8 py-5 text-xl gap-3",
};

const variantClasses = {
  primary: `
    bg-gradient-to-r from-primary to-primary/85
    text-primary-foreground
    shadow-[0_4px_16px_-4px_hsl(var(--accent-primary)_/0.4)]
    hover:from-primary-glow hover:to-primary
    hover:shadow-[0_8px_24px_-4px_hsl(var(--accent-primary)_/0.5)]
    active:scale-[0.98]
  `,
  glass: `
    glass
    text-foreground
    hover:bg-glass-bg-strong
    hover:border-glass-border-strong
    hover:shadow-glass-strong
    active:scale-[0.98]
  `,
  ghost: `
    bg-transparent
    text-muted-foreground
    hover:bg-muted
    hover:text-foreground
    active:scale-[0.98]
  `,
  outline: `
    bg-transparent
    border border-glass-border-strong
    text-foreground
    hover:bg-muted
    hover:border-muted-foreground
    active:scale-[0.98]
  `,
  danger: `
    bg-gradient-to-r from-destructive to-destructive/85
    text-destructive-foreground
    shadow-[0_4px_16px_-4px_hsl(var(--accent-danger)_/0.4)]
    hover:from-destructive/90 hover:to-destructive
    hover:shadow-[0_8px_24px_-4px_hsl(var(--accent-danger)_/0.5)]
    active:scale-[0.98]
  `,
};

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  (
    {
      children,
      variant = "primary",
      size = "md",
      fullWidth = false,
      loading = false,
      leftIcon,
      rightIcon,
      className,
      disabled,
      style,
      ...props
    },
    ref
  ) => {
    const isReducedMotion = typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    return (
      <motion.button
        ref={ref}
        type="button"
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center font-medium",
          "rounded-xl",
          "transition-all duration-200 ease-out",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          sizeClasses[size],
          variantClasses[variant],
          fullWidth && "w-full",
          className
        )}
        style={{
          ...style,
        }}
        whileHover={!isReducedMotion && !disabled && !loading ? { y: -2 } : undefined}
        whileTap={!isReducedMotion && !disabled && !loading ? { scale: 0.98 } : undefined}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        {...props}
      >
        {loading ? (
          <>
            <motion.span
              className="inline-flex items-center justify-center"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                <path d="M12 2a10 10 0 0 1 10 10" strokeOpacity="1" />
              </svg>
            </motion.span>
            <span>Loading...</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
            <span>{children}</span>
            {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
          </>
        )}
      </motion.button>
    );
  }
);

GlassButton.displayName = "GlassButton";

/* Icon Button Variant */
interface GlassIconButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  variant?: "glass" | "ghost" | "primary";
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

const iconSizeClasses = {
  sm: "w-8 h-8",
  md: "w-10 h-10",
  lg: "w-12 h-12",
};

const iconVariantClasses = {
  glass: "glass text-foreground hover:bg-glass-bg-strong hover:border-glass-border-strong hover:shadow-glass-strong",
  ghost: "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
  primary: "bg-primary text-primary-foreground hover:bg-primary-glow hover:shadow-[0_4px_16px_-4px_hsl(var(--accent-primary)_/0.4)]",
};

export const GlassIconButton = React.forwardRef<HTMLButtonElement, GlassIconButtonProps>(
  (
    {
      children,
      variant = "glass",
      size = "md",
      className,
      disabled,
      "aria-label": ariaLabel,
      ...props
    },
    ref
  ) => {
    const isReducedMotion = typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    return (
      <motion.button
        ref={ref}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          "inline-flex items-center justify-center",
          "rounded-xl",
          "transition-all duration-200 ease-out",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          iconSizeClasses[size],
          iconVariantClasses[variant],
          className
        )}
        whileHover={!isReducedMotion && !disabled ? { scale: 1.1 } : undefined}
        whileTap={!isReducedMotion && !disabled ? { scale: 0.95 } : undefined}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        {...props}
      >
        {children}
      </motion.button>
    );
  }
);

GlassIconButton.displayName = "GlassIconButton";

/* Floating Action Button */
interface GlassFABProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  variant?: "primary" | "glass";
  size?: "md" | "lg";
  className?: string;
}

const fabPositionClasses = {
  "bottom-right": "fixed bottom-6 right-6",
  "bottom-left": "fixed bottom-6 left-6",
  "top-right": "fixed top-6 right-6",
  "top-left": "fixed top-6 left-6",
};

export const GlassFAB = React.forwardRef<HTMLButtonElement, GlassFABProps>(
  (
    {
      children,
      position = "bottom-right",
      variant = "primary",
      size = "lg",
      className,
      ...props
    },
    ref
  ) => {
    const isReducedMotion = typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    return (
      <motion.button
        ref={ref}
        type="button"
        className={cn(
          "inline-flex items-center justify-center z-50",
          "rounded-2xl",
          "shadow-glass-intense",
          "transition-all duration-300 ease-out",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          fabPositionClasses[position],
          size === "md" ? "w-12 h-12" : "w-14 h-14",
          variant === "primary"
            ? "bg-primary text-primary-foreground hover:bg-primary-glow hover:shadow-[0_8px_32px_-4px_hsl(var(--accent-primary)_/0.5)]"
            : "glass text-foreground hover:bg-glass-bg-strong hover:border-glass-border-strong",
          className
        )}
        whileHover={!isReducedMotion ? { scale: 1.1, rotate: 3 } : undefined}
        whileTap={!isReducedMotion ? { scale: 0.9 } : undefined}
        initial={{ opacity: 0, scale: 0.5, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1], delay: 0.3 }}
        {...props}
      >
        {children}
      </motion.button>
    );
  }
);

GlassFAB.displayName = "GlassFAB";