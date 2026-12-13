import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Award,
  BookOpen,
  CalendarDays,
  Clock3,
  MapPin,
  UserRound,
  ShieldCheck,
} from "lucide-react";
import { motion } from "framer-motion";

import useAxiosInstance from "@/api";
import { GlassCard, GlassCardTitle } from "@/components/ui/glass/GlassCard";
import { LiquidOrb } from "@/components/ui/glass/LiquidOrb";
import { TiltCard } from "@/components/ui/glass/TiltCard";
import { CountUp } from "@/components/ui/count-up";
import { Button } from "@/components/ui/button";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import type { TUser } from "@/interfaces/user";
import { dayInYangon, formatTime, minutesOf, useStudentTimetable, type StudentLesson } from "@/hooks/useStudentTimetable";
import StudentCalendar from "./customs/calendar";

type AcademicItem = { _id: string; name: string; startTime?: string; dueDate?: string; lesson?: { name?: string; subject?: { name?: string }; class?: { name?: string } } };
type SchoolEvent = { _id: string; name: string; description?: string; startDate: string; endDate?: string; class?: { name?: string } };
type Summary = { todayLessons: number; upcomingExams: number; upcomingAssignments: number; attendanceRate: number | null; attendanceRecords: number };
const recordsFrom = <T,>(data: unknown): T[] => {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object" && Array.isArray((data as { data?: unknown }).data)) return (data as { data: T[] }).data;
  return [];
};
const ymdYangon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yangon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const StudentDashboard = () => {
  const { t } = useTranslation();
  const axios = useAxiosInstance();
  const user = useAuthUser<TUser>() as TUser | null;
  const timetable = useStudentTimetable();
  const summary = useQuery({ queryKey: ["student", "dashboard-summary"], queryFn: async () => (await axios.get("/student/dashboard-summary")).data.data as Summary, staleTime: 60_000, retry: 1 });
  const day = dayInYangon();
  const todayLessons = (timetable.data ?? []).filter((lesson) => lesson.day.toUpperCase() === day && !["CANCELLED", "CANCELED"].includes(String(lesson.status).toUpperCase())).sort((a, b) => (minutesOf(a.startTime) ?? 0) - (minutesOf(b.startTime) ?? 0));
  const todayDate = ymdYangon();
  const exams = useQuery({ queryKey: ["student", "dashboard-exams", todayDate], queryFn: async () => recordsFrom<AcademicItem>((await axios.get("/exams", { params: { page: 1, limit: 3, startsAfter: todayDate } })).data?.data), staleTime: 60_000, retry: 1 });
  const assignments = useQuery({ queryKey: ["student", "dashboard-assignments", todayDate], queryFn: async () => recordsFrom<AcademicItem>((await axios.get("/assignments", { params: { page: 1, limit: 3, dueAfter: todayDate } })).data?.data), staleTime: 60_000, retry: 1 });
  const events = useQuery({ queryKey: ["student", "dashboard-events"], queryFn: async () => recordsFrom<SchoolEvent>((await axios.get("/events", { params: { page: 1, limit: 20 } })).data?.data).filter((event) => new Date(event.startDate).getTime() >= Date.now()).slice(0, 3), staleTime: 60_000, retry: 1 });
  const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "Asia/Yangon" }).format(new Date());
  const stats = [
    { title: t("student_portal.today_classes", "Today's classes"), value: summary.data?.todayLessons, icon: CalendarDays, accent: "text-violet-600", bg: "bg-violet-500/10" },
    { title: t("student_portal.upcoming_exams", "Upcoming exams"), value: summary.data?.upcomingExams, icon: Award, accent: "text-violet-600", bg: "bg-violet-500/10" },
    { title: t("student_portal.upcoming_homework", "Homework due"), value: summary.data?.upcomingAssignments, icon: BookOpen, accent: "text-violet-600", bg: "bg-violet-500/10" },
    { title: t("student_portal.attendance", "Attendance"), value: summary.data?.attendanceRate == null ? "—" : `${summary.data.attendanceRate}%`, icon: ShieldCheck, accent: "text-violet-600", bg: "bg-violet-500/10" },
  ];

  const dataState = (loading: boolean, error: boolean, empty: boolean, emptyText: string) => loading ? <div className="h-16 animate-pulse rounded-lg bg-muted"/> : error ? <p className="py-4 text-sm text-muted-foreground">{t("common.failed_to_load", "Could not load this information.")}</p> : empty ? <p className="py-4 text-sm text-muted-foreground">{emptyText}</p> : null;
  const academicCard = (title: string, link: string, items: AcademicItem[], loading: boolean, error: boolean, type: "exam" | "assignment") => (
    <GlassCard variant="strong" padding="md" key={type}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GlassCardTitle className="text-base">{title}</GlassCardTitle>
          <Link to={link} className="shrink-0 text-xs font-medium text-violet-600 hover:text-violet-500 transition-colors">
            {t("common.view_all", "View all")}
            <ChevronRight className="ml-1 size-3" />
          </Link>
        </div>
      </div>
      {dataState(loading, error, items.length === 0, type === "exam" ? t("student_portal.no_upcoming_exams", "No upcoming exams.") : t("student_portal.no_upcoming_homework", "No upcoming homework.")) ?? (
        <ul className="divide-y">{items.map((item) => {
          const date = type === "exam" ? item.startTime : item.dueDate;
          return <li key={item._id} className="py-3 first:pt-0 last:pb-0"><Link to={link} className="font-medium hover:text-violet-600">{item.name}</Link><p className="mt-1 text-xs text-muted-foreground">{item.lesson?.subject?.name ?? item.lesson?.name ?? ""}{item.lesson?.class?.name ? ` · ${item.lesson.class.name}` : ""}</p>{date && <time className="mt-1 block text-xs text-muted-foreground">{new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(date))}</time>}</li>;
        })}</ul>
      )}
    </GlassCard>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-6 p-6 sm:p-7 lg:p-8"
    >
      {/* Premium Header ----------------------------------------------------- */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="relative z-10 min-w-0 flex flex-col gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-600 uppercase tracking-wider">
            <ShieldCheck className="h-3.5 w-3.5" />
            Student Portal
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("student_dashboard.welcome", "Welcome back")},{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-600 via-violet-500 to-violet-400">
              {user?.fullName ?? user?.username}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Student portal · {dateLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="rounded-xl border-violet-200 text-violet-600 hover:bg-violet-500/5">
            <Link to="/my-timetable">
              <CalendarDays className="size-3.5" />
              Timetable
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild className="rounded-xl border-violet-200 text-violet-600 hover:bg-violet-500/5">
            <Link to="/profile">
              <UserRound className="size-3.5" />
              {t("app_sidebar.profile", "Profile")}
            </Link>
          </Button>
        </div>
      </header>

      {/* KPI Cards --------------------------------------------------------- */}
      <section aria-label={t("student_portal.quick_stats", "Quick statistics")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ title, value }, index) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08, duration: 0.4 }}
            className="h-full"
          >
            <TiltCard intensity={3} lift={2} glare={false} className="h-full">
              <div className="glass-strong flex h-full flex-col justify-between p-5 sm:p-6 rounded-[22px]">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl {stats.find(s => s.title === title)?.bg} {stats.find(s => s.title === title)?.accent}">
                    {stats.find(s => s.title === title)?.icon}
                  </div>
                  <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="mt-4 truncate text-xs font-medium text-muted-foreground">
                  {title}
                </p>
                {summary.isLoading ? (
                  <div className="mt-3 h-7 w-12 animate-pulse rounded bg-black/[0.06] dark:bg-white/[0.08]" />
                ) : summary.isError ? (
                  <p className="mt-3 text-xl font-semibold text-muted-foreground">—</p>
                ) : (
                  <p className="mt-1 font-display text-3xl font-bold leading-none tabular-nums tracking-tight text-foreground">
                    <CountUp value={typeof value === "number" ? value : 0} />
                  </p>
                )}
              </div>
            </TiltCard>
          </motion.div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          <GlassCard variant="strong" padding="md"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><GlassCardTitle className="text-lg">{t("student_portal.todays_schedule", "Today's schedule")}</GlassCardTitle><p className="mt-1 text-sm text-muted-foreground">{t("student_portal.todays_schedule_subtitle", "Your lessons for today, in school time.")}</p></div><Link to="/my-timetable" className="text-sm font-medium text-violet-600 hover:text-violet-500 transition-colors">{t("student_portal.full_timetable", "Full weekly timetable →")} <ChevronRight className="ml-1 size-3" /></Link></div>
          {timetable.isLoading ? <div className="space-y-3">{[0, 1, 2].map((key) => <div key={key} className="h-14 animate-pulse rounded-lg bg-muted"/>)}</div> : timetable.isError ? <p className="py-4 text-sm text-muted-foreground">{t("common.failed_to_load", "Could not load this information.")}</p> : todayLessons.length ? <ol className="divide-y">{todayLessons.map((lesson) => <TodayLesson key={lesson._id ?? lesson.id} lesson={lesson}/>)}</ol> : <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30"><MapPin className="h-8 w-8 text-muted-foreground/30" /><p className="text-sm text-muted-foreground">{t("student_portal.no_lessons_today", "No lessons are scheduled for today.")}</p></div>}
          </GlassCard>
          <section className="grid gap-4 md:grid-cols-2" aria-label={t("student_portal.academic_overview", "Academic overview")}>
            {academicCard(t("student_portal.upcoming_exams", "Upcoming exams"), "/list/exams", exams.data ?? [], exams.isLoading, exams.isError, "exam")}
            {academicCard(t("student_portal.homework", "Assignments / homework"), "/list/assignments", assignments.data ?? [], assignments.isLoading, assignments.isError, "assignment")}
          </section>
        </div>
        <aside className="min-w-0 space-y-6 xl:col-span-4">
          <section aria-label={t("student_portal.calendar", "Calendar")}><h2 className="mb-2 px-1 text-base font-semibold">{t("student_portal.calendar", "Calendar")}</h2><StudentCalendar/></section>
          <GlassCard variant="strong" padding="md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <GlassCardTitle className="text-base">{t("admin_dashboard.events", "Events")}</GlassCardTitle>
                <Link to="/list/events" className="text-xs font-medium text-violet-600 hover:text-violet-500 transition-colors">{t("common.view_all", "View all")} <ChevronRight className="ml-1 size-3" /></Link>
              </div>
            </div>
            {dataState(events.isLoading, events.isError, events.data?.length === 0, t("admin_dashboard.no_data_available", "No Data Available")) ?? (
              <ul className="divide-y">{events.data?.map((event) => <li key={event._id} className="py-3 first:pt-0 last:pb-0"><Link to={`/list/events/${event._id}`} className="font-medium hover:text-violet-600">{event.name}</Link>{event.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{event.description}</p>}<time className="mt-2 block text-xs text-muted-foreground">{new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(event.startDate))}</time></li>)}</ul>
            )}
          </GlassCard>
        </aside>
      </div>
    </motion.div>
  );
};

const ChevronRight = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const TodayLesson = ({ lesson }: { lesson: StudentLesson }) => {
  const { t } = useTranslation();
  const start = minutesOf(lesson.startTime);
  const end = minutesOf(lesson.endTime);
  return <li className="flex flex-col gap-2 py-3 first:pt-0 sm:flex-row sm:items-center sm:gap-4"><div className="w-28 shrink-0 text-sm font-semibold tabular-nums text-violet-600">{start === null ? "—" : formatTime(start)}{end !== null && <span className="block text-xs font-normal text-muted-foreground">{t("student_portal.to", "to")} {formatTime(end)}</span>}</div><div className="min-w-0 flex-1"><p className="font-medium">{lesson.subject?.name || lesson.name}{lesson.class?.name && <span className="font-normal text-muted-foreground"> · {lesson.class.name}</span>}</p><p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">{lesson.teacher?.fullName && <span>{lesson.teacher.fullName}</span>}{lesson.room?.name && <span className="inline-flex items-center gap-1"><MapPin size={12}/>{lesson.room.name}</span>}</p></div></li>;
};

export default StudentDashboard;
