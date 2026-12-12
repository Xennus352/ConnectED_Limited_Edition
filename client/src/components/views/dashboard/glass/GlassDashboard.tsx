"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Outlet, useLocation } from "react-router-dom";

import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardDescription, GlassCardContent } from "@/components/ui/glass";
import { LiquidBackground } from "@/components/ui/glass/LiquidBackground";
import { GlassSidebar } from "@/components/ui/glass/sidebar";
import { GlassNavbar } from "@/components/ui/glass/navbar";
import { MobileRoleNav } from "@/components/ui/glass/MobileRoleNav";
import { cn } from "@/lib/utils";

/* ============================================================
   Glass Dashboard Layout
   ============================================================ */

interface GlassDashboardLayoutProps {
  children?: React.ReactNode;
}

export function GlassDashboardLayout({ children }: GlassDashboardLayoutProps) {
  const location = useLocation();

  return (
    <div className="min-h-screen relative flex bg-transparent">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[10000] focus:rounded-full focus:border focus:border-primary/40 focus:bg-white/90 focus:px-4 focus:py-2 focus:text-sm focus:font-medium backdrop-blur-xl dark:focus:bg-[#0d1424]/90"
      >
        Skip to content
      </a>

      {/* 60fps 3D Fluid Liquid Canvas + SVG Caustic Waves */}
      <LiquidBackground />

      {/* Floating HyperOS 4 / iOS 18 Glass Sidebar */}
      <GlassSidebar collapsible="icon" defaultOpen />

      {/* Floating Frosted Glass Top Bar */}
      <GlassNavbar
        onMenuClick={() => window.dispatchEvent(new Event("connected:sidebar-toggle"))}
      />

      {/* Main Content */}
      <main
        id="main-content"
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-[margin] duration-250 ease-out",
          "ml-0 pb-24 md:pb-10",
          "md:ml-[calc(var(--connected-sidebar-width,252px)+1rem)]",
          "relative z-10"
        )}
      >
        <div className="dashboard-content-shell flex-1 min-w-0 px-3.5 pt-[76px] sm:px-5 md:pt-[84px] lg:px-7 overflow-x-clip">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              className="min-w-0"
            >
              {children ?? <Outlet />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <MobileRoleNav />
    </div>
  );
}

/* ============================================================
   Glass Page Wrapper (for individual pages)
   ============================================================ */

interface GlassPageProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function GlassPage({ children, title, description, actions, className }: GlassPageProps) {
  return (
    <motion.div
      className={cn("space-y-6", className)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {/* Page Header */}
      {(title || actions) && (
        <motion.div
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <div>
            {title && (
              <motion.h1
                className="text-display-sm font-bold bg-gradient-to-r from-foreground via-foreground to-muted-foreground bg-clip-text text-transparent"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
              >
                {title}
              </motion.h1>
            )}
            {description && (
              <motion.p
                className="text-body text-muted-foreground mt-1"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.05 }}
              >
                {description}
              </motion.p>
            )}
          </div>
          {actions && (
            <motion.div
              className="flex items-center gap-2 flex-wrap"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.15 }}
            >
              {actions}
            </motion.div>
          )}
        </motion.div>
      )}

      {/* Content */}
      <div className="space-y-6">
        {children}
      </div>
    </motion.div>
  );
}

/* ============================================================
   Glass Stat Cards (for dashboard metrics)
   ============================================================ */

interface GlassStatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: number; label: string };
  color?: "primary" | "secondary" | "tertiary" | "warning" | "success" | "danger";
  loading?: boolean;
  className?: string;
}

const statColors = {
  primary: "hsl(var(--accent-primary))",
  secondary: "hsl(var(--accent-secondary))",
  tertiary: "hsl(var(--accent-tertiary))",
  warning: "hsl(var(--accent-warning))",
  success: "hsl(110 45% 43%)",
  danger: "hsl(var(--accent-danger))",
};

