"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface GlassInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  variant?: "default" | "glass" | "filled";
  size?: "sm" | "md" | "lg";
  className?: string;
  containerClassName?: string;
}

const sizeClasses = {
  sm: "px-3 py-2 text-sm",
  md: "px-4 py-3 text-base",
  lg: "px-5 py-4 text-lg",
};

const variantClasses = {
  default: "glass-subtle hover:bg-glass-bg hover:border-glass-border-strong",
  glass: "glass hover:bg-glass-bg-strong hover:border-glass-border-strong",
  filled: "bg-muted/50 border-border hover:bg-muted hover:border-muted-foreground/50",
};

export const GlassInput = React.forwardRef<HTMLInputElement, GlassInputProps>(
  (
    {
      label,
      hint,
      error,
      leftIcon,
      rightIcon,
      leftElement,
      rightElement,
      variant = "glass",
      size = "md",
      className,
      containerClassName,
      id,
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const inputId = id || React.useId();
    const errorId = error ? `${inputId}-error` : undefined;
    const hintId = hint ? `${inputId}-hint` : undefined;

    const hasError = !!error;

    return (
      <motion.div
        className={cn("w-full", containerClassName)}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {label && (
          <motion.label
            htmlFor={inputId}
            className={cn(
              "block font-medium text-sm mb-2",
              "text-foreground",
              hasError && "text-destructive"
            )}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, delay: 0.1 }}
          >
            {label}
            {required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}
          </motion.label>
        )}

        <div className="relative">
          {(leftIcon || leftElement) && (
            <div
              className={cn(
                "absolute left-3 top-1/2 -translate-y-1/2",
                "text-muted-foreground",
                "pointer-events-none",
                "transition-colors duration-200",
                hasError && "text-destructive"
              )}
              aria-hidden="true"
            >
              {leftElement || leftIcon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            required={required}
            aria-invalid={hasError}
            aria-describedby={cn(errorId, hintId)}
            className={cn(
              "w-full",
              "bg-transparent",
              "text-foreground",
              "placeholder:text-muted-foreground",
              "outline-none",
              "transition-all duration-200 ease-out",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              sizeClasses[size],
              variantClasses[variant],
              "rounded-xl",
              "border",
              leftIcon || leftElement ? "pl-10" : "",
              rightIcon || rightElement ? "pr-10" : "",
              hasError
                ? "border-destructive focus:ring-2 focus:ring-destructive/20"
                : "focus:ring-2 focus:ring-primary/20",
              className
            )}
            {...props}
          />

          {(rightIcon || rightElement) && (
            <div
              className={cn(
                "absolute right-3 top-1/2 -translate-y-1/2",
                "text-muted-foreground",
                "pointer-events-none",
                "transition-colors duration-200",
                hasError && "text-destructive"
              )}
              aria-hidden="true"
            >
              {rightElement || rightIcon}
            </div>
          )}
        </div>

        {error && (
          <motion.p
            id={errorId}
            role="alert"
            className={cn("text-sm mt-2 flex items-center gap-1.5", "text-destructive")}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.2 }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {error}
          </motion.p>
        )}

        {hint && !error && (
          <motion.p
            id={hintId}
            className={cn("text-sm mt-2", "text-muted-foreground")}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.2 }}
          >
            {hint}
          </motion.p>
        )}
      </motion.div>
    );
  }
);

GlassInput.displayName = "GlassInput";

/* GlassTextarea */
interface GlassTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  variant?: "default" | "glass" | "filled";
  size?: "sm" | "md" | "lg";
  className?: string;
  containerClassName?: string;
  rows?: number;
}

