import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useSearchParams } from "react-router-dom";

import { Section } from "@/components/layout";
import { AcademicModuleFrame } from "@/components/views/academic";
import { DataTable, useColumns } from "./customs";
import { useAttendancesService } from "@/services/attendances";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { IParent, IStudent } from "@/interfaces/user";
import { IAttendance } from "@/interfaces/attendance";
import { Card } from "@/components/ui/card";
import { CalendarCheck, CircleCheck, CircleX, Clock3 } from "lucide-react";
import ParentChildFilter, { ParentInfiniteSentinel, useParentInfiniteScroll } from "@/components/views/list/parent-child-filter";
import useAxiosInstance from "@/api";
import { useClassService } from "@/services/classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Check, CircleHelp, Download, Search } from "lucide-react";

type Mark = "present" | "absent" | "late" | null;
type RosterStudent = { _id: string; fullName: string; username: string; profilePhoto?: string };
type AttendanceNotice = { _id: string; title: string; message: string; type: string; createdAt: string };

const AttendanceNotices: React.FC<{ role: string }> = ({ role }) => {
  const axios = useAxiosInstance();
  const [notices, setNotices] = useState<AttendanceNotice[]>([]);
  useEffect(() => { let active = true; axios.get("/attendances/my-notifications").then(({ data }) => { if (active) setNotices(data.data ?? []); }).catch(() => { if (active) setNotices([]); }); return () => { active = false; }; }, [axios, role]);
  if (!notices.length) return null;
  return <Card className="mb-4 p-4"><h2 className="mb-2 font-semibold">Attendance updates</h2><div className="space-y-2">{notices.slice(0, 5).map((notice) => <div key={notice._id} className="border-b pb-2 last:border-0"><p className="text-sm font-medium">{notice.title}</p><p className="text-sm text-muted-foreground">{notice.message}</p></div>)}</div></Card>;
};

const schoolDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yangon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const AttendanceTaker: React.FC<{ classId: string }> = ({ classId }) => {
  const axios = useAxiosInstance();
  const operator = useAuthUser() as { role?: string } | null;
  const axiosRef = useRef(axios);
  axiosRef.current = axios;
  const { toast } = useToast();
  const { getAllClasssUnpaginated } = useClassService();
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(params.get("date") || schoolDate());
  const [lessonId, setLessonId] = useState(params.get("lessonId") || "");
  const [sessions, setSessions] = useState<Array<{ id: string; name: string; lessonId: string | null }>>([{ id: "daily", name: "Daily attendance", lessonId: null }]);
  const [sessionStatus, setSessionStatus] = useState<string>("not_started");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionRevision, setSessionRevision] = useState<number | null>(null);
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [klass, setKlass] = useState<any>(null);
  const [saved, setSaved] = useState<Record<string, Mark>>({});
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const locked = sessionStatus === "finalized" && !["admin", "super-admin"].includes(operator?.role ?? "");
  const classes = getAllClasssUnpaginated.data?.items ?? getAllClasssUnpaginated.data ?? [];

  useEffect(() => { setParams((prev) => { const next = new URLSearchParams(prev); next.set("class", classId); next.set("date", date); if (lessonId) next.set("lessonId", lessonId); else next.delete("lessonId"); return next; }, { replace: true }); }, [classId, date, lessonId, setParams]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    axiosRef.current.get("/attendances/workspace", { params: { classId, date, ...(lessonId ? { lessonId } : {}) } }).then(({ data }) => {
      if (!active) return;
      const students: RosterStudent[] = data.data.students;
      const records: Record<string, Mark> = {};
      for (const row of data.data.attendance) records[row.studentId] = row.present ? (row.late ? "late" : "present") : "absent";
      setKlass(data.data.class); setRoster(students); setSaved(records); setMarks(records); setSessions(data.data.sessions); setSessionId(data.data.session?._id ?? null); setSessionRevision(data.data.session?.revision ?? null); setSessionStatus(data.data.session?.status ?? (Object.keys(records).length ? "saved" : "not_started"));
    }).catch((error) => { if (active) { setLoadError(true); toast({ variant: "destructive", title: error?.response?.status === 403 ? "You do not have access to this class" : "Could not load attendance", description: error?.response?.status === 404 ? "The selected class was not found." : error?.code === "ERR_NETWORK" ? "The attendance server is unreachable. Start the API server and retry." : "Check your connection and try again." }); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, date, lessonId, reloadKey, toast]);

  const dirtyIds = useMemo(() => roster.filter((s) => (marks[s._id] ?? null) !== (saved[s._id] ?? null)).map((s) => s._id), [roster, marks, saved]);
  const totals = useMemo(() => roster.reduce((a, s) => { const m = marks[s._id]; if (!m) a.unmarked++; else a[m]++; return a; }, { present: 0, absent: 0, late: 0, unmarked: 0 }), [roster, marks]);
  const visible = roster.filter((s) => `${s.fullName} ${s.username}`.toLowerCase().includes(search.toLowerCase()) && (filter === "all" || (filter === "unmarked" ? !marks[s._id] : marks[s._id] === filter)));
  const change = (id: string, status: Mark) => setMarks((old) => ({ ...old, [id]: status }));
  const bulkPresent = () => { const overwritten = roster.filter((s) => marks[s._id] && marks[s._id] !== "present").length; if (overwritten && !window.confirm(`Mark all ${roster.length} students present? This changes ${overwritten} existing mark(s).`)) return; setMarks(Object.fromEntries(roster.map((s) => [s._id, "present"]))); };
  const save = async () => {
    const entries = dirtyIds.filter((id) => marks[id]).map((studentId) => ({ studentId, present: marks[studentId] !== "absent", late: marks[studentId] === "late", minutesLate: 0 }));
    if (!entries.length) return;
    setSaving(true);
    try { const response = await axios.post("/attendances/bulk", { classId, date, ...(lessonId ? { lessonId } : {}), expectedRevision: sessionRevision, entries }); const next = { ...saved, ...Object.fromEntries(entries.map((e) => [e.studentId, marks[e.studentId]])) }; setSaved(next); setSessionId(response.data?.data?.session?._id ?? sessionId); setSessionRevision(response.data?.data?.session?.revision ?? sessionRevision); setSessionStatus("in_progress"); toast({ title: "Attendance saved", description: `${entries.length} student record(s) confirmed.` }); }
    catch (error: any) { toast({ variant: "destructive", title: "Attendance was not saved", description: error?.response?.data?.message ?? "Your changes are still here. Please retry." }); }
    finally { setSaving(false); }
  };
  const finalize = async () => {
    if (!sessionId || dirtyIds.length || totals.unmarked || !window.confirm("Finalize this attendance session? Absence and late notifications will be created for the student and linked parent.")) return;
    try { const { data } = await axios.post(`/attendances/sessions/${sessionId}/finalize`); setSessionStatus(data.data.status); setSessionRevision(data.data.revision ?? sessionRevision); toast({ title: "Attendance finalized", description: "In-app notifications were recorded for applicable absences and late arrivals." }); }
    catch (error: any) { toast({ variant: "destructive", title: "Could not finalize attendance", description: error?.response?.data?.message ?? "Try again after confirming every student is marked." }); }
  };
  const exportReport = async (format: "xlsx" | "csv" = "xlsx") => {
    setExporting(true);
    try {
      const response = await axios.get(`/attendances/export.${format}`, { params: { classId, startDate: date, endDate: date, mode: lessonId ? "lesson" : "daily", ...(lessonId ? { lessonId } : {}) }, responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = `attendance-${date}.${format}`; anchor.click(); URL.revokeObjectURL(url);
    } catch { toast({ variant: "destructive", title: "Export failed", description: "Could not download the saved attendance report." }); }
    finally { setExporting(false); }
  };
  useEffect(() => { if (!dirtyIds.length) return; const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirtyIds.length]);

  const options: Array<Exclude<Mark, null>> = ["present", "absent", "late"];
  return <div className="space-y-5 pb-8">
    <div className="sticky top-0 z-20 -mx-4 border-b bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-semibold">{klass?.name ?? "Class attendance"}</h1><p className="text-sm text-muted-foreground">{klass?.grade ? `${klass.grade} · ` : ""}{klass?.teacher?.fullName ? `Class teacher: ${klass.teacher.fullName} · ` : ""}{sessionStatus === "finalized" ? "Finalized" : sessionStatus === "in_progress" || sessionStatus === "saved" ? "Attendance recorded" : "Not yet recorded"}</p></div>
        <div className="flex flex-wrap items-end gap-2"><label className="text-xs text-muted-foreground">Class<select aria-label="Select class" value={classId} onChange={(e) => { if (dirtyIds.length && !window.confirm("Discard unsaved attendance changes and switch class?")) return; setParams((prev) => { const n = new URLSearchParams(prev); n.set("class", e.target.value); return n; }); }} className="mt-1 block h-10 max-w-52 rounded-md border bg-background px-2 text-sm">{classes.map((c: any) => <option key={c._id ?? c.id} value={c._id ?? c.id}>{c.name}</option>)}</select></label><label className="text-xs text-muted-foreground">Attendance date<input aria-label="Attendance date" type="date" value={date} onChange={(e) => { if (dirtyIds.length && !window.confirm("Discard unsaved attendance changes and change date?")) return; setDate(e.target.value); }} className="mt-1 block h-10 rounded-md border bg-background px-2 text-sm" /></label><label className="text-xs text-muted-foreground">Session<select aria-label="Select attendance session" value={lessonId || "daily"} onChange={(e) => { if (dirtyIds.length && !window.confirm("Discard unsaved changes and switch session?")) return; setLessonId(e.target.value === "daily" ? "" : e.target.value); }} className="mt-1 block h-10 max-w-56 rounded-md border bg-background px-2 text-sm">{sessions.map((s) => <option key={s.id} value={s.lessonId ?? "daily"}>{s.name}</option>)}</select></label></div>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{[["Enrolled", roster.length], ["Present", totals.present], ["Absent", totals.absent], ["Late", totals.late], ["Unmarked", totals.unmarked]].map(([label, value]) => <Card key={String(label)} className="p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold">{value}</p></Card>)}</div>
    <div className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={locked} onClick={bulkPresent}>Mark all present</Button><Button variant="outline" disabled={locked} onClick={() => { if (window.confirm(`Mark all ${roster.length} students absent?`)) setMarks(Object.fromEntries(roster.map((s) => [s._id, "absent"]))); }}>Mark all absent</Button><Button variant="outline" disabled={locked || !dirtyIds.length} onClick={() => setMarks(saved)}>Reset to saved</Button><Button variant="outline" disabled={locked || !roster.some((s) => !saved[s._id] && marks[s._id])} onClick={() => setMarks((old) => ({ ...old, ...Object.fromEntries(roster.filter((s) => !saved[s._id]).map((s) => [s._id, null])) }))}>Clear unsubmitted marks</Button><Button variant="outline" onClick={() => exportReport("xlsx")} disabled={exporting}>{exporting ? "Exporting…" : <><Download className="mr-2 h-4 w-4"/>Export Excel</>}</Button><Button variant="outline" onClick={() => exportReport("csv")} disabled={exporting}>CSV</Button><span className="ml-auto text-sm text-muted-foreground">{dirtyIds.length} changed · {totals.unmarked} unmarked</span><Button onClick={save} disabled={locked || saving || !dirtyIds.length}>{saving ? "Saving…" : <><Check className="mr-2 h-4 w-4"/>Save attendance</>}</Button>{sessionStatus !== "finalized" && <Button variant="secondary" onClick={finalize} disabled={!sessionId || !!dirtyIds.length || !!totals.unmarked}>Finalize session</Button>}</div>
    <div className="flex flex-wrap gap-2"><div className="relative min-w-52 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input className="pl-9" placeholder="Search student name or ID" value={search} onChange={(e) => setSearch(e.target.value)} /></div><select aria-label="Filter students" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm"><option value="all">All students</option><option value="unmarked">Unmarked</option>{options.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
    {loading ? <p className="py-12 text-center text-sm text-muted-foreground">Loading class roster and saved attendance…</p> : loadError ? <Card className="p-8 text-center"><p className="text-sm text-muted-foreground">The attendance server could not be reached. Check that the API is running on port 8000.</p><Button className="mt-3" variant="outline" onClick={() => setReloadKey((key) => key + 1)}>Retry</Button></Card> : !roster.length ? <Card className="p-10 text-center text-sm text-muted-foreground">No enrolled students in this class.</Card> : !visible.length ? <Card className="p-10 text-center text-sm text-muted-foreground">No students match this search or filter.</Card> : <div className="divide-y rounded-lg border">{visible.map((student) => <div key={student._id} className="flex flex-wrap items-center gap-3 p-3 sm:px-4"><div className="flex min-w-0 flex-1 items-center gap-3"><img src={student.profilePhoto || "/logo.svg"} alt="" className="h-9 w-9 rounded-full object-cover"/><div className="min-w-0"><p className="truncate text-sm font-medium">{student.fullName}</p><p className="text-xs text-muted-foreground">{student.username}{(marks[student._id] ?? null) !== (saved[student._id] ?? null) && <span className="ml-2 text-amber-700 dark:text-amber-400">Changed</span>}</p></div></div><div className="flex gap-1" role="group" aria-label={`${student.fullName} attendance status`}>{options.map((status) => <Button key={status} type="button" size="sm" variant={marks[student._id] === status ? "default" : "outline"} aria-pressed={marks[student._id] === status} disabled={locked} onClick={() => change(student._id, status)}>{status[0].toUpperCase() + status.slice(1)}</Button>)}<Button type="button" size="sm" variant="ghost" aria-label={`Clear ${student.fullName} mark`} disabled={locked} onClick={() => change(student._id, null)}><CircleHelp className="h-4 w-4"/></Button></div></div>)}</div>}
  </div>;
};


const AttendancesWorkspace:React.FC = () => {
    const { t } = useTranslation();
    const { columns } = useColumns();
  const { getAllAttendances } = useAttendancesService();
  const user = useAuthUser() as IParent | IStudent;
  
  const { data, isLoading, isFetching } = getAllAttendances;
  const { items, sentinelRef, hasMore, loadingMore } = useParentInfiniteScroll<IAttendance>(data, isFetching);
  const cardView = user?.role === "parent" || user?.role === "student";
  const [searchParams] = useSearchParams();
  const selectedClass = searchParams.get("class");
  if (!cardView && selectedClass) return <Section id="attendance-page-view" title="Attendance"><AttendanceTaker classId={selectedClass} /></Section>;
  
    return <Section id='attendance-page-view' title={t('app_sidebar.attendance')}>
      {user?.role === "parent" && <ParentChildFilter />}
      {cardView && <AttendanceNotices role={user?.role ?? ""} />}
      {cardView ? (
        isLoading ? <p className="p-6 text-sm text-muted-foreground">Loading attendance…</p> : items.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map((attendance, index) => <Card key={attendance._id} className="parent-enter p-5 transition duration-300 hover:-translate-y-1 hover:shadow-lg" style={{ animationDelay: `${index * 55}ms` }}><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><span className={`rounded-xl p-3 ${attendance.present ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"}`}>{attendance.present ? <CircleCheck size={20} /> : <CircleX size={20} />}</span><div><h2 className="font-semibold">{user?.role === "student" ? attendance.lesson?.subject?.name ?? attendance.lesson?.name ?? "Attendance" : attendance.student?.fullName}</h2><p className="text-sm text-muted-foreground">{attendance.lesson?.name ?? attendance.class?.name ?? "School day"}</p></div></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{attendance.present ? attendance.late ? "Late" : "Present" : "Absent"}</span></div><div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><CalendarCheck size={14} />{new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(attendance.date))}</span>{attendance.late && <span className="flex items-center gap-1.5"><Clock3 size={14} />{attendance.minutesLate} min late</span>}</div></Card>)}</div> : <Card className="p-8 text-center text-sm text-muted-foreground">{user?.role === "student" ? "No attendance records are available yet." : "No attendance records are available for your children."}</Card>
      ) : <DataTable data={data} columns={columns} loading={isLoading} />}
      {cardView && items.length > 0 && <ParentInfiniteSentinel sentinelRef={sentinelRef} hasMore={hasMore} loading={loadingMore} />}
      <Outlet />
    </Section>;
};

const AttendancesPageView: React.FC = () => (
  <AcademicModuleFrame module='attendance'>
    <AttendancesWorkspace />
  </AcademicModuleFrame>
);

export default AttendancesPageView;
