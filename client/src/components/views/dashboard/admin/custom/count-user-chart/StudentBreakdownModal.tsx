import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ExternalLink,
  Filter,
  GraduationCap,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";

import useAxiosInstance from "@/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import noUser from "@/assets/icons/no-user.svg";

interface StudentRecord {
  _id: string;
  id?: string;
  fullName: string;
  username: string;
  gender?: string;
  status?: string;
  profilePhoto?: string;
  createdAt?: string;
  birthday?: string;
  class?: {
    _id?: string;
    id?: string;
    name?: string;
    grade?: number;
  } | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const normalizeGender = (g?: string): "male" | "female" | "other" => {
  const v = String(g ?? "").trim().toLowerCase();
  if (v === "male" || v === "m" || v === "boy") return "male";
  if (v === "female" || v === "f" || v === "girl") return "female";
  return "other";
};

const extractGrade = (cls?: StudentRecord["class"]): string => {
  if (!cls) return "Unassigned";
  if (typeof cls.grade === "number" && Number.isFinite(cls.grade)) {
    return `Grade ${cls.grade}`;
  }
  const match = String(cls.name ?? "").match(/\b(\d{1,2})\b/);
  return match ? `Grade ${match[1]}` : "Unassigned";
};

const extractYear = (student: StudentRecord): string => {
  if (!student.createdAt) return "2026";
  const d = new Date(student.createdAt);
  return Number.isNaN(d.getTime()) ? "2026" : String(d.getFullYear());
};

export const StudentBreakdownModal: React.FC<Props> = ({
  open,
  onOpenChange,
}) => {
  const axios = useAxiosInstance();

  const [genderFilter, setGenderFilter] = useState<"all" | "male" | "female">("all");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["dashboard", "students-breakdown-modal"],
    queryFn: async (): Promise<StudentRecord[]> => {
      const res = await axios.get("/students", { params: { page: 1, limit: 500 } });
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      return list;
    },
    enabled: open,
    staleTime: 30_000,
  });

  // Available filter options computed from real data
  const gradeOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => set.add(extractGrade(s.class)));
    return [...set].sort((a, b) => {
      const na = parseInt(a.replace(/\D/g, ""), 10);
      const nb = parseInt(b.replace(/\D/g, ""), 10);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.localeCompare(b);
    });
  }, [students]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (gradeFilter !== "all" && extractGrade(s.class) !== gradeFilter) return;
      if (s.class?.name) set.add(s.class.name);
    });
    return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [students, gradeFilter]);

  const yearOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => set.add(extractYear(s)));
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (genderFilter !== "all" && normalizeGender(s.gender) !== genderFilter) {
        return false;
      }
      if (gradeFilter !== "all" && extractGrade(s.class) !== gradeFilter) {
        return false;
      }
      if (classFilter !== "all" && (s.class?.name ?? "") !== classFilter) {
        return false;
      }
      if (yearFilter !== "all" && extractYear(s) !== yearFilter) {
        return false;
      }
      if (q) {
        const hay = `${s.fullName} ${s.username} ${s.class?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, genderFilter, gradeFilter, classFilter, yearFilter, search]);

  const stats = useMemo(() => {
    let boys = 0;
    let girls = 0;
    const classCounts = new Map<string, number>();

    filtered.forEach((s) => {
      const g = normalizeGender(s.gender);
      if (g === "male") boys++;
      else if (g === "female") girls++;
      const clsName = s.class?.name || "Unassigned";
      classCounts.set(clsName, (classCounts.get(clsName) ?? 0) + 1);
    });

    const total = filtered.length;
    const boysPct = total > 0 ? Math.round((boys / total) * 100) : 0;
    const girlsPct = total > 0 ? 100 - boysPct : 0;
    const classBreakdown = [...classCounts.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], undefined, { numeric: true })
    );

    return { total, boys, girls, boysPct, girlsPct, classBreakdown };
  }, [filtered]);

  const hasActiveFilters =
    genderFilter !== "all" ||
    gradeFilter !== "all" ||
    classFilter !== "all" ||
    yearFilter !== "all" ||
    Boolean(search.trim());

  const resetFilters = () => {
    setGenderFilter("all");
    setGradeFilter("all");
    setClassFilter("all");
    setYearFilter("all");
    setSearch("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-5xl overflow-y-auto p-5 sm:p-6">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <GraduationCap className="size-5 text-primary" />
                Student Enrollment Explorer
              </DialogTitle>
              <DialogDescription className="mt-1">
                Filter private school students by gender, grade level, class section, and academic year.
              </DialogDescription>
            </div>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={resetFilters}
              >
                <RotateCcw className="size-3.5" />
                Reset filters
              </Button>
            )}
          </div>
        </DialogHeader>

        {/* Controls Bar */}
        <div className="mt-2 grid grid-cols-1 gap-3 rounded-2xl border border-border/70 bg-muted/25 p-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {/* Gender segmented toggle */}
          <div className="space-y-1">
            <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Filter className="size-3" />
              Gender
            </label>
            <div className="grid grid-cols-3 rounded-xl border border-border bg-background p-0.5 text-xs">
              {(["all", "male", "female"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setGenderFilter(opt)}
                  className={`rounded-lg py-1.5 font-medium transition-colors ${
                    genderFilter === opt
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt === "all" ? "All" : opt === "male" ? "Boys" : "Girls"}
                </button>
              ))}
            </div>
          </div>

          {/* Grade selector */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Grade Level
            </label>
            <select
              aria-label="Filter by grade level"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setClassFilter("all");
              }}
              className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">All Grades</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Class selector */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Class
            </label>
            <select
              aria-label="Filter by class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">All Classes</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Year selector */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Academic Year
            </label>
            <select
              aria-label="Filter by academic year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">All Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Search input */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Search Student
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name or @username..."
                className="h-9 w-full rounded-xl border border-border bg-background pl-8 pr-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Dynamic KPI & Distribution Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-border bg-card/80 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">Matching Students</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
              {stats.total}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card/80 p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-teal-500" />
                Boys
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {stats.boysPct}%
              </span>
            </div>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
              {stats.boys}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card/80 p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-pink-500" />
                Girls
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {stats.girlsPct}%
              </span>
            </div>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
              {stats.girls}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card/80 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">Classes Shown</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
              {stats.classBreakdown.length}
            </p>
          </div>
        </div>

        {/* Proportion bar + quick class pills */}
        {stats.total > 0 && (
          <div className="space-y-2.5">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-gradient-to-r from-teal-400 to-sky-500 transition-all duration-300"
                style={{ width: `${stats.boysPct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
                style={{ width: `${stats.girlsPct}%` }}
              />
            </div>

            {stats.classBreakdown.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                  Quick class filter:
                </span>
                {stats.classBreakdown.map(([clsName, count]) => (
                  <button
                    key={clsName}
                    type="button"
                    onClick={() =>
                      setClassFilter(classFilter === clsName ? "all" : clsName)
                    }
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                      classFilter === clsName
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card hover:bg-muted"
                    }`}
                  >
                    {clsName} · <span className="tabular-nums">{count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Students Table */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {isLoading ? (
            <div className="space-y-2.5 p-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : !filtered.length ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-muted-foreground">
              <Users className="size-8 opacity-60" />
              <p className="text-sm font-medium text-foreground">
                No students match the selected filters
              </p>
              <p className="text-xs">Try changing the gender, grade, class, or year filter.</p>
            </div>
          ) : (
            <div className="max-h-[340px] overflow-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-border bg-muted/80 text-xs font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Gender</th>
                    <th className="px-3 py-2.5">Grade / Class</th>
                    <th className="px-3 py-2.5">Year</th>
                    <th className="px-4 py-2.5 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((student) => {
                    const g = normalizeGender(student.gender);
                    const sid = student._id ?? student.id ?? "";
                    return (
                      <tr
                        key={sid}
                        className="transition-colors hover:bg-muted/30"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="size-8 border border-border">
                              <AvatarImage
                                src={student.profilePhoto || noUser}
                                alt={student.fullName}
                              />
                              <AvatarFallback>
                                {student.fullName?.slice(0, 1) || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {student.fullName}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                @{student.username}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge
                            variant="outline"
                            className={`rounded-full text-xs font-medium ${
                              g === "male"
                                ? "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300"
                                : "border-pink-500/30 bg-pink-500/10 text-pink-700 dark:text-pink-300"
                            }`}
                          >
                            {g === "male" ? "Boy" : g === "female" ? "Girl" : "Other"}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-xs font-medium text-foreground">
                          {extractGrade(student.class)}
                          {student.class?.name ? ` · ${student.class.name}` : ""}
                        </td>
                        <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                          {extractYear(student)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1 text-xs"
                            asChild
                            onClick={() => onOpenChange(false)}
                          >
                            <Link to={`/list/students/${sid}`}>
                              View
                              <ExternalLink className="size-3" />
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StudentBreakdownModal;
