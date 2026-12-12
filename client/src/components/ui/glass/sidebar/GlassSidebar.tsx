"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { NavLink, useLocation, matchPath } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { ISidebarItem } from "@/interfaces/sidebar";
import { TUser, TRole } from "@/interfaces/user";
import useSidebarMenu, { isEntryVisible } from "@/utils/sidebar";
import { useUnreadMessagesCount } from "@/services/messages";
import useAxiosInstance from "@/api";

interface GlassSidebarProps {
  collapsible?: "icon" | "offcanvas" | "none";
  defaultOpen?: boolean;
  className?: string;
  children?: React.ReactNode;
}

interface GlassSidebarContextValue {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
}

const GlassSidebarContext = React.createContext<GlassSidebarContextValue | null>(null);

function useGlassSidebar() {
  const context = React.useContext(GlassSidebarContext);
  if (!context) {
    throw new Error("useGlassSidebar must be used within a GlassSidebarProvider");
  }
  return context;
}

const SIDEBAR_WIDTH = "252px";
const SIDEBAR_WIDTH_ICON = "72px";
const SIDEBAR_COOKIE_NAME = "glass-sidebar:state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export function GlassSidebarProvider({
  children,
  defaultOpen = true,
}: GlassSidebarProps & { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(() =>
    typeof window === "undefined" ? defaultOpen : window.innerWidth >= 768 && defaultOpen
  );
  const [isMobile, setIsMobile] = React.useState(
    () => typeof window !== "undefined" && window.innerWidth < 768
  );
  const location = useLocation();

  React.useEffect(() => {
    if (isMobile) setOpen(false);
  }, [location.pathname, isMobile]);

  React.useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      setOpen(mobile ? false : defaultOpen);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [defaultOpen]);

  React.useEffect(() => {
    document.documentElement.style.setProperty(
      "--connected-sidebar-width",
      open ? SIDEBAR_WIDTH : SIDEBAR_WIDTH_ICON
    );
  }, [open]);

  const setOpenState = React.useCallback(
    (value: boolean | ((val: boolean) => boolean)) => {
      const newOpen = typeof value === "function" ? value(open) : value;
      setOpen(newOpen);
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${newOpen}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
    },
    [open]
  );

  const toggleSidebar = React.useCallback(() => {
    setOpenState((prev) => !prev);
  }, [setOpenState]);

  React.useEffect(() => {
    const toggle = () => toggleSidebar();
    window.addEventListener("connected:sidebar-toggle", toggle);
    return () => window.removeEventListener("connected:sidebar-toggle", toggle);
  }, [toggleSidebar]);

  const state = open ? "expanded" : "collapsed";

  const contextValue: GlassSidebarContextValue = React.useMemo(
    () => ({ state, open, setOpen: setOpenState, isMobile, toggleSidebar }),
    [state, open, setOpenState, isMobile, toggleSidebar]
  );

  return (
    <GlassSidebarContext.Provider value={contextValue}>
      <AnimatePresence>
        {isMobile && open && (
          <motion.button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 z-40 bg-black/35 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setOpenState(false)}
          />
        )}
      </AnimatePresence>
      <aside
        className={cn(
          "fixed left-2.5 top-2.5 bottom-2.5 md:left-3 md:top-3 md:bottom-3 z-50 h-[calc(100vh-1.25rem)] md:h-[calc(100vh-1.5rem)] flex flex-col",
          isMobile && !open && "pointer-events-none"
        )}
        style={
          {
            width: isMobile ? (open ? "268px" : "0px") : open ? SIDEBAR_WIDTH : SIDEBAR_WIDTH_ICON,
          } as React.CSSProperties
        }
      >
        {children}
      </aside>
    </GlassSidebarContext.Provider>
  );
}

