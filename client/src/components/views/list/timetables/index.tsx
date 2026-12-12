import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, Download, FileSpreadsheet, LoaderCircle, RefreshCw, Upload, Users, Eye, Send, Sparkles, LayoutGrid, ListChecks, Layers3, Trash2 } from "lucide-react";
import useAxiosInstance from "@/api";
import { useToast } from "@/hooks/use-toast";
import { Section } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery, useQueryClient } from "@tanstack/react-query";

type LessonRow = { rowNumber: number; academicYear: string; term: string; className: string; day: string; periodNumber: number | null; start: string; end: string; subjectName: string; name?: string; isBreak?: boolean; teacherName: string; roomName: string; classId?: string; subjectId?: string; teacherId?: string; roomId?: string; errors: string[]; warnings: string[] };
type Choice = { id: string; name: string };
type Version = { id: string; classId: string; academicYear: string; term: string; revision: number; status: string; createdAt: string; class?: { name: string }; _count?: { lessons: number } };
type LessonEdit = { name: string; day: string; periodNumber: number | null; start: string; end: string; subjectId: string; teacherId: string; teacherLabel: string; roomId: string; roomLabel: string; isBreak: boolean };
const idOf = (x: any) => String(x?.id ?? x?._id ?? "");
const localMinutes = (raw: string) => { const m=raw.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i); if(!m)return null; let h=Number(m[1]);const min=Number(m[2]);if(min>59||h>23)return null;if(m[3]){if(h<1||h>12)return null;h=h%12+(/pm/i.test(m[3])?12:0);}return h*60+min; };
const revalidateRows = (source: LessonRow[]) => {
  const rows=source.map(row=>{const errors=row.errors.filter(error=>!/overlaps row|day must|invalid weekday|enter start|end time must|period must|was not matched|choose a valid|active assignment|academic year is required/i.test(error));const start=localMinutes(row.start),end=localMinutes(row.end);if(!["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"].includes(row.day))errors.push("Day must be a weekday.");if(start===null||end===null)errors.push("Enter valid start and end times.");else if(start>=end)errors.push("End time must be later than start time.");return {...row,errors};});
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j],a0=localMinutes(a.start),a1=localMinutes(a.end),b0=localMinutes(b.start),b1=localMinutes(b.end);if(a.day!==b.day||a0===null||a1===null||b0===null||b1===null||a0>=b1||b0>=a1)continue;const conflict=(a.classId&&a.classId===b.classId)||(a.teacherId&&a.teacherId===b.teacherId)||(a.roomId&&a.roomId===b.roomId);if(conflict){a.errors.push(`Overlaps row ${b.rowNumber} for the same class, teacher, or room.`);b.errors.push(`Overlaps row ${a.rowNumber} for the same class, teacher, or room.`);}}
  return rows;
};

const WEEKDAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const displayDay = (day: string) => day.slice(0, 1) + day.slice(1).toLowerCase();
const displayTime = (raw: string) => {
  const mins = localMinutes(raw);
  if (mins === null) return raw;
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
const savedLessonTime = (raw: string | Date) => {
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
};

/** A compact weekly matrix for reviewing imported lessons before saving. */
const ScheduleMatrix: React.FC<{ rows: LessonRow[] }> = ({ rows }) => {
  const periodTimes = new Map<number, number>();
  rows.forEach(row => {
    const start = localMinutes(row.start);
    if (row.periodNumber && start !== null && !periodTimes.has(row.periodNumber)) periodTimes.set(row.periodNumber, start);
  });
  const known = [...periodTimes.entries()].sort((a, b) => a[0] - b[0]);
  const gaps = known.slice(1).map(([period, time], i) => (time - known[i][1]) / (period - known[i][0])).filter(n => n > 0 && Number.isFinite(n));
  const slotMinutes = gaps.length ? Math.round(gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)]) : 60;
  const maxPeriod = Math.max(0, ...rows.map(row => {
    const start = localMinutes(row.start), end = localMinutes(row.end);
    const periodsByDuration = start !== null && end !== null ? Math.max(1, Math.ceil((end - start) / slotMinutes)) : 1;
    return (row.periodNumber ?? 1) + periodsByDuration - 1;
  }));
  const timeAt = (period: number) => {
    if (periodTimes.has(period)) return periodTimes.get(period)!;
    const nearest = known.reduce<{ period: number; time: number } | null>((best, [p, t]) => !best || Math.abs(p - period) < Math.abs(best.period - period) ? { period: p, time: t } : best, null);
    return nearest ? nearest.time + (period - nearest.period) * slotMinutes : null;
  };
  const durationSlots = (row: LessonRow) => {
    const start = localMinutes(row.start), end = localMinutes(row.end);
    return start === null || end === null ? 1 : Math.max(1, Math.round((end - start) / slotMinutes));
  };
  const colorClasses = ["border-sky-300 bg-sky-50 dark:border-sky-800 dark:bg-sky-950/40", "border-violet-300 bg-violet-50 dark:border-violet-800 dark:bg-violet-950/40", "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40", "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40", "border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40", "border-cyan-300 bg-cyan-50 dark:border-cyan-800 dark:bg-cyan-950/40"];
  const subjectColor = (name: string) => colorClasses[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % colorClasses.length];
  return <>
  <div className="hidden overflow-x-auto rounded-xl border sm:block">
    <table className="w-full min-w-[860px] table-fixed border-collapse text-left text-sm">
      <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur"><tr><th className="w-24 border-b p-3 font-semibold">Day</th>{Array.from({length: maxPeriod}, (_, i) => i + 1).map(period => { const start = timeAt(period); return <th key={`period-${period}`} className="border-b border-l p-3 font-semibold"><span className="block whitespace-nowrap">Period {period}</span><span className="mt-1 block whitespace-nowrap text-xs font-normal text-muted-foreground">{start === null ? "Time not set" : `${displayTime(`${Math.floor(start / 60)}:${String(start % 60).padStart(2, "0")}`)} – ${displayTime(`${Math.floor((start + slotMinutes) / 60)}:${String((start + slotMinutes) % 60).padStart(2, "0")}`)}`}</span></th>; })}</tr></thead>
      <tbody>{WEEKDAYS.filter(day => rows.some(row => row.day === day)).map(day => {
        const dayRows = rows.filter(row => row.day === day).sort((a, b) => (a.periodNumber ?? 99) - (b.periodNumber ?? 99) || (localMinutes(a.start) ?? 0) - (localMinutes(b.start) ?? 0));
        const byPeriod = new Map(dayRows.filter(row => row.periodNumber).map(row => [row.periodNumber!, row]));
        const coveredPeriods = new Set<number>();
        return <tr key={`day-${day}`} className="border-b last:border-0"><th scope="row" className="bg-muted/30 p-3 align-top font-semibold">{displayDay(day)}</th><>{Array.from({length: maxPeriod}, (_, i) => i + 1).map(period => {
          if (coveredPeriods.has(period)) return null;
          const lesson = byPeriod.get(period);
          if (!lesson || !lesson.periodNumber) return <td key={`${day}-free-${period}`} className="border-l p-2 text-center text-xs text-muted-foreground">—</td>;
          const span = Math.min(durationSlots(lesson), maxPeriod - period + 1);
          for (let covered = period + 1; covered < period + span; covered++) coveredPeriods.add(covered);
          return <td key={`${day}-lesson-${lesson.rowNumber}-${period}`} colSpan={span} className="border-l p-2 align-top" style={{width: `${span * 100 / maxPeriod}%`}}><div className={`h-full min-h-24 rounded-lg border p-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none ${lesson.isBreak ? "border-orange-300 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/40" : subjectColor(lesson.subjectName)}`}>
            <div className="flex items-start justify-between gap-2"><span className="line-clamp-2 font-semibold leading-snug">{lesson.isBreak ? (lesson.name || "Lunch (Break)") : lesson.name || lesson.subjectName || "Lesson"}</span><span className="shrink-0 rounded-full bg-background/75 px-2 py-0.5 text-[12px] font-medium">P{period}{span > 1 ? `–${period + span - 1}` : ""}</span></div>
            {!lesson.isBreak && lesson.name && lesson.subjectName && <p className="mt-1 text-xs text-muted-foreground">{lesson.subjectName}</p>}
            <p className="mt-2 text-xs font-medium">{displayTime(lesson.start)} – {displayTime(lesson.end)}</p>
            {(lesson.teacherName || lesson.roomName) && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{[lesson.teacherName, lesson.roomName].filter(Boolean).join(" · ")}</p>}
            {(lesson.errors.length > 0 || lesson.warnings.length > 0) && <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[12px] ${lesson.errors.length ? "bg-destructive/10 text-destructive" : "bg-amber-500/15 text-amber-800 dark:text-amber-200"}`}>{lesson.errors.length ? "Needs attention" : "Review mapping"}</span>}
          </div></td>;
        })}</></tr>;
      })}</tbody>
    </table>
  </div>
  <div className="space-y-4 sm:hidden">{WEEKDAYS.filter(day => rows.some(row => row.day === day)).map(day => <section key={`mobile-${day}`} className="overflow-hidden rounded-xl border"><h3 className="bg-muted/60 px-4 py-3 text-sm font-semibold">{displayDay(day)}</h3><div className="space-y-2 p-3">{rows.filter(row => row.day === day).sort((a, b) => (localMinutes(a.start) ?? 0) - (localMinutes(b.start) ?? 0)).map((lesson, index) => <article key={`${day}-${lesson.rowNumber}-${lesson.periodNumber}-${index}`} className={`rounded-xl border p-3 ${lesson.isBreak ? "border-orange-300 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/40" : subjectColor(lesson.subjectName)}`}><div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{lesson.isBreak ? lesson.name || "Lunch (Break)" : lesson.name || lesson.subjectName || "Lesson"}</p>{!lesson.isBreak && lesson.name && lesson.subjectName && <p className="text-xs text-muted-foreground">{lesson.subjectName}</p>}</div><span className="shrink-0 rounded-full bg-background/75 px-2 py-1 text-xs">{lesson.periodNumber ? `Period ${lesson.periodNumber}` : "Period not set"}</span></div><p className="mt-2 text-sm font-medium">{displayTime(lesson.start)} – {displayTime(lesson.end)}</p>{(lesson.teacherName || lesson.roomName) && <p className="mt-1 text-xs text-muted-foreground">{[lesson.teacherName, lesson.roomName].filter(Boolean).join(" · ")}</p>}</article>)}</div></section>)}</div>
  </>;
};

const TimetablesPage: React.FC = () => {
  const axios = useAxiosInstance(); const { toast } = useToast(); const queryClient = useQueryClient();
  const [classes, setClasses] = useState<Choice[]>([]); const [subjects, setSubjects] = useState<Choice[]>([]); const [teachers, setTeachers] = useState<Choice[]>([]); const [rooms, setRooms] = useState<Choice[]>([]);
  const [versions, setVersions] = useState<Version[]>([]); const [summary, setSummary] = useState({ published: 0, drafts: 0, superseded: 0, archived: 0, activeClasses: 0 }); const [selected, setSelected] = useState<any>(null); const [rows, setRows] = useState<LessonRow[]>([]); const [file, setFile] = useState<File | null>(null);
  const [academicYear, setAcademicYear] = useState(""); const [term, setTerm] = useState(""); const [status, setStatus] = useState(""); const [filterClass, setFilterClass] = useState(""); const [loading, setLoading] = useState(true); const [working, setWorking] = useState(false);
  const [filterYear, setFilterYear] = useState(""); const [filterTerm, setFilterTerm] = useState(""); const [filterTeacher, setFilterTeacher] = useState(""); const [filterSubject, setFilterSubject] = useState(""); const [filterDay, setFilterDay] = useState(""); const [filterFrom, setFilterFrom] = useState(""); const [filterTo, setFilterTo] = useState(""); const [search, setSearch] = useState("");
  const [appliedFilters, setAppliedFilters] = useState<Record<string,string>>({});
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedYearDraft, setSelectedYearDraft] = useState(""); const [selectedTermDraft, setSelectedTermDraft] = useState("");
  const [lessonEdits, setLessonEdits] = useState<Record<string, LessonEdit>>({});
  const previewPending = useRef(false);

  const query = useQuery({
    queryKey: ["timetable-management", appliedFilters],
    queryFn: async () => (await axios.get("/timetables/management", { params: { limit: 50, ...appliedFilters } })).data?.data,
    staleTime: 30_000,
    retry: false,
  });
  useEffect(() => {
    const data = query.data;
    if (!data) return;
    setVersions(Array.isArray(data.versions) ? data.versions : []);
    setSummary(data.summary ?? { published: 0, drafts: 0, superseded: 0, archived: 0, activeClasses: 0 });
    setClasses((data.options?.classes ?? []).map((x: any) => ({ id: idOf(x), name: x.name })));
    setSubjects((data.options?.subjects ?? []).map((x: any) => ({ id: idOf(x), name: x.name })));
    setTeachers((data.options?.teachers ?? []).map((x: any) => ({ id: idOf(x), name: x.fullName })));
    setRooms((data.options?.rooms ?? []).map((x: any) => ({ id: idOf(x), name: x.name })));
  }, [query.data]);
  useEffect(() => { setLoading(query.isFetching); }, [query.isFetching]);
  const loadVersions = useCallback(async () => {
    await query.refetch();
    queryClient.invalidateQueries({ queryKey: ["lessons"] });
    queryClient.invalidateQueries({ queryKey: ["my-timetable"] });
    queryClient.invalidateQueries({ queryKey: ["student", "timetable"] });
  }, [query, queryClient]);

  const openVersion = async (version: Version) => { try { const res = await axios.get(`/timetables/versions/${version.id}`); const data = res.data?.data; setSelected(data); setSelectedYearDraft(data?.academicYear ?? ""); setSelectedTermDraft(data?.term ?? ""); setLessonEdits(Object.fromEntries((data?.lessons ?? []).map((lesson: any) => [lesson.id, { name: lesson.name ?? lesson.subject?.name ?? "", day: lesson.day, periodNumber: lesson.periodNumber, start: savedLessonTime(lesson.startTime), end: savedLessonTime(lesson.endTime), subjectId: lesson.subjectId ?? "", teacherId: lesson.teacherId ?? "", teacherLabel: lesson.teacherLabel ?? lesson.teacher?.fullName ?? "", roomId: lesson.roomId ?? "", roomLabel: lesson.roomLabel ?? lesson.room?.name ?? "", isBreak: String(lesson.status).toLowerCase() === "break" }]))); setRows([]); } catch (error: any) { toast({ variant: "destructive", title: "Could not open timetable", description: error?.response?.data?.message ?? "Retry to load this timetable." }); } };
  const onFile = async () => {
    if (previewPending.current) return;
    if (!file) { toast({ variant: "destructive", title: "Choose a workbook", description: "Upload an .xlsx file to preview." }); return; }
    previewPending.current = true;
    setWorking(true);
    try { const data = new FormData(); data.append("file", file, file.name); if (academicYear.trim()) data.append("academicYear", academicYear.trim()); if (term.trim()) data.append("term", term.trim()); const response = await axios.post("/timetables/preview", data, { headers: { "Content-Type": "multipart/form-data" } }); const parsedRows: LessonRow[] = response.data.data.rows; setRows(parsedRows); if (parsedRows[0]?.academicYear) setAcademicYear(parsedRows[0].academicYear); setTerm(parsedRows[0]?.term ?? ""); setSelected(null); setActiveTab("preview"); toast({ title: "Import preview ready", description: `${parsedRows.length} timetable rows parsed.` }); }
    catch (error: any) { const detail = error?.response?.data?.message ?? error?.response?.data?.errors ?? (error?.response ? `The server rejected this workbook (HTTP ${error.response.status}).` : "The API server could not be reached. Check the server and retry."); toast({ variant: "destructive", title: "Workbook preview failed", description: String(detail) }); }
    finally { previewPending.current = false; setWorking(false); }
  };
  const patchRow = (index: number, patch: Partial<LessonRow>) => setRows(old => revalidateRows(old.map((row, i) => i === index ? { ...row, ...patch, errors: row.errors.filter(e => !/was not matched|choose a valid|active assignment|required; select/i.test(e)) } : row)));
  const saveDraft = async (publishNow = false) => {
    if (!rows.length) return;
    const invalid = rows.find(row => !row.classId || (!row.isBreak && !row.subjectId) || row.errors.length);
    if (invalid) { toast({ variant: "destructive", title: `Resolve row ${invalid.rowNumber}`, description: invalid.errors.join(" ") || "Choose matching class and subject records." }); return; }
    if (publishNow && !window.confirm(`Create and publish this ${rows[0]?.className || "class"} timetable? It will become visible to students and parents in that class, and to teachers with an active assignment for its subjects.`)) return;
    setWorking(true);
    let draftSaved = false;
    try {
      const body = new FormData(); body.append("rows", JSON.stringify(rows)); if (file) body.append("file", file); else body.append("sourceFileName", "Manual timetable entry");
      const response = await axios.post("/timetables/drafts", body, { headers: { "Content-Type": "multipart/form-data" } });
      const created: Version[] = Array.isArray(response.data?.data) ? response.data.data : [];
      draftSaved = true;
      setRows([]); setFile(null); setActiveTab("versions");
      if (publishNow) {
        for (const version of created) await axios.post(`/timetables/versions/${version.id}/publish`);
        await loadVersions();
        toast({ title: "Timetable published", description: "The imported schedule is now available to students and parents in the class, and teachers with active matching assignments." });
      } else {
        await loadVersions();
        toast({ title: "Draft saved", description: response.data?.sourceStored === false ? "The draft is saved; the original workbook could not be retained on this server." : "This draft is private until you publish it." });
      }
    }
    catch (error: any) {
      if (draftSaved) await loadVersions();
      toast({ variant: "destructive", title: draftSaved ? "Draft saved, but publication failed" : "Draft was not saved", description: error?.response?.data?.message ?? (draftSaved ? "The draft is still available under Timetable versions. Resolve the issue there and retry publication." : "Your preview remains available. Retry after resolving the issue.") });
    }
    finally { setWorking(false); }
  };
  const publish = async (version: Version) => {
    if (!window.confirm(`Publish ${version.class?.name ?? "this class"} ${version.academicYear} ${version.term} timetable revision ${version.revision}? This makes the schedule visible to the affected school accounts.`)) return;
    setWorking(true);
    try { await axios.post(`/timetables/versions/${version.id}/publish`); await loadVersions(); await openVersion(version); toast({ title: "Timetable published", description: "The schedule is now available to affected users." }); }
    catch (error: any) { toast({ variant: "destructive", title: "Timetable was not published", description: error?.response?.data?.message ?? "Resolve the scheduling conflict and retry." }); }
    finally { setWorking(false); }
  };
  const saveDraftMetadata = async () => {
    if (!selected?.id) return;
    setWorking(true);
    try { await axios.patch(`/timetables/versions/${selected.id}/metadata`, { academicYear: selectedYearDraft, term: selectedTermDraft }); await loadVersions(); await openVersion({ ...selected, academicYear: selectedYearDraft, term: selectedTermDraft }); toast({ title: "Draft details updated", description: "The term may be left blank when your school does not use one." }); }
    catch (error: any) { toast({ variant: "destructive", title: "Could not update draft details", description: error?.response?.data?.message ?? "Reload the draft and try again." }); }
    finally { setWorking(false); }
  };
  const reviseVersion = async (version: Version) => {
    if (!window.confirm(`Create an editable draft revision of ${version.class?.name ?? "this class"} timetable? The published timetable will stay active until the new revision is published.`)) return;
    setWorking(true);
    try { const response = await axios.post(`/timetables/versions/${version.id}/revise`); await loadVersions(); await openVersion(response.data.data); setActiveTab("versions"); toast({ title: "Revision draft created", description: "Edit the lessons below, then publish the revision when it is ready." }); }
    catch (error: any) { toast({ variant: "destructive", title: "Could not create revision", description: error?.response?.data?.message ?? "Reload the timetable and try again." }); }
    finally { setWorking(false); }
  };
  const patchLessonDraft = (id: string, patch: Partial<LessonEdit>) => setLessonEdits(old => ({ ...old, [id]: { ...old[id], ...patch } }));
  const saveLessonEdit = async (lessonId: string) => {
    const edit = lessonEdits[lessonId]; if (!selected || !edit) return;
    setWorking(true);
    try { await axios.patch(`/timetables/versions/${selected.id}/lessons/${lessonId}`, { ...edit, status: edit.isBreak ? "break" : "scheduled" }); await openVersion(selected); await loadVersions(); toast({ title: "Lesson updated" }); }
    catch (error: any) { toast({ variant: "destructive", title: "Lesson was not updated", description: error?.response?.data?.message ?? "Check the lesson fields and retry." }); }
    finally { setWorking(false); }
  };
  const removeDraftLesson = async (lesson: any) => {
    if (!selected || !window.confirm(`Remove ${lesson.name ?? "this lesson"} from the draft? This change is recorded in the timetable history.`)) return;
    setWorking(true);
    try { await axios.delete(`/timetables/versions/${selected.id}/lessons/${lesson.id}`); await openVersion(selected); await loadVersions(); toast({ title: "Lesson removed from draft" }); }
    catch (error: any) { toast({ variant: "destructive", title: "Lesson was not removed", description: error?.response?.data?.message ?? "Reload the draft and retry." }); }
    finally { setWorking(false); }
  };
  const removeDraft = async (version: Version) => {
    if (!window.confirm(`Remove draft revision ${version.revision} for ${version.class?.name ?? "this class"}? It will be archived and kept in history.`)) return;
    setWorking(true);
    try { await axios.post(`/timetables/versions/${version.id}/archive`); if (selected?.id === version.id) setSelected(null); await loadVersions(); toast({ title: "Draft removed from active timetables", description: "The archived version remains available in timetable history." }); }
    catch (error: any) { toast({ variant: "destructive", title: "Could not remove draft", description: error?.response?.data?.message ?? "Reload and retry." }); }
    finally { setWorking(false); }
  };
  const archive = async (version: Version) => { if (!window.confirm(`Archive revision ${version.revision} for ${version.class?.name ?? "this class"}?`)) return; setWorking(true); try { await axios.post(`/timetables/versions/${version.id}/archive`); await loadVersions(); toast({ title: "Timetable archived" }); } catch (error: any) { toast({ variant: "destructive", title: "Could not archive timetable", description: error?.response?.data?.message ?? "Reload and retry." }); } finally { setWorking(false); } };
  const errors = useMemo(() => rows.reduce((n, row) => n + row.errors.length, 0), [rows]);
  const warnings = useMemo(() => rows.reduce((n, row) => n + row.warnings.length, 0), [rows]);
  const download = async (path: string, name: string) => { try { const exportFilters = new URLSearchParams(Object.entries(appliedFilters).filter(([,value])=>Boolean(value)) as [string,string][]); const suffix=exportFilters.toString(); const urlPath = path.startsWith("/timetables/export") && suffix ? `${path}?${suffix}` : path; const response = await axios.get(urlPath, { responseType: "blob" }); const url = URL.createObjectURL(response.data); const link = document.createElement("a"); link.href = url; link.download = name; link.click(); window.setTimeout(()=>URL.revokeObjectURL(url),1000); } catch (error: any) { toast({ variant: "destructive", title: "Download failed", description: error?.response?.data?.message ?? "You may not have access to this export. Retry after reconnecting." }); } };
  const addManualRow = () => { if (!academicYear.trim()) { toast({ variant: "destructive", title: "Academic year required", description: "Enter the academic year before adding a manual timetable row." }); return; } setSelected(null); setRows(old => [...old, { rowNumber: old.length ? Math.max(...old.map(x=>x.rowNumber))+1 : 1, academicYear, term, className: "", day: "MONDAY", periodNumber: null, start: "08:30", end: "09:15", subjectName: "", teacherName: "", roomName: "", errors: [], warnings: [] }]); setActiveTab("preview"); };

  return <Section id="timetable-management" title="Timetable management">
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-sm text-muted-foreground">Build, review, and publish schedules from structured lesson records.</p><p className="mt-1 text-xs text-muted-foreground">School time zone: Asia/Yangon · Excel Workbook (.xlsx)</p></div><Button variant="link" className="justify-start px-0" onClick={()=>void download("/timetables/template.xlsx","connected-timetable-template.xlsx")}><Download className="mr-2 h-4 w-4"/>Download Excel template</Button></div>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
      <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:w-fit sm:grid-cols-4">
        <TabsTrigger value="overview" className="gap-2"><Sparkles className="h-4 w-4"/>Overview</TabsTrigger>
        <TabsTrigger value="create" className="gap-2"><Upload className="h-4 w-4"/>Create</TabsTrigger>
        <TabsTrigger value="preview" className="gap-2"><LayoutGrid className="h-4 w-4"/>Preview{rows.length > 0 && <span className="ml-1 rounded-full bg-primary/10 px-1.5 text-xs">{rows.length}</span>}</TabsTrigger>
        <TabsTrigger value="versions" className="gap-2"><Layers3 className="h-4 w-4"/>Timetables</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="mt-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Card className="p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"><p className="text-xs text-muted-foreground">Published versions</p><p className="mt-1 text-2xl font-semibold">{summary.published}</p></Card><Card className="p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"><p className="text-xs text-muted-foreground">Draft versions</p><p className="mt-1 text-2xl font-semibold">{summary.drafts}</p></Card><Card className="p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"><p className="text-xs text-muted-foreground">Active classes</p><p className="mt-1 text-2xl font-semibold">{summary.activeClasses}</p></Card><Card className="p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"><p className="text-xs text-muted-foreground">Import conflicts</p><p className="mt-1 text-2xl font-semibold">{rows.reduce((n,row)=>n+row.errors.filter(e=>/overlap/i.test(e)).length,0)}</p></Card></div>
      <Card className="flex flex-col items-start justify-between gap-4 border-primary/20 bg-gradient-to-br from-primary/5 via-background to-background p-5 sm:flex-row sm:items-center"><div><h2 className="font-semibold">Build your next class schedule</h2><p className="mt-1 text-sm text-muted-foreground">Import a workbook or start with lesson rows. Review the weekly matrix before publishing.</p></div><Button onClick={()=>setActiveTab("create")}><Upload className="mr-2 h-4 w-4"/>Create timetable</Button></Card>
      </TabsContent>
      <TabsContent value="create" className="mt-0">
      <Card className="space-y-4 p-4 sm:p-5"><div className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-primary"/><div><h2 className="font-semibold">Import Excel timetable</h2><p className="text-sm text-muted-foreground">Rows are checked and mapped before saving a draft.</p></div></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Academic year<input className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={academicYear} onChange={e => setAcademicYear(e.target.value)} placeholder="Read from workbook or enter one"/></label><label className="text-sm">Term / semester <span className="text-muted-foreground">(optional)</span><input className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={term} onChange={e => setTerm(e.target.value)} placeholder="Only enter if your school uses terms"/></label></div>
        <label onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();const dropped=event.dataTransfer.files[0];if(!dropped)return;if(!/\.xlsx$/i.test(dropped.name)||dropped.size>5*1024*1024){toast({variant:"destructive",title:"Unsupported timetable file",description:"Choose an .xlsx workbook no larger than 5 MB."});return;}setFile(dropped);setRows([]);}} className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-4 text-center hover:bg-muted/40"><Upload className="h-5 w-5 text-primary"/><span className="text-sm font-medium">{file?.name ?? "Choose or drop an .xlsx workbook"}</span><span className="text-xs text-muted-foreground">Maximum 5 MB · Normalized row format</span><input type="file" accept=".xlsx" className="sr-only" onChange={e => {const selected=e.target.files?.[0]??null;if(selected&&(!/\.xlsx$/i.test(selected.name)||selected.size>5*1024*1024)){toast({variant:"destructive",title:"Unsupported timetable file",description:"Choose an .xlsx workbook no larger than 5 MB."});return;}setFile(selected);setRows([]);}}/></label>
        <div className="flex flex-wrap gap-2"><Button disabled={working} onClick={onFile}>{working ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin"/> : <Eye className="mr-2 h-4 w-4"/>}Preview workbook</Button><Button variant="outline" disabled={working} onClick={addManualRow}>Create timetable manually</Button></div>
      </Card>
      </TabsContent>
      <TabsContent value="preview" className="mt-0 space-y-4">
      {rows.length > 0 ? <>
      <Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><div className="flex items-center gap-2"><LayoutGrid className="h-5 w-5 text-primary"/><h2 className="font-semibold">Timetable schedule matrix</h2></div><p className="mt-1 text-sm text-muted-foreground">{[rows[0]?.className || "Class to be selected", rows[0]?.academicYear || academicYear, rows[0]?.term].filter(Boolean).join(" · ")} · {rows.length} lessons</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">Weekly preview</span></div><div className="p-3 sm:p-4"><ScheduleMatrix rows={rows}/><div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground"><span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-500"/>Subjects use consistent colors for quick scanning</span><span>— Free / no lesson imported</span></div></div></Card>
      <Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div className="flex items-start gap-2"><ListChecks className="mt-0.5 h-5 w-5 text-primary"/><div><h2 className="font-semibold">Edit and validate timetable · {rows.length}</h2><p className={`text-sm ${errors ? "text-destructive" : warnings ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-400"}`}>{errors ? `${errors} blocking issue(s) · fix these before saving` : warnings ? `Ready to save with ${warnings} optional mapping note(s). Imported teacher and room labels will be preserved.` : "No validation issues found"}</p></div></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={working || Boolean(errors) || rows.some(r => !r.classId || (!r.isBreak && !r.subjectId))} onClick={()=>void saveDraft(false)}>{working ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin"/> : <CalendarClock className="mr-2 h-4 w-4"/>}Save private draft</Button><Button disabled={working || Boolean(errors) || rows.some(r => !r.classId || (!r.isBreak && !r.subjectId))} onClick={()=>void saveDraft(true)}>{working ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin"/> : <Send className="mr-2 h-4 w-4"/>}Create &amp; publish</Button></div></div><p className="border-b px-4 py-3 text-sm text-muted-foreground">Term is optional and stays blank unless it is in the workbook or you enter it. Save a private draft for later review, or create and publish now so students, parents, and assigned teachers can see it.</p><div className="max-h-[32rem] overflow-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="sticky top-0 bg-muted"><tr>{["Row","Class","Day","Period","Start","End","Subject","Teacher","Room","Validation"].map(x=><th className="p-2 font-medium" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((row,index)=><tr key={`${row.day}-${row.rowNumber}-${row.periodNumber ?? "unassigned"}-${index}`} className="border-t align-top"><td className="p-2">{row.rowNumber}</td><td className="p-2"><EntitySelect value={row.classId} choices={classes} placeholder={row.className || "Choose"} onChange={classId=>patchRow(index,{classId})}/></td><td className="p-2"><select className="rounded border bg-background p-1" value={row.day} onChange={e=>patchRow(index,{day:e.target.value})}>{WEEKDAYS.map(day=><option key={day}>{day}</option>)}</select></td><td className="p-2"><input aria-label="Period number" className="w-14 rounded border bg-background p-1" value={row.periodNumber ?? ""} onChange={e=>patchRow(index,{periodNumber:Number(e.target.value)||null})}/></td><td className="p-2"><input className="w-20 rounded border bg-background p-1" value={row.start} onChange={e=>patchRow(index,{start:e.target.value})}/></td><td className="p-2"><input className="w-20 rounded border bg-background p-1" value={row.end} onChange={e=>patchRow(index,{end:e.target.value})}/></td><td className="p-2">{row.isBreak ? <span className="inline-flex rounded-full bg-orange-500/10 px-2 py-1 text-xs font-medium text-orange-800 dark:text-orange-200">{row.name || "Lunch (Break)"}</span> : <><EntitySelect value={row.subjectId} choices={subjects} placeholder={row.subjectName || "Choose"} onChange={subjectId=>patchRow(index,{subjectId})}/>{row.name && <input aria-label="Lesson title" className="mt-1 w-44 rounded border bg-background p-1 text-xs" value={row.name} onChange={e=>patchRow(index,{name:e.target.value})}/>}</>}</td><td className="p-2">{row.isBreak ? "—" : <EntitySelect value={row.teacherId} choices={teachers} placeholder={row.teacherName || "None"} optional onChange={teacherId=>patchRow(index,{teacherId,teacherName:teacherId ? teachers.find(x=>x.id===teacherId)?.name ?? "" : ""})}/>}</td><td className="p-2">{row.isBreak ? "—" : <EntitySelect value={row.roomId} choices={rooms} placeholder={row.roomName || "None"} optional onChange={roomId=>patchRow(index,{roomId,roomName:roomId ? rooms.find(x=>x.id===roomId)?.name ?? "" : ""})}/>}</td><td className="max-w-64 p-2 text-xs">{row.errors.length ? <span className="text-destructive">{row.errors.join(" ")}</span> : row.warnings.length ? <span className="text-amber-700 dark:text-amber-300">{row.warnings.join(" ")}</span> : "Ready"}</td></tr>)}</tbody></table></div></Card>
      </> : <Card className="p-10 text-center"><LayoutGrid className="mx-auto mb-3 h-8 w-8 text-muted-foreground"/><h2 className="font-semibold">No timetable preview yet</h2><p className="mt-1 text-sm text-muted-foreground">Upload an Excel workbook or create a lesson manually to see the weekly matrix.</p><Button className="mt-4" variant="outline" onClick={()=>setActiveTab("create")}>Start a timetable</Button></Card>}
      </TabsContent>
      <TabsContent value="versions" className="mt-0 space-y-4">
      <Card className="overflow-hidden"><div className="space-y-3 border-b p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Timetable versions</h2><p className="text-sm text-muted-foreground">Drafts remain private until published.</p></div><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Refresh" onClick={()=>void loadVersions()}><RefreshCw className="h-4 w-4"/></Button><Button variant="outline" onClick={()=>void download("/timetables/export.csv","connected-timetables.csv")}><Download className="mr-2 h-4 w-4"/>CSV</Button><Button variant="outline" onClick={()=>void download("/timetables/export.xlsx","connected-timetables.xlsx")}><FileSpreadsheet className="mr-2 h-4 w-4"/>Excel</Button></div></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><input aria-label="Search classes" className="rounded-md border bg-background px-2 py-2 text-sm" placeholder="Search class name" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter by class" className="rounded-md border bg-background px-2 py-2 text-sm" value={filterClass} onChange={e=>setFilterClass(e.target.value)}><option value="">All classes</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><select aria-label="Filter by status" className="rounded-md border bg-background px-2 py-2 text-sm" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{["draft","published","superseded","archived"].map(s=><option key={s}>{s}</option>)}</select><input aria-label="Filter academic year" className="rounded-md border bg-background px-2 py-2 text-sm" placeholder="Academic year" value={filterYear} onChange={e=>setFilterYear(e.target.value)}/><input aria-label="Filter term" className="rounded-md border bg-background px-2 py-2 text-sm" placeholder="Term / semester" value={filterTerm} onChange={e=>setFilterTerm(e.target.value)}/><select aria-label="Filter by teacher" className="rounded-md border bg-background px-2 py-2 text-sm" value={filterTeacher} onChange={e=>setFilterTeacher(e.target.value)}><option value="">All teachers</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><select aria-label="Filter by subject" className="rounded-md border bg-background px-2 py-2 text-sm" value={filterSubject} onChange={e=>setFilterSubject(e.target.value)}><option value="">All subjects</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><select aria-label="Filter by weekday" className="rounded-md border bg-background px-2 py-2 text-sm" value={filterDay} onChange={e=>setFilterDay(e.target.value)}><option value="">All days</option>{["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"].map(d=><option key={d}>{d}</option>)}</select><label className="text-xs text-muted-foreground">Effective from<input type="date" className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm text-foreground" value={filterFrom} onChange={e=>setFilterFrom(e.target.value)}/></label><label className="text-xs text-muted-foreground">Effective to<input type="date" className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm text-foreground" value={filterTo} onChange={e=>setFilterTo(e.target.value)}/></label><Button className="sm:col-span-2 lg:col-span-4" onClick={()=>setAppliedFilters({ ...(search?{search}:{}), ...(filterClass?{classId:filterClass}:{}), ...(status?{status}:{}), ...(filterYear?{academicYear:filterYear}:{}), ...(filterTerm?{term:filterTerm}:{}), ...(filterTeacher?{teacherId:filterTeacher}:{}), ...(filterSubject?{subjectId:filterSubject}:{}), ...(filterDay?{day:filterDay}:{}), ...(filterFrom?{effectiveFrom:filterFrom}:{}), ...(filterTo?{effectiveTo:filterTo}:{}) })}>Apply filters</Button></div></div>
        {loading ? <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin"/>Loading timetables…</div> : query.isError ? <div className="flex flex-col items-center gap-3 p-8 text-center"><p className="text-sm text-destructive">Timetables could not load. Check that the ConnectED API is running, then retry.</p><Button variant="outline" onClick={()=>void query.refetch()}><RefreshCw className="mr-2 h-4 w-4"/>Retry</Button></div> : versions.length ? <div className="divide-y">{versions.map(version=><div key={version.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><button className="min-w-0 text-left" onClick={()=>void openVersion(version)}><span className="block truncate font-medium">{[version.class?.name ?? "Class", version.academicYear, version.term].filter(Boolean).join(" · ")}</span><span className="text-sm text-muted-foreground">Revision {version.revision} · {version._count?.lessons ?? "—"} lessons · {new Date(version.createdAt).toLocaleDateString()}</span></button><div className="flex items-center gap-2"><span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize">{version.status.replace(/_/g," ")}</span><Button variant="outline" size="sm" onClick={()=>void openVersion(version)}>Preview</Button>{version.status === "draft" && <><Button size="sm" disabled={working} onClick={()=>void publish(version)}><Send className="mr-1 h-4 w-4"/>Publish</Button><Button variant="ghost" size="sm" disabled={working} onClick={()=>void removeDraft(version)}><Trash2 className="mr-1 h-4 w-4"/>Remove draft</Button></>}{version.status === "published" && <Button variant="outline" size="sm" disabled={working} onClick={()=>void reviseVersion(version)}>Create revision</Button>}{version.status === "superseded" && <Button variant="ghost" size="sm" disabled={working} onClick={()=>void archive(version)}>Archive</Button>}</div></div>)}</div> : <div className="p-8 text-center"><Users className="mx-auto mb-2 h-7 w-7 text-muted-foreground"/><p className="font-medium">No timetable versions yet</p><p className="text-sm text-muted-foreground">Upload and review a workbook to create the first draft.</p></div>}</Card>
      {selected && !rows.length && <Card className="overflow-hidden"><div className="flex items-start justify-between gap-3 border-b p-4"><div className="min-w-0 flex-1"><h2 className="font-semibold">{[selected.class?.name, selected.academicYear, selected.term].filter(Boolean).join(" · ")}</h2><p className="text-sm text-muted-foreground">Revision {selected.revision} · {selected.status} · {selected.lessons?.length ?? 0} lessons</p>{selected.status === "draft" && <div className="mt-3 grid max-w-xl gap-2 sm:grid-cols-[1fr_1fr_auto]"><label className="text-xs text-muted-foreground">Academic year<input className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground" value={selectedYearDraft} onChange={event=>setSelectedYearDraft(event.target.value)} /></label><label className="text-xs text-muted-foreground">Term / semester (optional)<input className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground" value={selectedTermDraft} onChange={event=>setSelectedTermDraft(event.target.value)} placeholder="Leave blank if not used" /></label><Button className="self-end" variant="outline" size="sm" disabled={working} onClick={()=>void saveDraftMetadata()}>Save details</Button></div>}</div><div className="flex gap-2">{selected.sourceFileKey && <Button variant="outline" size="sm" onClick={()=>void download(`/timetables/versions/${selected.id}/original`,selected.sourceFileName??"timetable.xlsx")}><Download className="mr-2 h-4 w-4"/>Original workbook</Button>}<Button variant="ghost" onClick={()=>setSelected(null)}>Close</Button></div></div>{selected.lessons?.length ? <div className="p-3 sm:p-4"><ScheduleMatrix rows={selected.lessons.map((lesson:any): LessonRow => ({ rowNumber: 0, academicYear: selected.academicYear, term: selected.term ?? "", className: selected.class?.name ?? "", day: lesson.day, periodNumber: lesson.periodNumber, start: savedLessonTime(lesson.startTime), end: savedLessonTime(lesson.endTime), subjectName: lesson.subject?.name ?? "", name: lesson.name ?? undefined, isBreak: String(lesson.status).toLowerCase() === "break", teacherName: lesson.teacher?.fullName ?? lesson.teacherLabel ?? "", roomName: lesson.room?.name ?? lesson.roomLabel ?? "", classId: lesson.classId, subjectId: lesson.subjectId ?? undefined, teacherId: lesson.teacherId ?? undefined, roomId: lesson.roomId ?? undefined, errors: [], warnings: [] }))}/></div>:<div className="p-6 text-sm text-muted-foreground">This version has no lessons.</div>}{selected.status === "draft" && <div className="space-y-3 border-t p-4"><div><h3 className="font-semibold">Edit draft lessons</h3><p className="text-xs text-muted-foreground">Published versions stay unchanged. Save lesson edits here, then publish the draft when ready.</p></div>{(selected.lessons ?? []).map((lesson:any) => { const edit=lessonEdits[lesson.id]; if(!edit)return null; return <div key={lesson.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-6"><label className="text-xs text-muted-foreground">Day<select className="mt-1 w-full rounded border bg-background p-2 text-sm text-foreground" value={edit.day} onChange={e=>patchLessonDraft(lesson.id,{day:e.target.value})}>{WEEKDAYS.map(day=><option key={day} value={day}>{displayDay(day)}</option>)}</select></label><label className="text-xs text-muted-foreground">Period<input type="number" min="1" className="mt-1 w-full rounded border bg-background p-2 text-sm text-foreground" value={edit.periodNumber ?? ""} onChange={e=>patchLessonDraft(lesson.id,{periodNumber:Number(e.target.value)||null})}/></label><label className="text-xs text-muted-foreground">Start<input type="time" className="mt-1 w-full rounded border bg-background p-2 text-sm text-foreground" value={edit.start} onChange={e=>patchLessonDraft(lesson.id,{start:e.target.value})}/></label><label className="text-xs text-muted-foreground">End<input type="time" className="mt-1 w-full rounded border bg-background p-2 text-sm text-foreground" value={edit.end} onChange={e=>patchLessonDraft(lesson.id,{end:e.target.value})}/></label><label className="text-xs text-muted-foreground">Lesson name<input className="mt-1 w-full rounded border bg-background p-2 text-sm text-foreground" value={edit.name} onChange={e=>patchLessonDraft(lesson.id,{name:e.target.value})}/></label><label className="text-xs text-muted-foreground">Type<select className="mt-1 w-full rounded border bg-background p-2 text-sm text-foreground" value={edit.isBreak?"break":"lesson"} onChange={e=>patchLessonDraft(lesson.id,{isBreak:e.target.value==="break"})}><option value="lesson">Lesson</option><option value="break">Break</option></select></label>{!edit.isBreak&&<><label className="text-xs text-muted-foreground">Subject<EntitySelect value={edit.subjectId} choices={subjects} placeholder={lesson.subject?.name??"Choose subject"} onChange={subjectId=>patchLessonDraft(lesson.id,{subjectId})}/></label><label className="text-xs text-muted-foreground">Teacher<EntitySelect value={edit.teacherId} choices={teachers} placeholder={edit.teacherLabel||"Unassigned"} optional onChange={teacherId=>patchLessonDraft(lesson.id,{teacherId,teacherLabel:teacherId?teachers.find(x=>x.id===teacherId)?.name??"":edit.teacherLabel})}/></label><label className="text-xs text-muted-foreground">Room<EntitySelect value={edit.roomId} choices={rooms} placeholder={edit.roomLabel||"Unassigned"} optional onChange={roomId=>patchLessonDraft(lesson.id,{roomId,roomLabel:roomId?rooms.find(x=>x.id===roomId)?.name??"":edit.roomLabel})}/></label></>}<div className="flex items-end gap-2 sm:col-span-2 lg:col-span-6"><Button size="sm" disabled={working} onClick={()=>void saveLessonEdit(lesson.id)}><CalendarClock className="mr-1 h-4 w-4"/>Save lesson</Button><Button size="sm" variant="outline" disabled={working} onClick={()=>void removeDraftLesson(lesson)}><Trash2 className="mr-1 h-4 w-4"/>Remove lesson</Button></div></div>; })}</div>}{selected.audits?.length>0&&<details className="border-t p-4"><summary className="cursor-pointer text-sm font-medium">Publication and change history ({selected.audits.length})</summary><ul className="mt-3 space-y-2">{selected.audits.map((entry:any)=><li key={entry.id} className="flex flex-wrap justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-xs"><span className="font-medium">{entry.action.replace(/_/g," ")} · {entry.actorRole}</span><span className="text-muted-foreground">{entry.actorId} · {new Date(entry.createdAt).toLocaleString()}</span></li>)}</ul></details>}</Card>}
      </TabsContent>
      </Tabs>
    </div>
  </Section>;
};

const EntitySelect: React.FC<{ value?: string; choices: Choice[]; placeholder: string; optional?: boolean; onChange: (value: string) => void }> = ({value,choices,placeholder,optional,onChange}) => <select className={`max-w-44 rounded border bg-background p-1 ${!value && !optional ? "border-amber-500" : ""}`} aria-label={placeholder} value={value ?? ""} onChange={e=>onChange(e.target.value)}><option value="">{placeholder}</option>{choices.map(choice=><option key={choice.id} value={choice.id}>{choice.name}</option>)}</select>;

export default TimetablesPage;
