"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: "default" | "strong" | "subtle" | "intense";
  tint?: "primary" | "secondary" | "tertiary" | "warning" | "danger";
  hoverable?: boolean;
  padding?: "none" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const paddingClasses = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
  xl: "p-7",
};

const variantClasses = {
  default: "glass",
  strong: "glass-strong",
  subtle: "glass-subtle",
  intense: "glass-intense",
};

export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  (
    {
      children,
      variant = "strong",
      tint: _tint,
      hoverable = false,
      padding = "md",
      className,
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={cn(
          "relative overflow-hidden rounded-[22px]",
          variantClasses[variant],
          paddingClasses[padding],
          hoverable && "cursor-pointer",
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

GlassCard.displayName = "GlassCard";

export const GlassCardSection = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn("space-y-4", className)} {...props}>
      {children}
    </div>
  )
);
GlassCardSection.displayName = "GlassCardSection";

export const GlassCardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex items-center justify-between gap-4 pb-3.5 border-b border-[hsl(var(--glass-border-strong))]", className)}
      {...props}
    >
      {children}
    </div>
  )
);
GlassCardHeader.displayName = "GlassCardHeader";

export const GlassCardTitle = ({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={cn("text-base font-semibold tracking-tight text-foreground", className)} {...props}>
    {children}
  </h3>
);

export const GlassCardDescription = ({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cn("text-xs text-muted-foreground", className)} {...props}>
    {children}
  </p>
);

export const GlassCardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn("space-y-3", className)} {...props}>
      {children}
    </div>
  )
);
GlassCardContent.displayName = "GlassCardContent";

export const GlassCardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex items-center gap-3 pt-3.5 border-t border-[hsl(var(--glass-border-strong))]", className)}
      {...props}
    >
      {children}
    </div>
  )
);
GlassCardFooter.displayName = "GlassCardFooter";
