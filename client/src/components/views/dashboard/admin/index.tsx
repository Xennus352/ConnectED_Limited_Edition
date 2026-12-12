import React from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  GraduationCap,
  Mail,
  MapPinned,
  School,
  Wrench,
} from "lucide-react";

import {
  UserCards,
  CountUserChart,
  AttendanceChart,
} from "./custom";
import { Calendar } from "../customs";
import EventCards from "@/components/generic/event-cards";
import { useAnalyticsService } from "@/services/analytics";
import { useEventsService } from "@/services/events";
import { useDashboardPreferences } from "@/hooks/useDashboardPreferences";
import { GlassCard } from "@/components/ui/glass/GlassCard";
import { LiquidOrb } from "@/components/ui/glass/LiquidOrb";
import { TiltCard } from "@/components/ui/glass/TiltCard";

const operations = [
  {
    to: "/list/fleet",
    label: "Active Fleet",
    desc: "Live GPS bus tracking",
    Icon: MapPinned,
  },
  {
    to: "/list/timetables",
    label: "Timetables",
    desc: "Class & teacher schedules",
    Icon: CalendarDays,
  },
  {
    to: "/list/classes",
    label: "Classes & Rooms",
    desc: "Manage rooms & capacity",
    Icon: School,
  },
  {
    to: "/list/exams",
    label: "Exams & Grading",
    desc: "Schedules & assessments",
    Icon: GraduationCap,
  },
  {
    to: "/list/maintenance",
    label: "Fleet Maintenance",
    desc: "Service tickets & checks",
    Icon: Wrench,
  },
  {
    to: "/list/messages",
    label: "Messages",
    desc: "Direct staff & parent chat",
    Icon: Mail,
  },
];

const AdminDashboard: React.FC = () => {
  const { getAnalytics } = useAnalyticsService();
  const { getAllEvents } = useEventsService();
  const { preferences } = useDashboardPreferences();

  const { isLoading } = getAnalytics;
  const { data: eventsData, isLoading: isEventsLoading } = getAllEvents;
  const hasRightRail = preferences.showCalendar || preferences.showEvents;

  const today = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {/* Top Balanced Grid: Main Overview + Right Calendar/Events Rail */}
      <div
        className={`grid min-w-0 gap-6 ${
          hasRightRail ? "grid-cols-1 lg:grid-cols-12" : "grid-cols-1"
        }`}
      >
        {/* Left Main Column */}
        <div
          className={`flex min-w-0 flex-col gap-5 ${
            hasRightRail ? "lg:col-span-8" : ""
          }`}
        >
          {/* Clean Liquid 3D Hero (no quick buttons) */}
          <header className="liquid-hero flex items-center justify-between gap-4 p-5 sm:p-6">
            <LiquidOrb className="pointer-events-none absolute -right-4 -top-6 hidden opacity-85 sm:block" />
            <div className="relative z-10 min-w-0">
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Good day, <span className="text-gradient-accent">Admin</span>
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                School overview · {today}
              </p>
            </div>
          </header>

          {/* 4 Equal-Height 3D Liquid Glass KPI Cards */}
          <UserCards loading={isLoading} />

          {/* Balanced Liquid Fluid Charts Row */}
          <div className="grid min-w-0 flex-1 gap-5 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-5">
              <CountUserChart loading={isLoading} />
            </div>
            <div className="min-w-0 xl:col-span-7">
              <AttendanceChart loading={isLoading} />
            </div>
          </div>
        </div>

        {/* Right Rail: Calendar & Events aligned cleanly */}
        {hasRightRail && (
          <aside className="flex min-w-0 flex-col gap-5 lg:col-span-4">
            {preferences.showCalendar && <Calendar />}
            {preferences.showEvents && (
              <div className="flex-1">
                <EventCards
                  data={eventsData?.data}
                  loading={isEventsLoading}
                />
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Full-Width School Operations Hub */}
      <GlassCard padding="md" className="w-full min-w-0">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-foreground">
              School Operations
            </h2>
            <p className="text-xs text-muted-foreground">
              Quick access to daily academic and fleet management tools
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {operations.map(({ to, label, desc, Icon }) => (
            <TiltCard key={to} intensity={3.5} lift={2} className="h-full">
              <Link
                to={to}
                className="glass-subtle flex h-full items-center gap-3.5 rounded-2xl p-4 transition-colors hover:border-[hsl(var(--accent-primary)/0.38)] hover:bg-[hsl(var(--glass-bg-strong))]"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-[hsl(var(--accent-primary)/0.25)] bg-[linear-gradient(135deg,hsl(var(--accent-primary)/0.18),hsl(var(--accent-secondary)/0.12))] text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {label}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {desc}
                  </p>
                </div>
              </Link>
            </TiltCard>
          ))}
        </div>
      </GlassCard>
    </div>
  );
};

export default AdminDashboard;
