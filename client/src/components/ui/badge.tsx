import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Semantic status badge. Backgrounds are tinted versions of the semantic
 * color (via /10 opacity) with full-strength text, so contrast holds in
 * both light and dark themes without fully saturated fills.
 */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.01em] transition-colors",
  {
    variants: {
      variant: {
        default: "border-[hsl(var(--accent-primary)/0.28)] bg-[hsl(var(--accent-primary)/0.12)] text-[hsl(var(--accent-primary))]",
        secondary: "border-[hsl(var(--accent-secondary)/0.28)] bg-[hsl(var(--accent-secondary)/0.12)] text-[hsl(var(--accent-secondary))]",
        success: "border-[hsl(152_60%_40%/0.3)] bg-[hsl(152_60%_40%/0.12)] text-[hsl(152_65%_34%)] dark:text-[hsl(152_70%_62%)]",
        warning: "border-[hsl(var(--accent-warning)/0.35)] bg-[hsl(var(--accent-warning)/0.14)] text-foreground",
        error: "border-[hsl(var(--accent-danger)/0.3)] bg-[hsl(var(--accent-danger)/0.12)] text-[hsl(var(--accent-danger))]",
        neutral:
          "border-[hsl(var(--glass-border))] bg-[hsl(var(--glass-bg-subtle))] text-muted-foreground backdrop-blur-xl",
        outline: "border-[hsl(var(--glass-border-strong))] bg-transparent text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
