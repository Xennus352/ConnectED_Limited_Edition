import React from "react";
import { Link } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import {
  BusFront,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  FileText,
  UserRound,
} from "lucide-react";
import { motion } from "framer-motion";

import Loading from "./loading";
import { IParent, IStudent } from "@/interfaces/user";
import { IExam } from "@/interfaces/exam";
import { IAssignment } from "@/interfaces/assignment";
import { IAttendance } from "@/interfaces/attendance";
import { useExamService } from "@/services/exams";
import { useAssignmentService } from "@/services/assignments";
import { useAttendancesService } from "@/services/attendances";
import { GlassCard } from "@/components/ui/glass/GlassCard";
import { LiquidOrb } from "@/components/ui/glass/LiquidOrb";
import { TiltCard } from "@/components/ui/glass/TiltCard";
import { CountUp } from "@/components/ui/count-up";
import { Button } from "@/components/ui/button";

const dateLabel = (value?: string | Date) => {
  if (!value) return "TBA";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "TBA"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
};

const headerDate = () =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

const ParentDashboard: React.FC = () => {
  const user = useAuthUser() as IParent;
  const { getAllExams } = useExamService();
  const { getAllAssignments } = useAssignmentService();
  const { getAllAttendances } = useAttendancesService();
  const children = user?.children ?? [];
  const exams: IExam[] = getAllExams.data?.data ?? [];
  const assignments: IAssignment[] = getAllAssignments.data?.data ?? [];
  const attendances: IAttendance[] = getAllAttendances.data?.data ?? [];
  const loading = getAllExams.isLoading || getAllAssignments.isLoading || getAllAttendances.isLoading;
  const childNamesInClass = (classId?: string) =>
    children.filter((child) => child.class?._id === classId).map((child) => child.fullName).join(", ");

  if (loading) return <Loading />;

  const kpis = [
    { label: "Linked children", value: children.length, icon: UserRound, accent: "text-blue-600", bg: "bg-blue-500/10" },
    { label: "Upcoming exams", value: getAllExams.data?.meta?.total ?? exams.length, icon: CalendarDays, accent: "text-blue-600", bg: "bg-blue-500/10" },
    { label: "Active homework", value: getAllAssignments.data?.meta?.total ?? assignments.length, icon: CheckCircle2, accent: "text-blue-600", bg: "bg-blue-500/10" },
    { label: "Attendance updates", value: attendances.length, icon: CheckCircle2, accent: "text-blue-600", bg: "bg-blue-500/10" },
  ];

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
          <div className="inline-flex items-center gap-2 rounded-xl bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-600 uppercase tracking-wider">
            <span className="h-3.5 w-3.5" />
            Family Overview
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Welcome,{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-blue-500 to-blue-400">
              {user?.fullName?.split(" ")[0] ?? "Parent"}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {children.length} {children.length === 1 ? "child" : "children"} linked · {headerDate()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="rounded-xl border-blue-200 text-blue-600 hover:bg-blue-500/5">
            <Link to="/my-timetable">
              <CalendarDays className="size-3.5" />
              Schedule
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild className="rounded-xl border-blue-200 text-blue-600 hover:bg-blue-500/5">
            <Link to="/parent/bus-tracking">
              <BusFront className="size-3.5" />
              Bus tracking
            </Link>
          </Button>
        </div>
      </header>

      {/* KPI Cards --------------------------------------------------------- */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item, index) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08, duration: 0.4 }}
            className="h-full"
          >
            <TiltCard intensity={3} lift={2} glare={false} className="h-full">
              <div className="glass-strong flex h-full flex-col justify-between p-5 rounded-[22px]">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl {item.bg} {item.accent}">
                    <item.icon className="size-5" />
                  </div>
                  <span className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="mt-4 truncate text-xs font-medium text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-1 font-display text-3xl font-bold leading-none tabular-nums tracking-tight text-foreground">
                  <CountUp value={item.value} />
                </p>
              </div>
            </TiltCard>
          </motion.div>
        ))}
      </section>

      {/* Main Grid ---------------------------------------------------------- */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Primary 8 Columns: Upcoming Exams & Assignments */}
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <GlassCard padding="lg" className="h-full">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                Upcoming exams
              </h2>
              <Link to="/list/exams" className="text-xs font-semibold text-blue-600 hover:text-blue-500 transition-colors">
                View all
                <ChevronRight className="ml-1 size-3" />
              </Link>
            </div>
            {exams.length ? (
              <ul className="divide-y divide-[hsl(var(--glass-border-weak))]">
                {exams.slice(0, 4).map((exam) => (
                  <li key={exam._id} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{exam.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground leading-none">
                        {exam.lesson?.name ?? "Class exam"} · {exam.lesson?.class?.name ?? "Class"}
                        {childNamesInClass(exam.lesson?.class?._id)
                          ? ` · ${childNamesInClass(exam.lesson?.class?._id)}`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                      {dateLabel(exam.startTime)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30">
                <CalendarDays className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  No exams are scheduled right now.
                </p>
              </div>
            )}
          </GlassCard>

          <GlassCard padding="lg" className="h-full mt-0 lg:mt-0">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                Assignments & homework
              </h2>
              <Link to="/list/assignments" className="text-xs font-semibold text-blue-600 hover:text-blue-500 transition-colors">
                View all
                <ChevronRight className="ml-1 size-3" />
              </Link>
            </div>
            {assignments.length ? (
              <ul className="divide-y divide-[hsl(var(--glass-border-weak))]">
                {assignments.slice(0, 4).map((assignment) => (
                  <li key={assignment._id} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{assignment.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground leading-none">
                        {assignment.lesson?.name ?? "Assignment"} · {assignment.lesson?.class?.name ?? "Class"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                      Due {dateLabel(assignment.dueDate)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30">
                <FileText className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  No assignments listed right now.
                </p>
              </div>
            )}
          </GlassCard>
        </div>

        {/* Right 4 Columns: Children & Recent Attendance */}
        <aside className="min-w-0 space-y-6 lg:col-span-4">
          <GlassCard padding="lg" className="h-full">
            <h2 className="mb-4 text-sm font-semibold tracking-tight text-foreground">
              Your children
            </h2>
            {children.length ? (
              <ul className="divide-y divide-[hsl(var(--glass-border-weak))]">
                {children.map((child: IStudent) => (
                  <li key={child._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-black/[0.04] text-xs font-semibold text-foreground dark:bg-white/[0.06]">
                      {child.profilePhoto ? (
                        <img src={child.profilePhoto} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex items-center justify-center h-full w-full">
                          {child.fullName?.charAt(0) || <UserRound size={15} />}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{child.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {child.class?.name ?? "Unassigned"}
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-xs font-semibold text-blue-600 capitalize">
                      {child.status ?? "Enrolled"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30">
                <UserRound className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No children linked yet.</p>
              </div>
            )}
          </GlassCard>

          <GlassCard padding="lg" className="h-full mt-0 lg:mt-0">
            <h2 className="mb-4 text-sm font-semibold tracking-tight text-foreground">
              Recent attendance
            </h2>
            {attendances.length ? (
              <ul className="divide-y divide-[hsl(var(--glass-border-weak))]">
                {attendances.slice(0, 4).map((attendance) => (
                  <li key={attendance._id} className="flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CheckCircle2
                        className={`size-4 shrink-0 ${
                          attendance.present ? "text-emerald-500" : "text-rose-500"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {attendance.student?.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground">{dateLabel(attendance.date)}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium capitalize {attendance.present ? "text-emerald-600" : "text-rose-600"}">
                      {attendance.present ? (attendance.late ? "Late" : "Present") : "Absent"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-3 py-10 text-center rounded-xl border border-dashed bg-muted/30">
                <CheckCircle2 className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No attendance records yet.</p>
              </div>
            )}
          </GlassCard>
        </aside>
      </div>
    </motion.div>
  );
};

export default ParentDashboard;