export function GlassSidebarContent({ className }: React.HTMLAttributes<HTMLDivElement>) {
  const { state, isMobile, open } = useGlassSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <AnimatePresence>
      {(!isMobile || open) && (
        <motion.div
          key="sidebar-surface"
          className={cn("saas-sidebar relative flex-1 flex flex-col overflow-hidden rounded-[26px]", className)}
          initial={isMobile ? { x: -290, opacity: 0 } : false}
          animate={{
            x: 0,
            opacity: 1,
            width: isMobile ? 268 : collapsed ? 72 : 252,
          }}
          exit={isMobile ? { x: -290, opacity: 0 } : undefined}
          transition={{ type: "spring", stiffness: 360, damping: 32 }}
        >
          <div className="flex flex-col h-full overflow-hidden">
            <SidebarHeaderComponent />
            <SidebarNav />
            <SidebarFooterComponent />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SidebarHeaderComponent() {
  const { t } = useTranslation();
  const { state, isMobile, toggleSidebar, setOpen } = useGlassSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <div
      className={cn(
        "flex h-14 shrink-0 items-center justify-between border-b border-black/[0.06] px-3.5 dark:border-white/[0.08]",
        collapsed && "justify-center px-2"
      )}
    >
      <div className={cn("flex items-center gap-2.5 min-w-0", collapsed && "justify-center")}>
        <img
          src="/connected-favicon.png"
          alt="ConnectED"
          className="size-7 shrink-0 rounded-[8px] object-cover ring-1 ring-black/[0.08] dark:ring-white/[0.1]"
        />
        {!collapsed && (
          <span className="text-[15px] font-semibold tracking-tight text-foreground truncate">
            ConnectED
          </span>
        )}
      </div>

      {!isMobile && (
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? t("app_sidebar.expand") : t("app_sidebar.collapse")}
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-[7px] text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]",
            collapsed && "hidden"
          )}
        >
          <ChevronLeft className="size-4" />
        </button>
      )}

      {isMobile && (
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("app_sidebar.close_navigation")}
          className="flex size-8 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

function SidebarNav() {
  const { t } = useTranslation();
  const { state, isMobile, toggleSidebar } = useGlassSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const { sections } = useSidebarMenu();
  const user = useAuthUser<TUser>() as TUser | null;
  const role: TRole | undefined = user?.role;
  const unreadCount = useUnreadMessagesCount();
  const axios = useAxiosInstance();
  const aiStatus = useQuery({
    queryKey: ["ai", "status"],
    queryFn: async () => (await axios.get("/ai/status")).data.data as { state: string },
    staleTime: 30_000,
    retry: false,
  });
  const location = useLocation();

  const canSee = (visible: TRole[]) => isEntryVisible(visible, role);
  const isActive = (href: string) =>
    matchPath({ path: href, end: href === "/" }, location.pathname) !== null;

  return (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3" aria-label={t("app_sidebar.menu")}>
      {collapsed && !isMobile && (
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={t("app_sidebar.expand")}
          className="mx-auto mb-2 flex size-9 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]"
        >
          <ChevronLeft className="size-4 rotate-180" />
        </button>
      )}
      <div className="flex flex-col gap-4">
        {sections.map((section) => {
          const items = section.items.filter(
            (item) =>
              canSee(item.visible) &&
              (item._id !== "ai-assistant" ||
                aiStatus.data?.state === "ready" ||
                aiStatus.data?.state === "limited")
          );
          if (!items.length) return null;
          const hasMatchingGroupTitle =
            items.length === 1 && Boolean(items[0].children) && items[0].label === section.label;

          return (
            <div key={section._id} className="flex flex-col gap-0.5">
              {!collapsed && !hasMatchingGroupTitle && (
                <div className="px-2.5 pb-1 pt-0.5 text-[11px] font-medium text-muted-foreground/80">
                  {section.label}
                </div>
              )}

              <ul className="flex flex-col gap-0.5" role="list">
                {items.map((item) => {
                  if (item.children) {
                    const children = item.children.filter((child) => canSee(child.visible));
                    if (!children.length) return null;
                    return (
                      <GlassNavGroup
                        key={item._id}
                        group={item}
                        items={children}
                        unreadCount={unreadCount}
                        isActive={isActive}
                        collapsed={collapsed}
                      />
                    );
                  }

                  return (
                    <GlassNavItem
                      key={item._id}
                      item={item}
                      unreadCount={unreadCount}
                      isActive={isActive}
                      collapsed={collapsed}
                    />
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

interface GlassNavItemProps {
  item: ISidebarItem;
  unreadCount: number;
  isActive: (href: string) => boolean;
  collapsed: boolean;
}

function GlassNavItem({ item, unreadCount, isActive, collapsed }: GlassNavItemProps) {
  const Icon = item.icon;
  const href = item.href as string;
  const navActive = isActive(href);
  const showBadge = item.badge === "messages" && unreadCount > 0;
  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <li className="relative">
      <NavLink
        to={href}
        end={href === "/"}
        title={collapsed ? item.label : undefined}
        className={cn(
          "flex items-center gap-2.5 w-full rounded-[8px] px-2.5 py-2 text-[13.5px] transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
          navActive
            ? "bg-[#0D9488]/10 text-[#0D9488] font-medium dark:bg-[#20C4B3]/12 dark:text-[#20C4B3]"
            : "text-foreground/75 font-normal hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.05]",
          collapsed && "justify-center px-0"
        )}
        aria-current={navActive ? "page" : undefined}
      >
        <Icon strokeWidth={navActive ? 2 : 1.75} className="size-4 shrink-0" />

        {!collapsed && <span className="truncate flex-1">{item.label}</span>}

        {!collapsed && showBadge && (
          <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0D9488]/15 px-1.5 text-[11px] font-semibold tabular-nums text-[#0D9488] dark:text-[#20C4B3]">
            {badgeLabel}
          </span>
        )}
      </NavLink>

      {collapsed && showBadge && (
        <span className="pointer-events-none absolute right-1.5 top-1.5 size-2 rounded-full bg-[#0D9488]" />
      )}
    </li>
  );
}

interface GlassNavGroupProps {
  group: ISidebarItem;
  items: ISidebarItem[];
  unreadCount: number;
  isActive: (href: string) => boolean;
  collapsed: boolean;
}

function GlassNavGroup({ group, items, unreadCount, isActive, collapsed }: GlassNavGroupProps) {
  const Icon = group.icon;
  const groupActive = items.some((item) => isActive(item.href as string));
  const [open, setOpen] = React.useState(groupActive);

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={collapsed ? group.label : undefined}
        className={cn(
          "flex items-center gap-2.5 w-full rounded-[8px] px-2.5 py-2 text-[13.5px] transition-colors duration-150",
          groupActive
            ? "text-foreground font-medium"
            : "text-foreground/75 font-normal hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.05]",
          collapsed && "justify-center px-0"
        )}
        aria-expanded={open}
      >
        <Icon strokeWidth={1.75} className="size-4 shrink-0" />
        {!collapsed && <span className="truncate flex-1 text-left">{group.label}</span>}
        {!collapsed && (
          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
              open && "rotate-180"
            )}
          />
        )}
      </button>

      {open && !collapsed && (
        <ul
          className="mt-0.5 ml-4 space-y-0.5 border-l border-black/[0.06] pl-2.5 dark:border-white/[0.08]"
          role="list"
        >
          {items.map((item) => (
            <GlassNavItem
              key={item._id}
              item={item}
              unreadCount={unreadCount}
              isActive={isActive}
              collapsed={false}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function SidebarFooterComponent() {
  const { state, isMobile } = useGlassSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const user = useAuthUser<TUser>() as TUser | null;

  if (!user) return null;

  return (
    <div className="shrink-0 border-t border-black/[0.06] p-2.5 dark:border-white/[0.08]">
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-[8px] px-2 py-1.5",
          collapsed && "justify-center px-0"
        )}
      >
        <div className="size-7 shrink-0 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
          {user.profilePhoto ? (
            <img src={user.profilePhoto} alt={user.fullName} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-foreground">
              {user.fullName.charAt(0)}
            </div>
          )}
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-foreground leading-tight">
              {user.fullName}
            </p>
            <p className="truncate text-[11px] capitalize text-muted-foreground leading-tight">
              {user.role}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function GlassSidebar({ defaultOpen = true, className }: GlassSidebarProps) {
  return (
    <GlassSidebarProvider defaultOpen={defaultOpen}>
      <GlassSidebarContent className={className} />
    </GlassSidebarProvider>
  );
}
