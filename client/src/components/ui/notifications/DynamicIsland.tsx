"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createContext, useContext, useReducer, useCallback, ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ============================================================
   Types
   ============================================================ */

export type IslandType = "default" | "success" | "warning" | "error" | "info" | "loading" | "progress";

export interface DynamicIslandNotification {
  id: string;
  type: IslandType;
  title: string;
  message?: string;
  icon?: ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
  progress?: number; // 0-100 for progress type
  duration?: number; // auto-dismiss duration in ms (0 = no auto-dismiss)
  persistent?: boolean; // if true, won't auto-dismiss
  onDismiss?: () => void;
}

interface IslandState {
  notifications: DynamicIslandNotification[];
  expanded: boolean;
  expandedId: string | null;
}

type IslandAction =
  | { type: "ADD"; payload: DynamicIslandNotification }
  | { type: "REMOVE"; payload: string }
  | { type: "EXPAND"; payload: string }
  | { type: "COLLAPSE" }
  | { type: "UPDATE_PROGRESS"; payload: { id: string; progress: number } }
  | { type: "CLEAR_ALL" };

/* ============================================================
   Icons
   ============================================================ */

const icons: Record<IslandType, React.ReactNode> = {
  default: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
  success: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  warning: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  error: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  ),
  info: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
  loading: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="animate-spin">
      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  ),
  progress: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
    </svg>
  ),
};

/* Responsive type colours follow the active theme tokens. */
const typeColors: Record<IslandType, string> = {
  default: "var(--accent-primary)",
  success: "var(--accent-success, 152 65% 42%)",
  warning: "var(--accent-warning, 45 93% 52%)",
  error: "var(--accent-danger, 356 80% 58%)",
  info: "var(--accent-secondary)",
  loading: "var(--accent-primary)",
  progress: "var(--accent-tertiary)",
};

/* ============================================================
   Reducer
   ============================================================ */

function islandReducer(state: IslandState, action: IslandAction): IslandState {
  switch (action.type) {
    case "ADD": {
      const exists = state.notifications.some((n) => n.id === action.payload.id);
      if (exists) return state;
      return {
        ...state,
        notifications: [...state.notifications, action.payload],
      };
    }
    case "REMOVE":
      return {
        ...state,
        notifications: state.notifications.filter((n) => n.id !== action.payload),
        expanded: state.expandedId === action.payload ? false : state.expanded,
        expandedId: state.expandedId === action.payload ? null : state.expandedId,
      };
    case "EXPAND":
      return {
        ...state,
        expanded: true,
        expandedId: action.payload,
      };
    case "COLLAPSE":
      return {
        ...state,
        expanded: false,
        expandedId: null,
      };
    case "UPDATE_PROGRESS":
      return {
        ...state,
        notifications: state.notifications.map((n) =>
          n.id === action.payload.id ? { ...n, progress: action.payload.progress } : n
        ),
      };
    case "CLEAR_ALL":
      return {
        ...state,
        notifications: [],
        expanded: false,
        expandedId: null,
      };
    default:
      return state;
  }
}

/* ============================================================
   Context
   ============================================================ */

interface DynamicIslandContextValue {
  state: IslandState;
  show: (notification: Omit<DynamicIslandNotification, "id"> & { id?: string }) => string;
  dismiss: (id: string) => void;
  dismissAll: () => void;
  expand: (id: string) => void;
  collapse: () => void;
  updateProgress: (id: string, progress: number) => void;
}

const DynamicIslandContext = createContext<DynamicIslandContextValue | null>(null);

export function useDynamicIsland() {
  const context = useContext(DynamicIslandContext);
  if (!context) {
    throw new Error("useDynamicIsland must be used within a DynamicIslandProvider");
  }
  return context;
}

/* ============================================================
   Provider
   ============================================================ */

interface DynamicIslandProviderProps {
  children: ReactNode;
  position?: "top" | "bottom";
  maxNotifications?: number;
}