export function GlassStatCard({ label, value, icon, trend, color = "primary", loading, className }: GlassStatCardProps) {
  const iconColor = statColors[color];

  if (loading) {
    return (
      <GlassCard variant="strong" padding="md" className={className}>
        <div className="animate-pulse space-y-2.5">
          <div className="h-3.5 w-1/3 bg-black/[0.06] dark:bg-white/[0.08] rounded" />
          <div className="h-7 w-1/2 bg-black/[0.06] dark:bg-white/[0.08] rounded" />
          <div className="h-3 w-1/4 bg-black/[0.06] dark:bg-white/[0.08] rounded" />
        </div>
      </GlassCard>
    );
  }

  return (
    <GlassCard
      variant="strong"
      padding="md"
      hoverable
      className={cn("h-full", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground truncate">{label}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            {value}
          </p>
          {trend && (
            <p
              className="mt-1.5 flex items-center gap-1 text-xs font-medium"
              style={{ color: trend.value >= 0 ? "hsl(var(--accent-primary))" : "hsl(var(--accent-danger))" }}
            >
              <span>{trend.value >= 0 ? "+" : "-"}{Math.abs(trend.value)}%</span>
              <span className="text-muted-foreground font-normal">{trend.label}</span>
            </p>
          )}
        </div>
        <span className="shrink-0 text-muted-foreground/70" style={{ color: iconColor }}>
          {icon}
        </span>
      </div>
    </GlassCard>
  );
}

/* ============================================================
   Glass Chart Card
   ============================================================ */

interface GlassChartCardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  loading?: boolean;
}

export function GlassChartCard({ title, description, children, actions, className, loading }: GlassChartCardProps) {
  return (
    <GlassCard variant="strong" padding="lg" className={className}>
      <GlassCardHeader>
        <div className="flex-1">
          <GlassCardTitle>{title}</GlassCardTitle>
          {description && <GlassCardDescription>{description}</GlassCardDescription>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </GlassCardHeader>
      <GlassCardContent>
        {loading ? (
          <div className="animate-pulse h-64 flex items-center justify-center">
            <div className="text-muted-foreground">Loading chart...</div>
          </div>
        ) : (
          <div className="h-64 w-full">{children}</div>
        )}
      </GlassCardContent>
    </GlassCard>
  );
}

/* ============================================================
   Glass Data Table Card
   ============================================================ */

interface GlassDataTableCardProps {
  title: string;
  description?: string;
  columns: { key: string; header: string; render?: (row: any) => React.ReactNode }[];
  data: any[];
  keyField: string;
  actions?: React.ReactNode;
  loading?: boolean;
  emptyMessage?: string;
  className?: string;
  onRowClick?: (row: any) => void;
}

export function GlassDataTableCard({
  title,
  description,
  columns,
  data,
  keyField,
  actions,
  loading,
  emptyMessage = "No data available",
  className,
  onRowClick,
}: GlassDataTableCardProps) {
  return (
    <GlassCard variant="strong" padding="lg" className={className}>
      <GlassCardHeader>
        <div className="flex-1">
          <GlassCardTitle>{title}</GlassCardTitle>
          {description && <GlassCardDescription>{description}</GlassCardDescription>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </GlassCardHeader>
      <GlassCardContent>
        {loading ? (
          <div className="animate-pulse space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 bg-glass-border/50 rounded-xl" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <div className="py-12 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-muted-foreground"
            >
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-3 opacity-50">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <line x1="9" y1="9" x2="15" y2="15" />
                <line x1="15" y1="9" x2="9" y2="15" />
              </svg>
              <p className="text-body">{emptyMessage}</p>
            </motion.div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full" role="table">
              <thead>
                <tr className="border-b border-glass-border">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className="text-left py-3 px-4 text-caption font-semibold text-muted-foreground uppercase tracking-wider"
                    >
                      {col.header}
                    </th>
                  ))}
                  {actions && <th className="text-right py-3 px-4 text-caption font-semibold text-muted-foreground uppercase tracking-wider w-24">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-glass-border/50">
                {data.map((row, rowIndex) => (
                  <motion.tr
                    key={row[keyField]}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: 0.02 * rowIndex }}
                    className={cn(
                      "hover:bg-glass-bg-subtle transition-colors",
                      onRowClick && "cursor-pointer"
                    )}
                    onClick={() => onRowClick?.(row)}
                  >
                    {columns.map((col) => (
                      <td key={col.key} className="py-3 px-4 text-sm text-foreground">
                        {col.render ? col.render(row) : row[col.key]}
                      </td>
                    ))}
                    {actions && (
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">{actions}</div>
                      </td>
                    )}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCardContent>
    </GlassCard>
  );
}

/* ============================================================
   Glass Empty State
   ============================================================ */

interface GlassEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function GlassEmptyState({ icon, title, description, action, className }: GlassEmptyStateProps) {
  return (
    <GlassCard variant="subtle" padding="xl" className={cn("text-center", className)}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="mx-auto mb-4 size-16 rounded-2xl flex items-center justify-center"
        style={{ background: "hsl(var(--accent-primary)/0.1)", color: "hsl(var(--accent-primary))" }}
      >
        {icon || (
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <line x1="9" y1="9" x2="15" y2="15" />
            <line x1="15" y1="9" x2="9" y2="15" />
          </svg>
        )}
      </motion.div>
      <motion.h3
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="text-heading-md font-semibold text-foreground mb-2"
      >
        {title}
      </motion.h3>
      {description && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="text-body text-muted-foreground mb-6 max-w-md mx-auto"
        >
          {description}
        </motion.p>
      )}
      {action && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
        >
          {action}
        </motion.div>
      )}
    </GlassCard>
  );
}