export const GlassTextarea = React.forwardRef<HTMLTextAreaElement, GlassTextareaProps>(
  (
    {
      label,
      hint,
      error,
      variant = "glass",
      size = "md",
      className,
      containerClassName,
      id,
      disabled,
      required,
      rows = 4,
      ...props
    },
    ref
  ) => {
    const textareaId = id || React.useId();
    const errorId = error ? `${textareaId}-error` : undefined;
    const hintId = hint ? `${textareaId}-hint` : undefined;

    const hasError = !!error;

    const sizeClasses = {
      sm: "px-3 py-2 text-sm",
      md: "px-4 py-3 text-base",
      lg: "px-5 py-4 text-lg",
    };

    const variantClasses = {
      default: "glass-subtle hover:bg-glass-bg hover:border-glass-border-strong",
      glass: "glass hover:bg-glass-bg-strong hover:border-glass-border-strong",
      filled: "bg-muted/50 border-border hover:bg-muted hover:border-muted-foreground/50",
    };

    return (
      <motion.div
        className={cn("w-full", containerClassName)}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {label && (
          <motion.label
            htmlFor={textareaId}
            className={cn(
              "block font-medium text-sm mb-2",
              "text-foreground",
              hasError && "text-destructive"
            )}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, delay: 0.1 }}
          >
            {label}
            {required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}
          </motion.label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          disabled={disabled}
          required={required}
          aria-invalid={hasError}
          aria-describedby={cn(errorId, hintId)}
          rows={rows}
          className={cn(
            "w-full",
            "bg-transparent",
            "text-foreground",
            "placeholder:text-muted-foreground",
            "outline-none",
            "resize-y min-h-[100px]",
            "transition-all duration-200 ease-out",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            sizeClasses[size],
            variantClasses[variant],
            "rounded-xl",
            "border",
            hasError
              ? "border-destructive focus:ring-2 focus:ring-destructive/20"
              : "focus:ring-2 focus:ring-primary/20",
            className
          )}
          {...props}
        />

        {error && (
          <motion.p
            id={errorId}
            role="alert"
            className={cn("text-sm mt-2 flex items-center gap-1.5", "text-destructive")}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.2 }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {error}
          </motion.p>
        )}

        {hint && !error && (
          <motion.p
            id={hintId}
            className={cn("text-sm mt-2", "text-muted-foreground")}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.2 }}
          >
            {hint}
          </motion.p>
        )}
      </motion.div>
    );
  }
);

GlassTextarea.displayName = "GlassTextarea";

/* GlassSelect */
interface GlassSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface GlassSelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  options: GlassSelectOption[];
  placeholder?: string;
  variant?: "default" | "glass" | "filled";
  size?: "sm" | "md" | "lg";
  className?: string;
  containerClassName?: string;
}

export const GlassSelect = React.forwardRef<HTMLSelectElement, GlassSelectProps>(
  (
    {
      label,
      hint,
      error,
      options,
      placeholder,
      variant = "glass",
      size = "md",
      className,
      containerClassName,
      id,
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const selectId = id || React.useId();
    const errorId = error ? `${selectId}-error` : undefined;
    const hintId = hint ? `${selectId}-hint` : undefined;

    const hasError = !!error;

    const sizeClasses = {
      sm: "px-3 py-2 text-sm",
      md: "px-4 py-3 text-base",
      lg: "px-5 py-4 text-lg",
    };

    const variantClasses = {
      default: "glass-subtle hover:bg-glass-bg hover:border-glass-border-strong",
      glass: "glass hover:bg-glass-bg-strong hover:border-glass-border-strong",
      filled: "bg-muted/50 border-border hover:bg-muted hover:border-muted-foreground/50",
    };

    return (
      <motion.div
        className={cn("w-full", containerClassName)}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {label && (
          <motion.label
            htmlFor={selectId}
            className={cn(
              "block font-medium text-sm mb-2",
              "text-foreground",
              hasError && "text-destructive"
            )}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, delay: 0.1 }}
          >
            {label}
            {required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}
          </motion.label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            required={required}
            aria-invalid={hasError}
            aria-describedby={cn(errorId, hintId)}
            className={cn(
              "w-full appearance-none",
              "bg-transparent",
              "text-foreground",
              "outline-none",
              "transition-all duration-200 ease-out",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "cursor-pointer",
              sizeClasses[size],
              variantClasses[variant],
              "rounded-xl",
              "border",
              "pr-10",
              hasError
                ? "border-destructive focus:ring-2 focus:ring-destructive/20"
                : "focus:ring-2 focus:ring-primary/20",
              className
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>

          {/* Custom dropdown arrow */}
          <div
            className={cn(
              "absolute right-3 top-1/2 -translate-y-1/2",
              "text-muted-foreground",
              "pointer-events-none",
              "transition-colors duration-200",
              hasError && "text-destructive"
            )}
            aria-hidden="true"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>

        {error && (
          <motion.p
            id={errorId}
            role="alert"
            className={cn("text-sm mt-2 flex items-center gap-1.5", "text-destructive")}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.2 }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {error}
          </motion.p>
        )}

        {hint && !error && (
          <motion.p
            id={hintId}
            className={cn("text-sm mt-2", "text-muted-foreground")}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.2 }}
          >
            {hint}
          </motion.p>
        )}
      </motion.div>
    );
  }
);

GlassSelect.displayName = "GlassSelect";

/* GlassCheckbox */
interface GlassCheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  description?: string;
  error?: string;
  className?: string;
}

