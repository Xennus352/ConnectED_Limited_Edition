"use client";

import React, { useLayoutEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import gsap from "gsap";
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  MessageSquare,
  PlusCircle,
  School,
} from "lucide-react";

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
import { GlassCard } from "@/components/ui/glass/GlassCard";
import { LiquidOrb } from "@/components/ui/glass/LiquidOrb";
import { TiltCard } from "@/components/ui/glass/TiltCard";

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

const isReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

const reducedGeneric = (fullName?: string): string =>
  fullName?.trim().split(/\s+/)[0] || "";

const greeting = (hour: number): string =>
  hour < 12
    ? "teacher_dashboard.good_morning"
    : hour < 17
      ? "teacher_dashboard.good_afternoon"
      : "teacher_dashboard.good_evening";

/** Subtle GSAP count-up used for the real-data metric numbers. */
const CountUp: React.FC<{ value: number; duration?: number }> = ({
  value,
  duration = 0.9,
}) => {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (isReducedMotion()) {
      el.textContent = String(value);
      return;
    }
    const state = { n: 0 };
    const tween = gsap.to(state, {
      n: value,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        if (el) el.textContent = String(Math.round(state.n));
      },
    });
    return () => void tween.kill();
  }, [value, duration]);

  return <span ref={ref}>0</span>;
};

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
      accent: "text-primary",
      bg: "bg-primary/10",
      border: "border-primary/20",
    },
    {
      href: "/list/lessons",
      label: t("teacher_dashboard.completed_today"),
      value: completedToday,
      icon: CheckCircle2,
      accent: "text-success",
      bg: "bg-success/10",
      border: "border-success/20",
    },
    {
      href: "/list/exams",
      label: t("teacher_dashboard.exams_coming"),
      value: allExams.filter(
        (exam) => new Date(exam.startTime).getTime() >= new Date().getTime()
      ).length,
      icon: GraduationCap,
      accent: "text-warning",
      bg: "bg-warning/10",
      border: "border-warning/20",
    },
    {
      href: "/list/assignments",
      label: t("teacher_dashboard.assignments_active"),
      value: allAssignments.filter(
        (item) => new Date(item.dueDate).getTime() >= new Date().getTime()
      ).length,
      icon: FileText,
      accent: "text-primary",
      bg: "bg-primary/10",
      border: "border-primary/20",
    },
    {
      href: "/list/messages",
      label: t("teacher_dashboard.unread_messages"),
      value: unreadCount,
      icon: MessageSquare,
      accent: "text-error",
      bg: "bg-error/10",
      border: "border-error/20",
    },
  ];

  const showMetrics = lessonsLoading || examsLoading || assignmentsLoading;

  return (
    <div ref={root} className="flex min-w-0 flex-col gap-6">
      {/* Liquid 3D Glass Hero -------------------------------------------- */}
      <header className="liquid-hero flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <LiquidOrb className="pointer-events-none absolute -right-4 -top-6 hidden opacity-85 sm:block" />
        <div className="relative z-10 min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-3xl">
            {t(greeting(nowParts.hour))},{" "}
            <span className="text-gradient-accent">{reducedGeneric(user?.fullName)}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Teacher workspace · {headerDate}
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          {quickActions.slice(0, 3).map((action) => (
            <Link
              key={action.href}
              to={action.href}
              className="glass inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-foreground hover:text-primary"
            >
              <PlusCircle className="size-3.5 text-primary" />
              <span>{action.label}</span>
            </Link>
          ))}
        </div>
      </header>

      {/* Metrics --------------------------------------------------------- */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {showMetrics
          ? metricCards.map((_card, index) => (
              <div key={index} className="glass-strong p-4">
                <Skeleton className="h-[68px] rounded-xl" />
              </div>
            ))
          : metricCards.map((card) => (
              <TiltCard key={card.href + card.label} intensity={4.5} lift={3} className="h-full">
                <Link
                  to={card.href}
                  className="glass-strong flex h-full flex-col justify-between p-4"
                >
                  <p className="line-clamp-1 text-xs font-medium text-muted-foreground">
                    {card.label}
                  </p>
                  <div className="mt-3 font-display text-2xl font-bold leading-none tabular-nums tracking-tight text-foreground">
                    <CountUp value={card.value} />
                  </div>
                </Link>
              </TiltCard>
            ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        {/* LEFT: today's classes ---------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-4">
          <GlassCard variant="strong" padding="md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" />
                <h3 className="font-semibold tracking-tight">{t("teacher_dashboard.todays_classes")}</h3>
              </div>
              <Link
                to="/list/lessons"
                className="text-xs font-medium text-primary hover:underline"
              >
                {t("teacher_dashboard.view_all")}
              </Link>
            </div>

            {nextLesson && !lessonsLoading ? (
              <div className="mb-2 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                <span className="shrink-0 font-semibold text-primary">
                  {t("teacher_dashboard.next_class")}
                </span>
                <span className="truncate text-muted-foreground">
                  {nextLesson.name || nextLesson.subject?.name}
                  {nextLesson.class?.name ? ` · ${nextLesson.class.name}` : ""} ·{" "}
                  {t(`week_days.${nextLesson.day.toLowerCase()}`)},{" "}
                  {format(new Date(nextLesson.startTime), "hh:mm a")}
                </span>
              </div>
            ) : null}
            {lessonsLoading ? (
              <div className="flex flex-col gap-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-lg" />
                ))}
              </div>
            ) : todaysLessons.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-8 text-center">
                <School className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  {t("teacher_dashboard.no_classes_today")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {todaysLessons.slice(0, 5).map((lesson: ILesson) => (
                  <li
                    key={lesson._id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-16 shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                        {format(new Date(lesson.startTime), "hh:mm a")}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {lesson.name || lesson.subject?.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {lesson.class?.name
                            ? `${lesson.class.name} · `
                            : ""}
                          {format(new Date(lesson.startTime), "hh:mm a")} –{" "}
                          {format(new Date(lesson.endTime), "hh:mm a")}
                        </p>
                      </div>
                    </div>
                    <Badge variant={lessonBadgeVariant(lesson.status)}>
                      {t(`lesson_form.${lessonStatusLabel(lesson.status)}`)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>

        {/* RIGHT: deadlines + activity ----------------------------------- */}
        <div className="flex min-w-0 flex-col gap-4 lg:min-w-[340px]">
          <GlassCard variant="strong" padding="md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-warning" />
                <h3 className="font-semibold tracking-tight">{t("teacher_dashboard.upcoming_exams")}</h3>
              </div>
              <Link
                to="/list/exams"
                className="text-xs font-medium text-primary hover:underline"
              >
                {t("teacher_dashboard.view_all")}
              </Link>
            </div>
            {examsLoading ? (
              <Skeleton className="h-40 rounded-xl" />
            ) : upcomingExams.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-8 text-center">
                <GraduationCap className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  {t("teacher_dashboard.no_exams")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {upcomingExams.map((exam) => (
                  <li key={exam._id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="truncate text-sm font-medium text-foreground">{exam.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      {format(new Date(exam.startTime), "MMMM dd, hh:mm a")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>

          <GlassCard variant="strong" padding="md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <h3 className="font-semibold tracking-tight">{t("teacher_dashboard.assignments_due")}</h3>
              </div>
              <Link
                to="/list/assignments"
                className="text-xs font-medium text-primary hover:underline"
              >
                {t("teacher_dashboard.view_all")}
              </Link>
            </div>
            {assignmentsLoading ? (
              <Skeleton className="h-40 rounded-xl" />
            ) : dueAssignments.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-8 text-center">
                <FileText className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  {t("teacher_dashboard.no_assignments")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {dueAssignments.map((item) => (
                  <li key={item._id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <BellRing className="h-3.5 w-3.5" />
                      {format(new Date(item.dueDate), "MMMM dd, yyyy")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;
