"use client";

import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  MessageSquare,
  PlusCircle,
  School,
  ShieldCheck,
} from "lucide-react";
import { motion } from "framer-motion";

import useGsapReveal from "@/hooks/useGsapReveal";
import { useGetAllLessonsByTeacherId } from "@/services/lessons";
import { useExamService } from "@/services/exams";
import { useAssignmentService } from "@/services/assignments";
import { useUnreadMessagesCount } from "@/services/messages";
import { ITeacher } from "@/interfaces/user";
import { ILesson } from "@/interfaces/lesson";
import { IExam } from "@/interfaces/exam";
import { IAssignment } from "@/interfaces/assignment";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp } from "@/components/ui/count-up";
import { GlassCard } from "@/components/ui/glass/GlassCard";
import { LiquidOrb } from "@/components/ui/glass/LiquidOrb";
import { TiltCard } from "@/components/ui/glass/TiltCard";
import { Button } from "@/components/ui/button";

const WEEKDAY_INDEX: Record<string, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

const timeMinutes = (value: Date | string): number => {
  const date = new Date(value);
  return date.getHours() * 60 + date.getMinutes();
};

const reducedGeneric = (fullName?: string): string =>
  fullName?.trim().split(/\s+/)[0] || "";

const greeting = (hour: number): string =>
  hour < 12
    ? "teacher_dashboard.good_morning"
    : hour < 17
      ? "teacher_dashboard.good_afternoon"
      : "teacher_dashboard.good_evening";

const lessonBadgeVariant = (status?: string) =>
  status === "completed" || status === "cancelled"
    ? "neutral"
    : status === "ongoing"
      ? "default"
      : "secondary";

const lessonStatusLabel = (status?: string): string => status || "scheduled";

const TeacherDashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const user = useAuthUser<ITeacher>();
  const root = useGsapReveal<HTMLDivElement>();

  const teacherId = user?._id ?? "";
  const { data: lessons, isLoading: lessonsLoading } =
    useGetAllLessonsByTeacherId(teacherId);
  const { data: exams, isLoading: examsLoading } =
    useExamService().getAllExamsUnpaginated;
  const { data: assignments, isLoading: assignmentsLoading } =
    useAssignmentService().getAllAssignmentsUnpaginated;
  const unreadCount = useUnreadMessagesCount();

  // Asia/Yangon wall-clock parts so greeting/date/today match the school day.
  const nowParts = useMemo(() => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Yangon",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    const hour = parseInt(get("hour"), 10) % 24;
    return {
      weekday: get("weekday").toUpperCase().slice(0, 2) === "SU"
        ? "SUNDAY"
        : get("weekday").toUpperCase(),
      hour,
      minute: parseInt(get("minute"), 10) || 0,
    };
  }, []);

  const todayDay = useMemo(
    () =>
      ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"]
        .find((day) => day.startsWith(nowParts.weekday === "SUNDAY" ? "SU" : nowParts.weekday))
        ?? "MONDAY",
    [nowParts.weekday]
  );

  const allLessons: ILesson[] = useMemo(
    () => (lessons as ILesson[] | undefined) || [],
    [lessons]
  );

  const allExams: IExam[] = useMemo(
    () => (exams as IExam[] | undefined) || [],
    [exams]
  );

  const allAssignments: IAssignment[] = useMemo(
    () => (assignments as IAssignment[] | undefined) || [],
    [assignments]
  );

  const todaysLessons = useMemo(
    () =>
      allLessons
        .filter((lesson) => lesson.day === todayDay)
        .sort((a, b) => timeMinutes(a.startTime) - timeMinutes(b.startTime)),
    [allLessons, todayDay]
  );

  const completedToday = useMemo(
    () => todaysLessons.filter((l) => l.status === "completed").length,
    [todaysLessons]
  );

  const nextLesson = useMemo(() => {
    const now = nowParts.hour * 60 + nowParts.minute;
    const sorted = [...allLessons].sort((a, b) => {
      const ai = (WEEKDAY_INDEX[a.day] ?? 9) * 1440 + timeMinutes(a.startTime);
      const bi = (WEEKDAY_INDEX[b.day] ?? 9) * 1440 + timeMinutes(b.startTime);
      return ai - bi;
    });
    const nowIndex = (WEEKDAY_INDEX[todayDay] ?? 0) * 1440 + now;
    return (
      sorted.find(
        (l) =>
          (WEEKDAY_INDEX[l.day] ?? 0) * 1440 + timeMinutes(l.startTime) > nowIndex
      ) ?? sorted[0]
    );
  }, [allLessons, todayDay, nowParts]);

  const upcomingExams = useMemo(() => {
    const now = new Date().getTime();
    return allExams
      .filter((exam) => new Date(exam.startTime).getTime() >= now)
      .sort(
        (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      )
      .slice(0, 3);
  }, [allExams]);

  const dueAssignments = useMemo(() => {
    const now = new Date().getTime();
    return allAssignments
      .filter((item) => new Date(item.dueDate).getTime() >= now)
      .sort(
        (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      )
      .slice(0, 3);
  }, [allAssignments]);

  const headerDate = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Yangon",
      }).format(new Date()),
    [i18n.language]
  );

  const quickActions = [
    {
      href: "/list/lessons",
      icon: CalendarDays,
      label: t("teacher_dashboard.new_lesson"),
    },
    {
      href: "/list/exams",
      icon: GraduationCap,
      label: t("teacher_dashboard.new_exam"),
    },
    {
      href: "/list/assignments",
      icon: FileText,
      label: t("teacher_dashboard.new_assignment"),
    },
    {
      href: "/list/attendances",
      icon: ClipboardCheck,
      label: t("teacher_dashboard.take_attendance"),
    },
  ];

  const metricCards = [
    {
      href: "/list/lessons",
      label: t("teacher_dashboard.classes_today"),
      value: todaysLessons.length,
      icon: CalendarDays,
      accent: "text-emerald-600",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/20",
    },
    {
      href: "/list/lessons",
      label: t("teacher_dashboard.completed_today"),
      value: completedToday,
      icon: CheckCircle2,
      accent: "text-emerald-500",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/20",
    },
    {
      href: "/list/exams",
      label: t("teacher_dashboard.exams_coming"),
      value: allExams.filter(
        (exam) => new Date(exam.startTime).getTime() >= new Date().getTime()
      ).length,
      icon: GraduationCap,
      accent: "text-amber-500",
      bg: "bg-amber-500/10",
      border: "border-amber-500/20",
    },
    {
      href: "/list/assignments",
      label: t("teacher_dashboard.assignments_active"),
      value: allAssignments.filter(
        (item) => new Date(item.dueDate).getTime() >= new Date().getTime()
      ).length,
      icon: FileText,
      accent: "text-sky-500",
      bg: "bg-sky-500/10",
      border: "border-sky-500/20",
    },
    {
      href: "/list/messages",
      label: t("teacher_dashboard.unread_messages"),
      value: unreadCount,
      icon: MessageSquare,
      accent: "text-rose-500",
      bg: "bg-rose-500/10",
      border: "border-rose-500/20",
    },
  ];

  const showMetrics = lessonsLoading || examsLoading || assignmentsLoading;

  return (
    <motion.div
      ref={root}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="flex min-w-0 flex-col gap-6"
    >
      {/* Premium Header ----------------------------------------------------- */}
      <header className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start sm:justify-between sm:p-7 lg:p-8">
        <div className="relative z-10 min-w-0 flex flex-col gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 uppercase tracking-wider">
            <ShieldCheck className="h-3.5 w-3.5" />
            Teacher Workspace
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl [overflow-wrap:anywhere]">
            {t(greeting(nowParts.hour))},{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-400">
              {reducedGeneric(user?.fullName)}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {headerDate} · {allLessons.length} lesson{allLessons.length !== 1 ? "s" : ""} this week
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              to={action.href}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-card border border-muted px-4 py-2 text-sm font-medium text-foreground hover:bg-emerald-500/5 hover:border-emerald-200 transition-colors"
            >
              <action.icon className="size-4 text-emerald-600" />
              <span>{action.label}</span>
            </Link>
          ))}
        </div>
      </header>

      {/* Metrics ----------------------------------------------------------- */}
      <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-5 xl:gap-5 lg:p-7 xl:p-8">
        {showMetrics
          ? metricCards.map((_card, index) => (
              <div key={index} className="glass-strong p-5 h-full">
                <Skeleton className="h-[72px] rounded-[18px]" />
              </div>
            ))
          : metricCards.map((card, index) => (
              <motion.div
                key={card.href + card.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08, duration: 0.4 }}
                className="h-full"
              >
                <TiltCard intensity={3} lift={2} glare={false} className="h-full">
                  <Link
                    to={card.href}
                    className="glass-strong flex h-full flex-col justify-between p-5 rounded-[22px]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl {card.bg} {card.accent}">
                        <card.icon className="size-5" />
                      </div>
                      <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="mt-4 line-clamp-1 text-xs font-medium text-muted-foreground">
                      {card.label}
                    </p>
                    <div className="mt-2 font-display text-3xl font-bold leading-none tabular-nums tracking-tight text-foreground">
                      <CountUp value={card.value} />
                    </div>
                  </Link>
                </TiltCard>
              </motion.div>
            ))}
      </div>

      <div className="grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-3 lg:p-7 xl:p-8">
        {/* LEFT: Today's Classes ------------------------------------------ */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
          className="lg:col-span-2 xl:col-span-2 flex flex-col gap-4"
        >
          <GlassCard variant="strong" padding="lg" className="h-full">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <CalendarDays className="h-4 w-4 text-emerald-600" />
                <h3 className="font-semibold tracking-tight text-foreground">
                  {t("teacher_dashboard.todays_classes")}
                </h3>
              </div>
              <Link
                to="/list/lessons"
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-500 transition-colors"
              >
                {t("teacher_dashboard.view_all")}
                <ChevronRight className="ml-1 size-3" />
              </Link>
            </div>

            {nextLesson && !lessonsLoading ? (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
                <Clock className="h-4 w-4 shrink-0 text-emerald-600" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                    {t("teacher_dashboard.next_class")}
                  </p>
                  <p className="text-sm font-medium text-foreground leading-none">
                    {nextLesson.name || nextLesson.subject?.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {nextLesson.class?.name ? `${nextLesson.class.name} · ` : ""}
                    {t(`week_days.${nextLesson.day.toLowerCase()}`)} ·{" "}
                    {format(new Date(nextLesson.startTime), "hh:mm a")} –{" "}
                    {format(new Date(nextLesson.endTime), "hh:mm a")}
                  </p>
                </div>
              </div>
            ) : null}

            {lessonsLoading ? (
              <div className="flex flex-col gap-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-[14px]" />
                ))}
              </div>
            ) : todaysLessons.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30">
                <School className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  {t("teacher_dashboard.no_classes_today")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[hsl(var(--glass-border-weak))]">
                {todaysLessons.slice(0, 5).map((lesson: ILesson) => (
                  <li
                    key={lesson._id}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10">
                        <Clock className="h-3.5 w-3.5 text-emerald-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {lesson.name || lesson.subject?.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground leading-none">
                          {lesson.class?.name
                            ? `${lesson.class.name} · `
                            : ""}
                          {format(new Date(lesson.startTime), "hh:mm a")} –{" "}
                          {format(new Date(lesson.endTime), "hh:mm a")}
                        </p>
                      </div>
                    </div>
                    <Badge variant={lessonBadgeVariant(lesson.status)} className="shrink-0">
                      {t(`lesson_form.${lessonStatusLabel(lesson.status)}`)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </motion.div>

        {/* RIGHT: Upcoming Exams & Assignments ----------------------------- */}
        <div className="flex flex-col gap-4 lg:col-span-1 xl:col-span-1">
          <GlassCard variant="strong" padding="lg" className="flex-1">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="h-4 w-4 text-amber-600" />
                <h3 className="font-semibold tracking-tight text-foreground">
                  {t("teacher_dashboard.upcoming_exams")}
                </h3>
              </div>
              <Link
                to="/list/exams"
                className="text-xs font-semibold text-amber-600 hover:text-amber-500 transition-colors"
              >
                {t("teacher_dashboard.view_all")}
                <ChevronRight className="ml-1 size-3" />
              </Link>
            </div>
            {examsLoading ? (
              <Skeleton className="h-40 rounded-[18px]" />
            ) : upcomingExams.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30">
                <GraduationCap className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  {t("teacher_dashboard.no_exams")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[hsl(var(--glass-border-weak))]">
                {upcomingExams.map((exam) => (
                  <li key={exam._id} className="py-3 first:pt-0 last:pb-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {exam.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground leading-none">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{format(new Date(exam.startTime), "MMMM dd, hh:mm a")}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>

          <GlassCard variant="strong" padding="lg" className="flex-1 mt-0 lg:mt-0">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-sky-600" />
                <h3 className="font-semibold tracking-tight text-foreground">
                  {t("teacher_dashboard.assignments_due")}
                </h3>
              </div>
              <Link
                to="/list/assignments"
                className="text-xs font-semibold text-sky-600 hover:text-sky-500 transition-colors"
              >
                {t("teacher_dashboard.view_all")}
                <ChevronRight className="ml-1 size-3" />
              </Link>
            </div>
            {assignmentsLoading ? (
              <Skeleton className="h-40 rounded-[18px]" />
            ) : dueAssignments.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30">
                <FileText className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  {t("teacher_dashboard.no_assignments")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[hsl(var(--glass-border-weak))]">
                {dueAssignments.map((item) => (
                  <li key={item._id} className="py-3 first:pt-0 last:pb-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground leading-none">
                      <BellRing className="h-3.5 w-3.5" />
                      <span>
                        {new Date(item.dueDate).getTime() < Date.now() ? "Overdue" : "Due "}
                        {format(new Date(item.dueDate), "MMMM dd, yyyy")}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      </div>
    </motion.div>
  );
};

export default TeacherDashboard;
