"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import useSignOut from "react-auth-kit/hooks/useSignOut";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldBan,
  UserRound,
  X,
} from "lucide-react";

import { LanguageToggle } from "@/components/ui/glass/navbar/LanguageToggle";
import Theme from "@/components/constants/theme";
import { TUser, TRole } from "@/interfaces/user";
import useSidebarMenu, { isEntryVisible } from "@/utils/sidebar";
import { cn } from "@/lib/utils";

interface GlassNavbarProps {
  className?: string;
  onMenuClick?: () => void;
}

function getBreadcrumb(pathname: string): { section?: string; title: string } {
  if (pathname === "/" || pathname === "/driver/dashboard") {
    return { title: "Overview" };
  }
  const segments = pathname.replace(/^\/+|\/+$/g, "").split("/");
  const last = segments[segments.length - 1] || "Overview";
  const format = (str: string) =>
    str.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  const isObjectId = /^[a-f0-9]{24}$/i.test(last);
  if (isObjectId && segments.length >= 2) {
    return { section: format(segments[segments.length - 2]), title: "Details" };
  }
  if (segments.length > 1 && segments[0] !== "list") {
    return { section: format(segments[0]), title: format(last) };
  }
  return { title: format(last) };
}

export function GlassNavbar({ className, onMenuClick }: GlassNavbarProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = useAuthUser<TUser>() as TUser | null;
  const signOut = useSignOut();
  const { sections } = useSidebarMenu();

  const [showUserMenu, setShowUserMenu] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const userMenuRef = React.useRef<HTMLDivElement>(null);
  const breadcrumb = React.useMemo(() => getBreadcrumb(pathname), [pathname]);

  const role: TRole | undefined = user?.role;

  // Flatten visible navigation items with icons for ⌘K quick jump
  const quickItems = React.useMemo(() => {
    const flat: Array<{
      label: string;
      href: string;
      section: string;
      Icon: React.ElementType;
    }> = [];
    for (const sec of sections) {
      for (const item of sec.items) {
        if (!isEntryVisible(item.visible, role)) continue;
        if (item.children) {
          for (const child of item.children) {
            if (isEntryVisible(child.visible, role) && child.href) {
              flat.push({
                label: child.label,
                href: child.href,
                section: sec.label,
                Icon: child.icon,
              });
            }
          }
        } else if (item.href) {
          flat.push({
            label: item.label,
            href: item.href,
            section: sec.label,
            Icon: item.icon,
          });
        }
      }
    }
    return flat;
  }, [sections, role]);

  const filteredItems = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return quickItems;
    return quickItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.section.toLowerCase().includes(q)
    );
  }, [quickItems, query]);

  // Reset highlighted row whenever search text changes
  React.useEffect(() => {
    setActiveIndex(0);
  }, [query, commandOpen]);

  // Lock background page scroll while search modal is open
  React.useEffect(() => {
    if (!commandOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [commandOpen]);

  // Global keyboard shortcuts (⌘K / Ctrl+K, Arrows, Enter, Esc)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }
      if (e.key === "Escape") {
        setCommandOpen(false);
        setShowUserMenu(false);
        return;
      }
      if (!commandOpen || filteredItems.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const target = filteredItems[activeIndex];
        if (target) {
          navigate(target.href);
          setCommandOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, filteredItems, activeIndex, navigate]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = () => {
    signOut();
    navigate("/auth/sign-in", { replace: true });
  };

  return (
    <>
      <header
        className={cn(
          "saas-topbar fixed top-2.5 left-2.5 right-2.5 z-30 h-[54px] rounded-[20px] md:h-[58px]",
          "md:top-3 md:left-[calc(var(--connected-sidebar-width,252px)+1.5rem)] md:right-4 md:rounded-[22px]",
          "transition-[left] duration-250 ease-out",
          className
        )}
      >
        <div className="flex h-full items-center justify-between gap-3 px-3.5 sm:px-5 md:px-6">
          {/* Left: Mobile menu trigger + Breadcrumb / Page Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onMenuClick}
              className="flex size-8 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06] md:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="size-4.5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              {breadcrumb.section && (
                <>
                  <span className="hidden sm:inline text-muted-foreground truncate">
                    {breadcrumb.section}
                  </span>
                  <span className="hidden sm:inline text-muted-foreground/50">/</span>
                </>
              )}
              <span className="font-semibold text-foreground truncate">{breadcrumb.title}</span>
            </nav>
          </div>

          {/* Right: ⌘K Quick Search, Language/Theme, Avatar Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCommandOpen(true);
              }}
              className="flex h-9 items-center gap-2 rounded-full border border-[hsl(var(--glass-border))] bg-[hsl(var(--glass-bg-subtle))] px-3 text-xs font-medium text-muted-foreground backdrop-blur-xl transition-all hover:border-[hsl(var(--accent-primary)/0.4)] hover:text-foreground"
              aria-label="Quick search"
            >
              <Search className="size-3.5 text-primary" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden sm:inline-flex items-center rounded-full border border-[hsl(var(--glass-border-strong))] bg-[hsl(var(--glass-bg-strong))] px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                ⌘K
              </kbd>
            </button>

            <LanguageToggle />
            <Theme />

            {/* User Avatar Menu */}
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowUserMenu((prev) => !prev)}
                className="flex h-9 items-center gap-1.5 rounded-full px-1.5 transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                aria-label="User menu"
                aria-expanded={showUserMenu}
              >
                {user && (
                  <div className="size-7 overflow-hidden rounded-full bg-primary/15 ring-2 ring-white/60 dark:ring-white/15 shrink-0">
                    {user.profilePhoto ? (
                      <img
                        src={user.profilePhoto}
                        alt={user.fullName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-primary">
                        {user.fullName.charAt(0)}
                      </div>
                    )}
                  </div>
                )}
                <ChevronDown
                  className={cn(
                    "size-3.5 text-muted-foreground transition-transform duration-150",
                    showUserMenu && "rotate-180"
                  )}
                />
              </button>

              <AnimatePresence>
                {showUserMenu && user && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="glass-intense absolute right-0 top-full mt-2 w-60 rounded-[20px] p-2 z-50"
                  >
                    <div className="px-3 py-2.5 border-b border-[hsl(var(--glass-border-strong))]">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {user.fullName}
                      </p>
                      <p className="text-xs text-muted-foreground capitalize truncate">
                        {user.role} · {user.username}
                      </p>
                    </div>

                    <div className="pt-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigate(user.role === "driver" ? "/driver/profile" : "/profile");
                          setShowUserMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/85 hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        <UserRound className="size-4" />
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate("/blocked-users");
                          setShowUserMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/85 hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        <ShieldBan className="size-4" />
                        Blocked Users
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate("/settings");
                          setShowUserMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/85 hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        <Settings className="size-4" />
                        Settings
                      </button>
                      <div className="my-1 border-t border-[hsl(var(--glass-border-strong))]" />
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <LogOut className="size-4" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Responsive Liquid-Glass ⌘K Quick Jump Modal (Locks Background Scroll) */}
      <AnimatePresence>
        {commandOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[100] flex items-start justify-center overflow-hidden bg-slate-950/40 pt-[8vh] sm:pt-[11vh] px-3 sm:px-6 backdrop-blur-md"
            onClick={() => setCommandOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation search"
          >
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-intense relative flex w-full max-w-[94vw] sm:max-w-[620px] lg:max-w-[740px] xl:max-w-[820px] max-h-[78vh] flex-col overflow-hidden rounded-[28px]"
            >
              {/* Luminous top accent glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(80%_100%_at_50%_0%,hsl(var(--accent-primary)/0.2),transparent_70%)]"
              />

              {/* Search Header */}
              <div className="relative z-10 flex items-center gap-3 border-b border-[hsl(var(--glass-border-strong))] px-5 py-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(135deg,hsl(var(--accent-primary)/0.2),hsl(var(--accent-secondary)/0.14))] text-primary">
                  <Search className="size-4.5" />
                </span>
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search pages, people, classes, transport…"
                  className="w-full min-w-0 bg-transparent text-base font-medium text-foreground outline-none placeholder:text-muted-foreground"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-black/[0.06] hover:text-foreground dark:hover:bg-white/[0.08]"
                  >
                    <X className="size-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCommandOpen(false)}
                  className="shrink-0 rounded-full border border-[hsl(var(--glass-border-strong))] bg-[hsl(var(--glass-bg-subtle))] px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  ESC
                </button>
              </div>

              {/* Scrollable Results Grid */}
              <div className="relative z-10 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
                {filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Search className="mb-2 size-8 text-muted-foreground/40" />
                    <p className="text-sm font-medium text-foreground">No matching pages found</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Try searching for Students, Attendance, Timetables, or Active Fleet.
                    </p>
                  </div>
                ) : (
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {filteredItems.map((item, idx) => {
                      const ItemIcon = item.Icon;
                      const isSelected = idx === activeIndex;
                      return (
                        <li key={item.href}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => {
                              navigate(item.href);
                              setCommandOpen(false);
                            }}
                            className={cn(
                              "group flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all duration-150",
                              isSelected
                                ? "border-[hsl(var(--accent-primary)/0.45)] bg-[linear-gradient(135deg,hsl(var(--accent-primary)/0.14),hsl(var(--accent-secondary)/0.08))] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                                : "border-transparent bg-[hsl(var(--glass-bg-subtle))] hover:border-[hsl(var(--glass-border-strong))]"
                            )}
                          >
                            <span
                              className={cn(
                                "grid size-9 shrink-0 place-items-center rounded-xl transition-colors",
                                isSelected
                                  ? "bg-primary/20 text-primary"
                                  : "bg-foreground/[0.05] text-muted-foreground group-hover:text-primary"
                              )}
                            >
                              <ItemIcon className="size-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {item.label}
                              </p>
                              <p className="truncate text-[11px] font-medium text-muted-foreground">
                                {item.section}
                              </p>
                            </div>
                            <ArrowRight
                              className={cn(
                                "size-4 shrink-0 transition-transform duration-150",
                                isSelected
                                  ? "translate-x-0.5 text-primary opacity-100"
                                  : "text-muted-foreground opacity-0 group-hover:opacity-70"
                              )}
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Footer Shortcuts Hint */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[hsl(var(--glass-border-strong))] bg-[hsl(var(--glass-bg-subtle))] px-5 py-2.5 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span>
                    <kbd className="rounded border border-[hsl(var(--glass-border-strong))] px-1.5 py-0.5 font-semibold">
                      ↑↓
                    </kbd>{" "}
                    Navigate
                  </span>
                  <span>
                    <kbd className="rounded border border-[hsl(var(--glass-border-strong))] px-1.5 py-0.5 font-semibold">
                      ↵
                    </kbd>{" "}
                    Open
                  </span>
                </div>
                <span className="font-medium tabular-nums">
                  {filteredItems.length} {filteredItems.length === 1 ? "destination" : "destinations"}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
