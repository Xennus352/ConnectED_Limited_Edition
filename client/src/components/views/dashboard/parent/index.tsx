import React from "react";
import { Link } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { BusFront, CalendarDays, CheckCircle2, UserRound } from "lucide-react";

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
import { Button } from "@/components/ui/button";

const dateLabel = (value?: string | Date) => {
  if (!value) return "TBA";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "TBA"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
};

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
    { label: "Linked children", value: children.length },
    { label: "Upcoming exams", value: getAllExams.data?.meta?.total ?? exams.length },
    { label: "Active homework", value: getAllAssignments.data?.meta?.total ?? assignments.length },
    { label: "Attendance updates", value: attendances.length },
  ];

  return (
    <main className="space-y-6">
      {/* Liquid 3D Glass Hero */}
      <header className="liquid-hero flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <LiquidOrb className="pointer-events-none absolute -right-4 -top-6 hidden opacity-85 sm:block" />
        <div className="relative z-10 min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Welcome, <span className="text-gradient-accent">{user?.fullName?.split(" ")[0] ?? "Parent"}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Family overview · {children.length} {children.length === 1 ? "child" : "children"} linked
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/my-timetable">
              <CalendarDays className="size-3.5" />
              Schedule
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/parent/bus-tracking">
              <BusFront className="size-3.5" />
              Bus tracking
            </Link>
          </Button>
        </div>
      </header>

      {/* 4 3D Liquid Glass KPI Cards */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {kpis.map((item) => (
          <TiltCard key={item.label} intensity={4.5} lift={3} className="h-full">
            <div className="glass-strong flex h-full flex-col justify-between p-4 sm:p-5">
              <p className="truncate text-xs font-medium text-muted-foreground">{item.label}</p>
              <p className="mt-3 font-display text-2xl font-bold leading-none tabular-nums tracking-tight text-foreground sm:text-[28px]">
                {item.value}
              </p>
            </div>
          </TiltCard>
        ))}
      </section>

      {/* Asymmetric 12-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Primary 8 Columns: Upcoming Exams & Assignments */}
        <div className="min-w-0 space-y-5 lg:col-span-8">
          <GlassCard padding="md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight">Upcoming exams</h2>
              <Link to="/list/exams" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
            {exams.length ? (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {exams.slice(0, 4).map((exam) => (
                  <li key={exam._id} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{exam.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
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
              <p className="py-6 text-center text-sm text-muted-foreground">
                No exams are scheduled right now.
              </p>
            )}
          </GlassCard>

          <GlassCard padding="md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight">Assignments & homework</h2>
              <Link to="/list/assignments" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
            {assignments.length ? (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {assignments.slice(0, 4).map((assignment) => (
                  <li key={assignment._id} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{assignment.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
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
              <p className="py-6 text-center text-sm text-muted-foreground">
                No assignments listed right now.
              </p>
            )}
          </GlassCard>
        </div>

        {/* Right 4 Columns: Children & Recent Attendance */}
        <aside className="min-w-0 space-y-5 lg:col-span-4">
          <GlassCard padding="md">
            <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Your children</h2>
            {children.length ? (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {children.map((child: IStudent) => (
                  <li key={child._id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-black/[0.05] text-xs font-semibold text-foreground dark:bg-white/[0.08]">
                      {child.profilePhoto ? (
                        <img src={child.profilePhoto} alt="" className="h-full w-full object-cover" />
                      ) : (
                        child.fullName?.charAt(0) || <UserRound size={15} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{child.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {child.class?.name ?? "Unassigned"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium capitalize text-primary">
                      {child.status ?? "Enrolled"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-4 text-sm text-muted-foreground">No children linked yet.</p>
            )}
          </GlassCard>

          <GlassCard padding="md">
            <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Recent attendance</h2>
            {attendances.length ? (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {attendances.slice(0, 4).map((attendance) => (
                  <li key={attendance._id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CheckCircle2
                        className={`size-4 shrink-0 ${
                          attendance.present ? "text-[#0D9488]" : "text-destructive"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {attendance.student?.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground">{dateLabel(attendance.date)}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">
                      {attendance.present ? (attendance.late ? "Late" : "Present") : "Absent"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-4 text-sm text-muted-foreground">No attendance records yet.</p>
            )}
          </GlassCard>
        </aside>
      </div>
    </main>
  );
};

export default ParentDashboard;