export function DynamicIslandProvider({
  children,
  position = "top",
  maxNotifications = 3,
}: DynamicIslandProviderProps) {
  const [state, dispatch] = useReducer(islandReducer, {
    notifications: [],
    expanded: false,
    expandedId: null,
  });

  const show = useCallback(
    (notification: Omit<DynamicIslandNotification, "id"> & { id?: string }) => {
      const id = notification.id || `island-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const newNotification: DynamicIslandNotification = {
        ...notification,
        id,
        duration: notification.duration ?? (notification.persistent ? 0 : 5000),
      };

      dispatch({ type: "ADD", payload: newNotification });

      if (newNotification.duration && newNotification.duration > 0) {
        setTimeout(() => {
          dispatch({ type: "REMOVE", payload: id });
        }, newNotification.duration);
      }

      setTimeout(() => {
        if (state.notifications.length >= maxNotifications) {
          dispatch({ type: "REMOVE", payload: state.notifications[0].id });
        }
      }, 0);

      return id;
    },
    [state.notifications.length, maxNotifications]
  );

  const dismiss = useCallback((id: string) => {
    dispatch({ type: "REMOVE", payload: id });
  }, []);

  const dismissAll = useCallback(() => {
    dispatch({ type: "CLEAR_ALL" });
  }, []);

  const expand = useCallback((id: string) => {
    dispatch({ type: "EXPAND", payload: id });
  }, []);

  const collapse = useCallback(() => {
    dispatch({ type: "COLLAPSE" });
  }, []);

  const updateProgress = useCallback((id: string, progress: number) => {
    dispatch({ type: "UPDATE_PROGRESS", payload: { id, progress: Math.max(0, Math.min(100, progress)) } });
  }, []);

  const value: DynamicIslandContextValue = {
    state,
    show,
    dismiss,
    dismissAll,
    expand,
    collapse,
    updateProgress,
  };

  return (
    <DynamicIslandContext.Provider value={value}>
      {children}
      <DynamicIslandRenderer position={position} />
    </DynamicIslandContext.Provider>
  );
}

/* ============================================================
   Renderer Component
   ============================================================ */

function DynamicIslandRenderer({ position }: { position: "top" | "bottom" }) {
  const { state, dismiss, expand, collapse } = useDynamicIsland();

  if (state.notifications.length === 0) return null;

  const activeNotification = state.expanded && state.expandedId
    ? state.notifications.find((n) => n.id === state.expandedId)
    : state.notifications[state.notifications.length - 1];

  if (!activeNotification) return null;

  const isTop = position === "top";
  const accent = typeColors[activeNotification.type] || typeColors.default;
  const hasProgress = activeNotification.type === "progress" && activeNotification.progress !== undefined;
  const stackCount = state.notifications.length;

  const accentStyle = {
    "--island-accent": accent,
  } as React.CSSProperties;

  return (
    <motion.div
      className={cn(
        "fixed left-1/2 -translate-x-1/2 z-[9999] pointer-events-none",
        isTop ? "top-4" : "bottom-4"
      )}
      initial={{ opacity: 0, y: isTop ? -32 : 32, scale: 0.9, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: isTop ? -24 : 24, scale: 0.92, filter: "blur(8px)" }}
      transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }}
    >
      <AnimatePresence mode="popLayout">
        <motion.div
          key={activeNotification.id}
          layout
          style={accentStyle}
          onClick={state.expanded ? collapse : () => expand(activeNotification.id)}
          className={cn(
            "liquid-edge pointer-events-auto relative overflow-hidden cursor-pointer",
            "border backdrop-blur-[42px]",
            "text-[hsl(var(--fg-primary))] font-ui",
            "shadow-[0_18px_50px_-16px_hsl(220_40%_8%/0.55),0_2px_8px_hsl(220_40%_8%/0.25)]",
            state.expanded
              ? "flex w-[min(88vw,380px)] items-start gap-3 rounded-[26px] px-3.5 py-3"
              : "flex h-12 min-w-12 items-center justify-center gap-2 rounded-full px-1.5 py-1"
          )}
          initial={{ scale: 0.82, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.86, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.7 }}
          whileTap={{ scale: 0.97 }}
          aria-live="polite"
          role="status"
        >
          {/* Colour wash + moving sheen */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 160% at 0% 0%, hsl(var(--island-accent) / 0.28), transparent 62%), radial-gradient(120% 140% at 100% 100%, hsl(var(--island-accent) / 0.12), transparent 58%)",
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,hsl(0_0%_100%/0.6),transparent)]"
          />

          {/* Icon / status */}
          <span className="relative flex-shrink-0">
            {activeNotification.type === "loading" && (
              <motion.span
                aria-hidden="true"
                className="absolute inset-0 rounded-full"
                style={{ border: "1px solid hsl(var(--island-accent) / 0.55)" }}
                animate={{ scale: [1, 1.45], opacity: [0.7, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
              />
            )}
            <motion.span
              className={cn(
                "relative grid place-items-center rounded-full",
                state.expanded ? "size-10" : "size-9"
              )}
              style={{
                background: "hsl(var(--island-accent) / 0.16)",
                border: "1px solid hsl(var(--island-accent) / 0.35)",
                color: "hsl(var(--island-accent))",
                boxShadow: "inset 0 1px 0 hsl(0 0% 100% / 0.22), 0 0 22px hsl(var(--island-accent) / 0.25)",
              }}
              animate={{
                scale: activeNotification.type === "loading" ? [1, 1.06, 1] : 1,
              }}
              transition={{
                duration: 1.8,
                repeat: activeNotification.type === "loading" ? Infinity : 0,
                ease: "easeInOut",
              }}
            >
              {activeNotification.icon || icons[activeNotification.type]}
            </motion.span>
          </span>

          {/* Content */}
          <AnimatePresence mode="wait">
            {state.expanded && (
              <motion.div
                key="content"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                className="relative flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold tracking-[-0.01em]">{activeNotification.title}</p>
                    {activeNotification.message && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[hsl(var(--fg-secondary))]">
                        {activeNotification.message}
                      </p>
                    )}
                  </div>

                  {activeNotification.action && (
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        activeNotification.action?.onClick();
                        dismiss(activeNotification.id);
                      }}
                      className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-[hsl(var(--fg-inverse))] shadow-sm"
                      style={{ background: "hsl(var(--island-accent))" }}
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                    >
                      {activeNotification.action.label}
                    </motion.button>
                  )}
                </div>

                {hasProgress && (
                  <div
                    className="h-1.5 overflow-hidden rounded-full"
                    style={{ background: "hsl(var(--island-accent) / 0.18)" }}
                  >
                    <motion.div
                      className="h-full rounded-full"
                      style={{
                        background: "linear-gradient(90deg, hsl(var(--island-accent)), hsl(var(--island-accent) / 0.65))",
                        transformOrigin: "left center",
                      }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: (activeNotification.progress as number) / 100 }}
                      transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
                    />
                  </div>
                )}

                {activeNotification.type === "loading" && (
                  <div
                    className="h-1.5 overflow-hidden rounded-full"
                    style={{ background: "hsl(var(--island-accent) / 0.18)" }}
                  >
                    <motion.div
                      className="h-full w-2/5 rounded-full"
                      style={{ background: "linear-gradient(90deg, transparent, hsl(var(--island-accent)), transparent)" }}
                      animate={{ x: ["-120%", "320%"] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Collapsed affordance: tiny accent dot; stack count when several */}
          {!state.expanded && (
            <span className="relative flex items-center gap-1.5 pr-1.5">
              <motion.span
                className="size-1.5 rounded-full"
                style={{ background: "hsl(var(--island-accent))" }}
                animate={{ opacity: [0.45, 1, 0.45], scale: [0.9, 1.15, 0.9] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              />
              {stackCount > 1 && (
                <span className="grid size-5 place-items-center rounded-full bg-[hsl(var(--glass-bg-strong))] text-[10px] font-bold text-[hsl(var(--fg-primary))]">
                  {stackCount}
                </span>
              )}
            </span>
          )}

          {/* Dismiss */}
          {state.expanded && (
            <motion.button
              onClick={(e) => {
                e.stopPropagation();
                dismiss(activeNotification.id);
              }}
              className="relative -mr-1 -mt-1 grid size-7 flex-shrink-0 place-items-center rounded-full text-[hsl(var(--fg-tertiary))] transition-colors hover:bg-[hsl(var(--glass-bg))] hover:text-foreground"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              aria-label="Dismiss"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </motion.button>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

/* ============================================================
   Convenience Hook Functions
   ============================================================ */

export function useIsland() {
  const { show, dismiss, dismissAll, expand, collapse, updateProgress } = useDynamicIsland();

  const showSuccess = useCallback(
    (title: string, message?: string, options?: Partial<DynamicIslandNotification>) => {
      return show({ type: "success", title, message, ...options });
    },
    [show]
  );

  const showError = useCallback(
    (title: string, message?: string, options?: Partial<DynamicIslandNotification>) => {
      return show({ type: "error", title, message, ...options });
    },
    [show]
  );

  const showWarning = useCallback(
    (title: string, message?: string, options?: Partial<DynamicIslandNotification>) => {
      return show({ type: "warning", title, message, ...options });
    },
    [show]
  );

  const showInfo = useCallback(
    (title: string, message?: string, options?: Partial<DynamicIslandNotification>) => {
      return show({ type: "info", title, message, ...options });
    },
    [show]
  );

  const showLoading = useCallback(
    (title: string, message?: string, options?: Partial<DynamicIslandNotification>) => {
      return show({ type: "loading", title, message, persistent: true, ...options });
    },
    [show]
  );

  const showProgress = useCallback(
    (title: string, message?: string, options?: Partial<DynamicIslandNotification>) => {
      return show({ type: "progress", title, message, progress: 0, persistent: true, ...options });
    },
    [show]
  );

  return {
    show,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showLoading,
    showProgress,
    dismiss,
    dismissAll,
    expand,
    collapse,
    updateProgress,
  };
}