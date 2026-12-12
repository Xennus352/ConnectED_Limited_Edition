"use client";

import { NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  BusFront,
  CalendarDays,
  ClipboardCheck,
  House,
  MapPinned,
  Megaphone,
  Route,
  Users,
  ChartPie,
} from "lucide-react";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { TUser } from "@/interfaces/user";
import { cn } from "@/lib/utils";

type DockItem = { to: string; label: string; Icon: typeof House };

const roleItems: Record<string, DockItem[]> = {
  admin: [
    { to: "/", label: "Home", Icon: House },
    { to: "/list/classes", label: "Classes", Icon: ChartPie },
    { to: "/list/teachers", label: "Teachers", Icon: Users },
    { to: "/list/students", label: "Students", Icon: Users },
  ],
  teacher: [
    { to: "/", label: "Home", Icon: House },
    { to: "/list/attendances", label: "Attendance", Icon: ClipboardCheck },
    { to: "/my-timetable", label: "Schedule", Icon: CalendarDays },
    { to: "/list/assignments", label: "Work", Icon: Megaphone },
  ],
  student: [
    { to: "/", label: "Home", Icon: House },
    { to: "/my-timetable", label: "Schedule", Icon: CalendarDays },
    { to: "/list/assignments", label: "Work", Icon: ClipboardCheck },
    { to: "/student/transport", label: "Bus", Icon: BusFront },
  ],
  parent: [
    { to: "/", label: "Home", Icon: House },
    { to: "/my-timetable", label: "Schedule", Icon: CalendarDays },
    { to: "/parent/bus-tracking", label: "Bus", Icon: BusFront },
    { to: "/list/messages", label: "Messages", Icon: Megaphone },
  ],
  driver: [
    { to: "/driver/dashboard", label: "Home", Icon: House },
    { to: "/driver/route", label: "Route", Icon: Route },
    { to: "/driver/map", label: "Map", Icon: MapPinned },
    { to: "/driver/bus", label: "Bus", Icon: BusFront },
  ],
};

roleItems["super-admin"] = roleItems.admin;

/** Floating iOS 18 / HyperOS 4 liquid pill bottom dock with spring active bubble. */
export function MobileRoleNav() {
  const user = useAuthUser<TUser>() as TUser | null;
  const { pathname } = useLocation();
  const items = roleItems[user?.role?.toLowerCase() ?? ""];
  if (!items) return null;

  return (
    <nav aria-label="Primary navigation" className="mobile-role-nav md:hidden">
      {items.map(({ to, label, Icon }) => {
        const isHome = to === "/";
        const isActive = isHome
          ? pathname === "/"
          : pathname === to || pathname.startsWith(to + "/");

        return (
          <NavLink
            key={to}
            to={to}
            end={isHome}
            className={cn("mobile-role-nav__item", isActive && "is-active")}
            aria-current={isActive ? "page" : undefined}
          >
            {isActive && (
              <motion.span
                layoutId="ios18-liquid-dock-pill"
                className="absolute inset-0 rounded-full border border-[hsl(var(--accent-primary)/0.35)] bg-[linear-gradient(135deg,hsl(var(--accent-primary)/0.2),hsl(var(--accent-secondary)/0.14))] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
              />
            )}
            <Icon
              aria-hidden="true"
              size={18}
              strokeWidth={isActive ? 2.2 : 1.75}
              className="relative z-10"
            />
            <span className="relative z-10 text-[10.5px] leading-none">{label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
