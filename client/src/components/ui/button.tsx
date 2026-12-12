import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border border-[hsl(var(--accent-primary)/0.45)] bg-[linear-gradient(180deg,rgba(255,255,255,0.28),transparent_48%),linear-gradient(120deg,hsl(var(--accent-primary)),hsl(var(--accent-secondary)))] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_24px_-10px_hsl(var(--accent-primary)/0.75)] hover:brightness-105",
        destructive:
          "border border-[hsl(var(--accent-danger)/0.45)] bg-[linear-gradient(180deg,rgba(255,255,255,0.22),transparent_48%),linear-gradient(120deg,hsl(var(--accent-danger)),hsl(12_88%_60%))] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_24px_-10px_hsl(var(--accent-danger)/0.7)] hover:brightness-105",
        outline:
          "border border-[hsl(var(--glass-border))] bg-[hsl(var(--glass-bg-strong))] text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_6px_18px_-10px_rgba(15,42,68,0.16)] backdrop-blur-xl hover:border-[hsl(var(--accent-primary)/0.4)] hover:text-primary dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
        secondary:
          "border border-[hsl(var(--glass-border))] bg-[hsl(var(--glass-bg-subtle))] text-foreground backdrop-blur-xl hover:bg-[hsl(var(--glass-bg-strong))]",
        ghost:
          "text-muted-foreground hover:bg-[hsl(var(--accent-primary)/0.1)] hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