export const GlassCheckbox = React.forwardRef<HTMLInputElement, GlassCheckboxProps>(
  (
    {
      label,
      description,
      error,
      className,
      id,
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const checkboxId = id || React.useId();
    const errorId = error ? `${checkboxId}-error` : undefined;
    const descId = description ? `${checkboxId}-desc` : undefined;

    const hasError = !!error;

    return (
      <motion.div
        className={cn("flex items-start gap-3", className)}
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <div className="relative flex items-center justify-center mt-0.5">
          <input
            ref={ref}
            type="checkbox"
            id={checkboxId}
            disabled={disabled}
            required={required}
            aria-invalid={hasError}
            aria-describedby={cn(errorId, descId)}
            className={cn(
              "absolute inset-0 opacity-0 cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            )}
            {...props}
          />
          <motion.div
            className={cn(
              "w-5 h-5 rounded-lg border-2",
              "flex items-center justify-center",
              "transition-all duration-200 ease-out",
              disabled && "opacity-50 cursor-not-allowed",
              hasError
                ? "border-destructive bg-destructive/10"
                : "border-glass-border-strong bg-glass-bg"
            )}
            animate={{
              backgroundColor: props.checked ? "hsl(var(--accent-primary))" : undefined,
              borderColor: props.checked ? "hsl(var(--accent-primary))" : undefined,
            }}
            transition={{ duration: 0.2, ease: [0.34, 1.56, 0.64, 1] }}
            aria-hidden="true"
          >
            <motion.svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-primary-foreground"
              animate={{ pathLength: props.checked ? 1 : 0 }}
              transition={{ duration: 0.2, ease: [0.34, 1.56, 0.64, 1] }}
              initial={{ pathLength: 0 }}
            >
              <polyline points="20 6 9 17 4 12" />
            </motion.svg>
          </motion.div>
        </div>

        <div className="flex-1 min-w-0">
          <label
            htmlFor={checkboxId}
            className={cn(
              "block cursor-pointer select-none",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            <span className={cn("block font-medium text-foreground", hasError && "text-destructive")}>
              {label}
            </span>
            {description && (
              <span id={descId} className="block text-sm text-muted-foreground mt-0.5">
                {description}
              </span>
            )}
          </label>

          {error && (
            <motion.p
              id={errorId}
              role="alert"
              className={cn("text-sm mt-2 flex items-center gap-1.5", "text-destructive")}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.2 }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {error}
            </motion.p>
          )}
        </div>
      </motion.div>
    );
  }
);

GlassCheckbox.displayName = "GlassCheckbox";

/* GlassSwitch */
interface GlassSwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
  description?: string;
  error?: string;
  className?: string;
}

export const GlassSwitch = React.forwardRef<HTMLInputElement, GlassSwitchProps>(
  (
    {
      label,
      description,
      error,
      className,
      id,
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const switchId = id || React.useId();
    const errorId = error ? `${switchId}-error` : undefined;
    const descId = description ? `${switchId}-desc` : undefined;

    const hasError = !!error;

    return (
      <motion.div
        className={cn("flex items-center gap-3", className)}
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <div className="relative">
          <input
            ref={ref}
            type="checkbox"
            id={switchId}
            role="switch"
            disabled={disabled}
            required={required}
            aria-invalid={hasError}
            aria-describedby={cn(errorId, descId)}
            className="absolute inset-0 opacity-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            {...props}
          />
          <motion.div
            className={cn(
              "w-11 h-6 rounded-full border-2",
              "flex items-center",
              "transition-all duration-200 ease-out",
              disabled && "opacity-50 cursor-not-allowed",
              hasError
                ? "border-destructive bg-destructive/10"
                : props.checked
                ? "border-primary bg-primary"
                : "border-glass-border-strong bg-glass-bg"
            )}
            animate={{
              backgroundColor: props.checked ? "hsl(var(--accent-primary))" : undefined,
              borderColor: props.checked ? "hsl(var(--accent-primary))" : undefined,
            }}
            transition={{ duration: 0.2, ease: [0.34, 1.56, 0.64, 1] }}
            aria-hidden="true"
          >
            <motion.div
              className={cn(
                "w-4 h-4 rounded-full bg-white shadow-lg",
                "transition-transform duration-200 ease-spring"
              )}
              animate={{ x: props.checked ? 20 : 2 }}
              transition={{ duration: 0.2, ease: [0.34, 1.56, 0.64, 1] }}
            />
          </motion.div>
        </div>

        {(label || description) && (
          <div className="flex-1 min-w-0">
            {label && (
              <label
                htmlFor={switchId}
                className={cn(
                  "block cursor-pointer select-none",
                  disabled && "opacity-50 cursor-not-allowed"
                )}
              >
                <span className={cn("block font-medium text-foreground", hasError && "text-destructive")}>
                  {label}
                </span>
                {description && (
                  <span id={descId} className="block text-sm text-muted-foreground mt-0.5">
                    {description}
                  </span>
                )}
              </label>
            )}

            {error && (
              <motion.p
                id={errorId}
                role="alert"
                className={cn("text-sm mt-2 flex items-center gap-1.5", "text-destructive")}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: 0.2 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                {error}
              </motion.p>
            )}
          </div>
        )}
      </motion.div>
    );
  }
);

GlassSwitch.displayName = "GlassSwitch";