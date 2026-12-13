import { retryTransaction } from "../../lib/retry-transaction";
import { Router } from "express";
import multer from "multer";
import ExcelJS from "exceljs";
import { mkdir, copyFile, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { overlaps, schoolMinutes as minutes, schoolTime } from "./timetable-domain";
import { prisma } from "../../config/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { badRequest, forbidden, notFound } from "../../lib/errors";
import { ADMIN_ROLES } from "../../lib/authz";
import { isObjectId } from "../../lib/query";
import { isWithinWindow } from "../../lib/teaching-scope";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const privateTimetableDir = path.resolve(process.env.TIMETABLE_STORAGE_DIR || path.join(__dirname, "../../../private-uploads/timetables"));
const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const isAdmin = (req: any) => ADMIN_ROLES.includes(req.user?.role);
const requireAdmin = (req: any) => { if (!isAdmin(req)) throw forbidden("Timetable administration requires an administrator"); };
const applyEffectiveRange = (where: Record<string, any>, query: Record<string, any>) => {
  if (!query.effectiveFrom && !query.effectiveTo) return;
  where.effectiveFrom = {};
  const checkedDate = (raw: unknown, label: string, endOfDay = false) => {
    const input = String(raw);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) throw badRequest(`Invalid ${label} date`);
    const date = new Date(`${input}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input) throw badRequest(`Invalid ${label} date`);
    return date;
  };
  if (query.effectiveFrom) where.effectiveFrom.gte = checkedDate(query.effectiveFrom, "effective from");
  if (query.effectiveTo) where.effectiveFrom.lte = checkedDate(query.effectiveTo, "effective to", true);
};
const cellText = (value: ExcelJS.CellValue | undefined) => {
  if (value == null) return "";
  if (typeof value === "object" && "text" in value) return String(value.text ?? "").trim();
  if (value instanceof Date) return value.toISOString();
  return String(value).trim();
};
const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
const classKey = (value: string) =>
  norm(value)
    .replace(/^grade\s+/i, "")
    .replace(/\s+class$/i, "")
    .replace(/[()\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const personKey = (value: string) => norm(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[.,'’]/g, "").replace(/^(?:dr|daw|mr|mrs|ms|u|ma|ဦး|ဒေါ်|မောင်|မ|ကို)\s*/i, "").replace(/\s+/g, " ");
const roomKey = (value: string) => norm(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const uniqueMatch = <T,>(items: T[], value: string, label: (item: T) => string, key: (text: string) => string): T | undefined => {
  const matches = items.filter(item => key(label(item)) === key(value));
  return matches.length === 1 ? matches[0] : undefined;
};
type ParsedRow = { rowNumber: number; academicYear: string; term: string; className: string; day: string; periodNumber: number | null; start: string; end: string; subjectName: string; name?: string; isBreak?: boolean; teacherName: string; roomName: string; classRef: string; subjectRef: string; teacherRef: string; roomRef: string; classId?: string; subjectId?: string; teacherId?: string; roomId?: string; errors: string[]; warnings: string[] };

export async function parseTimetableWorkbook(buffer: Buffer): Promise<ParsedRow[]> {
  const workbook = new ExcelJS.Workbook();
  try { await workbook.xlsx.load(buffer as any); } catch { throw badRequest("This is not a readable .xlsx workbook. Save the file as Excel Workbook (.xlsx) and try again."); }
  if (workbook.worksheets.filter(item => item.rowCount > 1).length > 1) throw badRequest("This workbook has multiple populated sheets. Use a single normalized timetable sheet so the rows can be reviewed unambiguously.");
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) throw badRequest("The workbook needs a header row and at least one lesson row.");
  let containsFormula = false;
  sheet.eachRow(row => row.eachCell(cell => { const value = cell.value; if (value && typeof value === "object" && ("formula" in value || "sharedFormula" in value)) containsFormula = true; }));
  if (containsFormula) throw badRequest("Formula cells are not accepted in timetable imports. Replace them with fixed text or values and upload again.");
  // Also accept the common school timetable grid: a weekday in column A,
  // time ranges across the header, and a lesson description in each cell.
  // Only cells with a course code found in the workbook's reference section
  // are treated as lessons; breaks and free-text activities are not guessed.
  const gridHeader = Array.from({ length: sheet.rowCount }, (_, index) => sheet.getRow(index + 1)).find(row => {
    if (norm(cellText(row.getCell(1).value)) !== "day") return false;
    let ranges = 0;
    row.eachCell((cell, column) => { if (column > 1 && /^\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}$/.test(cellText(cell.value))) ranges++; });
    return ranges > 0;
  });
  if (gridHeader) {
    const metadataTitle = cellText(sheet.getCell("A1").value);
    const title = `${metadataTitle} ${cellText(sheet.getCell("A2").value)}`;
    const year = title.match(/\b(\d{4}\s*[-–/]\s*\d{4})\b/)?.[1]?.replace(/\s+/g, "") ?? "";
    const term = title.match(/\b(?:term|semester)\s*[1-9]\b/i)?.[0]?.replace(/\s+/g, " ") ?? "";
    const classMatch = title.match(/\bGrade\s*(\d{1,2})\s*(?:\(\s*([A-Z0-9]+)\s*\)|([A-Z0-9]+))/i);
    const className = classMatch ? `${classMatch[1]} ${classMatch[2] ?? classMatch[3]}` : "";
    const subjectName = metadataTitle.split(",").map(value => value.trim()).filter(Boolean).at(-1) ?? "";
    const courseReference = new Map<string, string>();
    for (let rowNumber = gridHeader.number + 1; rowNumber <= sheet.rowCount; rowNumber++) {
      const code = cellText(sheet.getRow(rowNumber).getCell(1).value).match(/\b([A-Z]{2,4}\s*-\s*\d{4})\b/i)?.[1];
      const description = cellText(sheet.getRow(rowNumber).getCell(2).value);
      if (code && description) courseReference.set(code.replace(/\s+/g, "").toUpperCase(), description);
    }
    const columnTimes: Array<{ column: number; start: number; end: number }> = [];
    let previousEnd = -1;
    gridHeader.eachCell((cell, column) => {
      if (column === 1) return;
      const match = cellText(cell.value).match(/^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/);
      if (!match) return;
      const clock = (text: string) => { const [hour, minute] = text.split(":").map(Number); return hour * 60 + minute; };
      let start = clock(match[1]); let end = clock(match[2]);
      while (previousEnd >= 0 && start < previousEnd) start += 12 * 60;
      while (end <= start) end += 12 * 60;
      if (end > 24 * 60 || start >= end) return;
      columnTimes.push({ column, start, end }); previousEnd = end;
    });
    const rows: ParsedRow[] = [];
    const days = new Set(DAYS);
    for (let rowNumber = gridHeader.number + 1; rowNumber <= sheet.rowCount; rowNumber++) {
      const row = sheet.getRow(rowNumber); const day = cellText(row.getCell(1).value).toUpperCase();
      if (!days.has(day)) continue;
      for (let slot = 0; slot < columnTimes.length;) {
        const period = columnTimes[slot]; const cellValue = cellText(row.getCell(period.column).value).trim();
        const code = cellValue.match(/\b([A-Z]{2,4}\s*-\s*\d{4})\b/i)?.[1];
        const followingCodes = [...cellValue.matchAll(/\b[A-Z]{2,4}\s*-\s*\d{4}\b/gi)];
        const details = [...new Set(followingCodes.map(match => courseReference.get(match[0].replace(/\s+/g, "").toUpperCase())).filter((value): value is string => Boolean(value)))];
        const detail = details.join(" / ");
        const isBreak = /\b(lunch|break)\b/i.test(cellValue);
        if ((!code || !detail) && !isBreak) { slot++; continue; }
        let last = slot;
        while (last + 1 < columnTimes.length && cellText(row.getCell(columnTimes[last + 1].column).value).trim() === cellValue) last++;
        const start = `${String(Math.floor(period.start / 60)).padStart(2, "0")}:${String(period.start % 60).padStart(2, "0")}`;
        const finish = columnTimes[last].end;
        const end = `${String(Math.floor(finish / 60)).padStart(2, "0")}:${String(finish % 60).padStart(2, "0")}`;
        const warnings = followingCodes.length > 1 ? ["This cell lists multiple course codes; verify the combined lesson before saving."] : [];
        const afterFirstLine = cellValue.split(/\r?\n/).slice(1).map(value => value.trim()).filter(Boolean);
        const firstLineTeacher = cellValue.split(/\r?\n/)[0].replace(/\b[A-Z]{2,4}\s*-\s*\d{4}\b/i, "").replace(/\([^)]*\)/g, "").trim();
        const roomName = cellValue.match(/(?<![A-Z0-9])(?:Lab[- ]?\d+|Theatra[- ]?\d+|T-?\d+|\d{2,3}\s*\([A-Z]{1,4}\))/i)?.[0] ?? "";
        const teacherName = firstLineTeacher || afterFirstLine.find(value => !/(?<![A-Z0-9])(?:Lab[- ]?\d+|Theatra[- ]?\d+|T-?\d+|\d{2,3}\s*\([A-Z]{1,4}\))/i.test(value)) || "";
        const errors: string[] = [];
        if (!year) errors.push("Academic year could not be read from the workbook title; enter it in the import form.");
        if (!className) errors.push("Class could not be read from the workbook title; use the normalized template or add a Grade N (Section) title.");
        if (!subjectName) errors.push("Subject could not be read from the workbook title; use the normalized template or include the subject after the class name.");
        rows.push({ rowNumber, academicYear: year, term, className, day, periodNumber: slot + 1, start, end, subjectName: isBreak ? "" : subjectName, name: isBreak ? (cellValue.match(/lunch/i) ? "Lunch (Break)" : "Break") : detail, isBreak, teacherName: isBreak ? "" : teacherName, teacherRef: "", roomName: isBreak ? "" : roomName, roomRef: "", classRef: "", subjectRef: "", errors, warnings });
        slot = last + 1;
      }
    }
    if (!rows.length) throw badRequest("No lessons with course codes were found under the weekday rows. Use the normalized Excel template or add a course-code reference section.");
    return rows;
  }
  const headers = new Map<string, number>();
  let duplicateHeader = false;
  sheet.getRow(1).eachCell((cell, col) => { const header = norm(cellText(cell.value)); if (header && headers.has(header)) duplicateHeader = true; else if (header) headers.set(header, col); });
  if (duplicateHeader) throw badRequest("The header row contains duplicate column names. Rename each timetable column so it is unique.");
  const aliases: Record<string, string[]> = { academicYear: ["academic year", "year"], term: ["term", "semester"], className: ["class", "class name"], classRef: ["class id"], day: ["day", "weekday"], periodNumber: ["period", "period number"], start: ["start time", "start"], end: ["end time", "end"], subjectName: ["subject", "subject name"], subjectRef: ["subject id"], teacherName: ["teacher", "teacher name"], teacherRef: ["teacher id"], roomName: ["room", "room name"], roomRef: ["room id"] };
  const columns: Record<string, number | undefined> = {};
  for (const [key, names] of Object.entries(aliases)) columns[key] = names.map(n => headers.get(n)).find(Boolean);
  const required = ["day", "start", "end"];
  const missing = required.filter(key => !columns[key]);
  if (!columns.className && !columns.classRef) missing.push("class or class id");
  if (!columns.subjectName && !columns.subjectRef) missing.push("subject or subject id");
  if (missing.length) throw badRequest(`Missing required columns: ${missing.join(", ")}. Use the downloadable template.`);
  const rows: ParsedRow[] = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const values: Record<string, string> = {};
    for (const [key, col] of Object.entries(columns)) {
      if (!col) { values[key] = ""; continue; }
      const value = row.getCell(col).value;
      if ((key === "start" || key === "end") && value instanceof Date) {
        values[key] = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(value);
      } else if ((key === "start" || key === "end") && typeof value === "number" && value >= 0 && value < 1) {
        const minutes = Math.round(value * 24 * 60); values[key] = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      } else values[key] = cellText(value);
    }
    if (!Object.values(values).some(Boolean)) continue;
    const day = values.day.toUpperCase();
    const periodNumber = values.periodNumber && /^\d+$/.test(values.periodNumber) ? Number(values.periodNumber) : null;
    const errors: string[] = [];
    if (!DAYS.includes(day)) errors.push("Day must be a weekday name (for example, Monday).");
    if (!values.className && !values.classRef) errors.push("Class or Class ID is required.");
    if (!values.subjectName && !values.subjectRef) errors.push("Subject or Subject ID is required.");
    const startDate = schoolTime(values.start); const endDate = schoolTime(values.end);
    if (!startDate || !endDate) errors.push("Enter start and end time as HH:MM or h:MM AM/PM.");
    else if (minutes(startDate) >= minutes(endDate)) errors.push("End time must be later than start time.");
    if (values.periodNumber && !periodNumber) errors.push("Period must be a positive whole number.");
    rows.push({ rowNumber: r, academicYear: values.academicYear, term: values.term, className: values.className, day, periodNumber, start: values.start, end: values.end, subjectName: values.subjectName, teacherName: values.teacherName, roomName: values.roomName, classRef: values.classRef, subjectRef: values.subjectRef, teacherRef: values.teacherRef, roomRef: values.roomRef, errors, warnings: [] });
  }
  if (!rows.length) throw badRequest("No lesson rows were found in the workbook.");
  return rows;
}

async function mapRows(rows: ParsedRow[]) {
  const [classes, subjects, teachers, rooms] = await Promise.all([
    prisma.class.findMany({ select: { id: true, name: true } }), prisma.subject.findMany({ select: { id: true, name: true } }),
    prisma.teacher.findMany({ select: { id: true, fullName: true } }), prisma.room.findMany({ select: { id: true, name: true } }),
  ]);
  for (const row of rows) {
    const cls = row.classRef
      ? (isObjectId(row.classRef) ? classes.find(x => x.id === row.classRef) : undefined)
      : classes.find(x => norm(x.name) === norm(row.className)) ??
        classes.find(x => classKey(x.name) === classKey(row.className));
    const subject = row.subjectRef ? (isObjectId(row.subjectRef) ? subjects.find(x=>x.id===row.subjectRef) : undefined) : subjects.find(x => norm(x.name) === norm(row.subjectName));
    const teacher = row.teacherRef ? (isObjectId(row.teacherRef) ? teachers.find(x=>x.id===row.teacherRef) : undefined) : row.teacherName ? teachers.find(x => norm(x.fullName) === norm(row.teacherName)) ?? uniqueMatch(teachers, row.teacherName, x => x.fullName, personKey) : undefined;
    const room = row.roomRef ? (isObjectId(row.roomRef) ? rooms.find(x=>x.id===row.roomRef) : undefined) : row.roomName ? rooms.find(x => norm(x.name) === norm(row.roomName)) ?? uniqueMatch(rooms, row.roomName, x => x.name, roomKey) : undefined;
    if (!cls) row.errors.push(`Class “${row.className || row.classRef}” was not matched to an existing class.`); else { row.classId = cls.id; row.className = cls.name; }
    if (!row.isBreak) { if (!subject) row.errors.push(`Subject “${row.subjectName || row.subjectRef}” was not matched to an existing subject.`); else { row.subjectId = subject.id; row.subjectName = subject.name; } }
    if (row.teacherRef && !teacher) row.errors.push(`Teacher ID “${row.teacherRef}” was not found; select a valid teacher or clear the ID.`);
    else if (row.teacherName && !teacher) row.warnings.push(`Teacher “${row.teacherName}” is not linked to a teacher account; the imported name will still appear on the timetable.`);
    else if (teacher) { row.teacherId = teacher.id; row.teacherName = teacher.fullName; }
    if (row.roomRef && !room) row.errors.push(`Room ID “${row.roomRef}” was not found; select a valid room or clear the ID.`);
    else if (row.roomName && !room) row.warnings.push(`Room “${row.roomName}” is not configured; the imported room label will still appear on the timetable.`);
    else if (room) { row.roomId = room.id; row.roomName = room.name; }
  }
  const assignments = await prisma.teachingAssignment.findMany({
    where: { status: "active", OR: rows.filter(r => r.teacherId && r.classId && r.subjectId).map(r => ({ teacherId: r.teacherId, classId: r.classId, subjectId: r.subjectId })) },
    select: { teacherId: true, classId: true, subjectId: true },
  });
  for (const row of rows) if (row.teacherId && row.classId && row.subjectId && !assignments.some(a => a.teacherId === row.teacherId && a.classId === row.classId && a.subjectId === row.subjectId)) {
    row.warnings.push(`Teacher “${row.teacherName}” will be assigned to ${row.className} · ${row.subjectName} automatically when saved.`);
  }
  // Conflicts among imported rows are reported before draft creation.
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i], b = rows[j];
    if (!a.classId || !b.classId || a.day !== b.day) continue;
    const a0 = schoolTime(a.start), a1 = schoolTime(a.end), b0 = schoolTime(b.start), b1 = schoolTime(b.end);
    if (!a0 || !a1 || !b0 || !b1 || !overlaps(minutes(a0), minutes(a1), minutes(b0), minutes(b1))) continue;
    const actor = a.classId === b.classId ? "class" : a.teacherId && a.teacherId === b.teacherId ? "teacher" : a.roomId && a.roomId === b.roomId ? "room" : null;
    if (actor) { a.errors.push(`Overlaps row ${b.rowNumber} for the same ${actor}.`); b.errors.push(`Overlaps row ${a.rowNumber} for the same ${actor}.`); }
  }
  return rows;
}

router.get("/template.csv", asyncHandler(async (_req, res) => {
  res.type("text/csv; charset=utf-8").attachment("connected-timetable-template.csv").send("Academic Year,Term,Class,Class ID,Day,Period,Start Time,End Time,Subject,Subject ID,Teacher,Teacher ID,Room,Room ID\n");
}));

router.get("/template.xlsx", asyncHandler(async (_req, res) => {
  const workbook = new ExcelJS.Workbook(); workbook.creator = "ConnectED";
  const sheet = workbook.addWorksheet("Timetable");
  sheet.columns = [{ header: "Academic Year", key: "year", width: 18 }, { header: "Term", key: "term", width: 18 }, { header: "Class", key: "class", width: 22 }, { header: "Class ID", key: "classId", width: 26 }, { header: "Day", key: "day", width: 16 }, { header: "Period", key: "period", width: 12 }, { header: "Start Time", key: "start", width: 14 }, { header: "End Time", key: "end", width: 14 }, { header: "Subject", key: "subject", width: 22 }, { header: "Subject ID", key: "subjectId", width: 26 }, { header: "Teacher", key: "teacher", width: 24 }, { header: "Teacher ID", key: "teacherId", width: 26 }, { header: "Room", key: "room", width: 18 }, { header: "Room ID", key: "roomId", width: 26 }];
  sheet.getRow(1).font = { bold: true }; sheet.addRow({}); sheet.views = [{ state: "frozen", ySplit: 1 }];
  res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment("connected-timetable-template.xlsx").send(Buffer.from(await workbook.xlsx.writeBuffer()));
}));

router.get("/summary", asyncHandler(async (req, res) => {
  requireAdmin(req);
  const [published, drafts, superseded, archived, activeClasses] = await Promise.all([
    prisma.timetableVersion.count({ where: { status: "published" } }), prisma.timetableVersion.count({ where: { status: "draft" } }),
    prisma.timetableVersion.count({ where: { status: "superseded" } }), prisma.timetableVersion.count({ where: { status: "archived" } }),
    prisma.class.count({ where: { status: "active" } }),
  ]);
  res.json({ success: true, data: { published, drafts, superseded, archived, activeClasses } });
}));

// The management screen needs the same bounded choice lists, summary, and
// filtered versions on every visit. Returning them together avoids a burst of
// independent browser requests (and lets the client deduplicate StrictMode
// remounts through React Query).
router.get("/management", asyncHandler(async (req, res) => {
  requireAdmin(req);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const where: any = {};
  for (const key of ["classId", "status", "academicYear", "term"]) if (req.query[key]) where[key] = String(req.query[key]);
  if (req.query.search) where.class = { is: { name: { contains: String(req.query.search).slice(0, 80), mode: "insensitive" } } };
  if (where.classId && !isObjectId(where.classId)) throw badRequest("Invalid class id");
  const lessonWhere: any = {};
  for (const key of ["teacherId", "subjectId"]) if (req.query[key]) {
    if (!isObjectId(String(req.query[key]))) throw badRequest(`Invalid ${key}`);
    lessonWhere[key] = String(req.query[key]);
  }
  if (req.query.day) {
    const day = String(req.query.day).toUpperCase();
    if (!DAYS.includes(day)) throw badRequest("Invalid weekday");
    lessonWhere.day = day;
  }
  if (Object.keys(lessonWhere).length) where.lessons = { some: lessonWhere };
  applyEffectiveRange(where, req.query as any);
  const [versions, total, published, drafts, superseded, archived, activeClasses, classes, subjects, teachers, rooms] = await Promise.all([
    prisma.timetableVersion.findMany({ where, include: { class: { select: { id: true, name: true, grade: true } }, _count: { select: { lessons: true } } }, orderBy: { updatedAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.timetableVersion.count({ where }),
    prisma.timetableVersion.count({ where: { status: "published" } }),
    prisma.timetableVersion.count({ where: { status: "draft" } }),
    prisma.timetableVersion.count({ where: { status: "superseded" } }),
    prisma.timetableVersion.count({ where: { status: "archived" } }),
    prisma.class.count({ where: { status: "active" } }),
    prisma.class.findMany({ where: { status: "active" }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 500 }),
    prisma.subject.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" }, take: 500 }),
    prisma.teacher.findMany({ select: { id: true, fullName: true }, orderBy: { fullName: "asc" }, take: 500 }),
    prisma.room.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" }, take: 500 }),
  ]);
  res.json({ success: true, data: { versions, total, summary: { published, drafts, superseded, archived, activeClasses }, options: { classes, subjects, teachers, rooms } } });
}));

router.get("/versions", asyncHandler(async (req, res) => {
  requireAdmin(req);
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const where: any = {};
  for (const key of ["classId", "status", "academicYear", "term"]) if (req.query[key]) where[key] = String(req.query[key]);
  if (req.query.search) where.class = { is: { name: { contains: String(req.query.search).slice(0, 80), mode: "insensitive" } } };
  if (where.classId && !isObjectId(where.classId)) throw badRequest("Invalid class id");
  const lessonWhere: any = {};
  for (const key of ["teacherId", "subjectId"]) if (req.query[key]) {
    if (!isObjectId(String(req.query[key]))) throw badRequest(`Invalid ${key}`);
    lessonWhere[key] = String(req.query[key]);
  }
  if (req.query.day) {
    const day = String(req.query.day).toUpperCase(); if (!DAYS.includes(day)) throw badRequest("Invalid weekday"); lessonWhere.day = day;
  }
  if (Object.keys(lessonWhere).length) where.lessons = { some: lessonWhere };
  applyEffectiveRange(where, req.query as any);
  const [rows, total] = await Promise.all([prisma.timetableVersion.findMany({ where, include: { class: { select: { id: true, name: true, grade: true } }, _count: { select: { lessons: true } } }, orderBy: { updatedAt: "desc" }, skip: (page - 1) * limit, take: limit }), prisma.timetableVersion.count({ where })]);
  res.json({ success: true, data: rows, meta: { page, limit, total } });
}));

router.get("/versions/:id", asyncHandler(async (req, res) => {
  requireAdmin(req); if (!isObjectId(req.params.id)) throw notFound("Timetable not found");
  const version = await prisma.timetableVersion.findUnique({
    where: { id: req.params.id },
    include: {
      class: true,
      lessons: {
        include: { subject: true, teacher: { select: { id: true, fullName: true } }, room: true },
        orderBy: [{ day: "asc" }, { periodNumber: "asc" }, { startTime: "asc" }],
      },
      audits: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!version) throw notFound("Timetable not found"); res.json({ success: true, data: version });
}));

router.post("/preview", upload.single("file"), asyncHandler(async (req, res) => {
  requireAdmin(req);
  const file = (req as any).file as Express.Multer.File | undefined;
  if (!file) throw badRequest("Choose an .xlsx file first.");
  if (!/\.xlsx$/i.test(file.originalname) || file.mimetype.includes("macroEnabled")) throw badRequest("Only .xlsx workbooks without macros are supported.");
  const parsed = await parseTimetableWorkbook(file.buffer); const rows = await mapRows(parsed);
  const year = String(req.body.academicYear ?? "").trim(); const term = String(req.body.term ?? "").trim();
  rows.forEach(row => { row.academicYear ||= year; row.term ||= term; if (!row.academicYear) row.errors.push("Academic year is required; select it in the import form."); });
  res.json({ success: true, data: { fileName: file.originalname, rows, errors: rows.reduce((n, row) => n + row.errors.length, 0), timezone: "Asia/Yangon" } });
}));

router.post("/drafts", upload.single("file"), asyncHandler(async (req, res) => {
  requireAdmin(req);
  const sourceFile = (req as any).file as Express.Multer.File | undefined;
  let body = req.body ?? {};
  if (sourceFile) {
    if (!/\.xlsx$/i.test(sourceFile.originalname) || sourceFile.mimetype.includes("macroEnabled")) throw badRequest("Only .xlsx workbooks without macros are supported.");
    await parseTimetableWorkbook(sourceFile.buffer);
  }
  if (typeof body.rows === "string") { try { body = { ...body, rows: JSON.parse(body.rows) }; } catch { throw badRequest("The timetable rows could not be read."); } }
  const { rows, sourceFileName } = body;
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw badRequest("A draft must contain between 1 and 500 lesson rows.");
  const normalized = rows.map((row: any, i: number) => {
    const isBreak = row.isBreak === true;
    if (!isObjectId(row.classId) || (!isBreak && !isObjectId(row.subjectId)) || (row.teacherId && !isObjectId(row.teacherId)) || (row.roomId && !isObjectId(row.roomId))) throw badRequest(`Row ${i + 1} has an invalid entity selection.`);
    if (!DAYS.includes(String(row.day).toUpperCase())) throw badRequest(`Row ${i + 1} has an invalid weekday.`);
    const startTime = schoolTime(String(row.start)); const endTime = schoolTime(String(row.end));
    if (!startTime || !endTime || minutes(startTime) >= minutes(endTime)) throw badRequest(`Row ${i + 1} has an invalid time range.`);
    const periodNumber = row.periodNumber === null || row.periodNumber === undefined || row.periodNumber === "" ? null : Number(row.periodNumber);
    if (periodNumber !== null && (!Number.isSafeInteger(periodNumber) || periodNumber < 1)) throw badRequest(`Row ${i + 1} has an invalid period number.`);
    const academicYear = String(row.academicYear ?? "").trim(); if (!academicYear || academicYear.length > 32) throw badRequest(`Row ${i + 1} needs a valid academic year.`);
    return { ...row, isBreak, day: String(row.day).toUpperCase(), startTime, endTime, academicYear, term: String(row.term ?? "").trim().slice(0, 32), periodNumber };
  });
  // Verify all mapped IDs before writing anything.
  const [classRows, subjectRows, teacherRows, roomRows] = await Promise.all([
    prisma.class.findMany({ where: { id: { in: [...new Set(normalized.map((r: any) => r.classId))] } }, select: { id: true } }),
    prisma.subject.findMany({ where: { id: { in: [...new Set(normalized.map((r: any) => r.subjectId).filter(Boolean))] } }, select: { id: true, name: true } }),
    prisma.teacher.findMany({ where: { id: { in: [...new Set(normalized.map((r: any) => r.teacherId).filter(Boolean))] } }, select: { id: true } }),
    prisma.room.findMany({ where: { id: { in: [...new Set(normalized.map((r: any) => r.roomId).filter(Boolean))] } }, select: { id: true } }),
  ]);
  const inIds = (values: any[], source: any[]) => values.filter(Boolean).every(id => source.some(x => x.id === id));
  if (!inIds(normalized.map((r: any) => r.classId), classRows) || !inIds(normalized.map((r: any) => r.subjectId), subjectRows) || !inIds(normalized.map((r: any) => r.teacherId), teacherRows) || !inIds(normalized.map((r: any) => r.roomId), roomRows)) throw badRequest("A selected class, subject, teacher, or room no longer exists.");
  for (const row of normalized) { row.isBreak = row.isBreak === true; if (!row.isBreak && !isObjectId(row.subjectId)) throw badRequest("Every lesson needs a valid subject."); if (row.isBreak && (row.teacherId || row.roomId)) throw badRequest("Break periods cannot be assigned a teacher or room."); row.name = String(row.name ?? row.subjectName ?? subjectRows.find(subject => subject.id === row.subjectId)?.name ?? "").trim().slice(0, 120); if (!row.name) throw badRequest("Every timetable row needs a lesson or break name."); }
  // Auto-ensure active TeachingAssignment records for matched teachers so Excel imports work seamlessly
  const teacherPairs = normalized.filter((r: any) => !r.isBreak && r.teacherId && r.classId && r.subjectId);
  if (teacherPairs.length) {
    const existingPairs = await prisma.teachingAssignment.findMany({
      where: {
        status: "active",
        OR: teacherPairs.map((r: any) => ({ teacherId: r.teacherId, classId: r.classId, subjectId: r.subjectId })),
      },
      select: { teacherId: true, classId: true, subjectId: true },
    });
    const seen = new Set(existingPairs.map(a => `${a.teacherId}|${a.classId}|${a.subjectId}`));
    for (const r of teacherPairs) {
      const key = `${r.teacherId}|${r.classId}|${r.subjectId}`;
      if (!seen.has(key)) {
        seen.add(key);
        await prisma.teachingAssignment.create({
          data: { teacherId: r.teacherId, classId: r.classId, subjectId: r.subjectId, status: "active" },
        });
      }
    }
  }
  for (let i = 0; i < normalized.length; i++) for (let j = i + 1; j < normalized.length; j++) {
    const a = normalized[i], b = normalized[j]; if (a.day !== b.day || !overlaps(minutes(a.startTime), minutes(a.endTime), minutes(b.startTime), minutes(b.endTime))) continue;
    const conflict = a.classId === b.classId || (a.teacherId && a.teacherId === b.teacherId) || (a.roomId && a.roomId === b.roomId);
    if (conflict) throw badRequest(`Rows ${i + 1} and ${j + 1} overlap for the same class, teacher, or room.`);
  }
  const groups = new Map<string, any[]>();
  for (const row of normalized) { const key = [row.classId, row.academicYear, row.term].join("|"); groups.set(key, [...(groups.get(key) ?? []), row]); }
  const sourceHash = sourceFile ? createHash("sha256").update(sourceFile.buffer).digest("hex") : null;
  if (sourceHash) for (const group of groups.values()) {
    const first = group[0];
    const duplicate = await prisma.timetableVersion.findFirst({ where: { classId: first.classId, academicYear: first.academicYear, term: first.term, sourceHash }, select: { revision: true, status: true } });
    if (duplicate) throw badRequest(`This workbook was already imported for this class and term as revision ${duplicate.revision} (${duplicate.status}).`);
  }
  const stagingFile = sourceFile ? path.join(privateTimetableDir, `.staging-${randomUUID()}.xlsx`) : null;
  if (sourceFile && stagingFile) { await mkdir(privateTimetableDir, { recursive: true, mode: 0o700 }); await writeFile(stagingFile, sourceFile.buffer, { flag: "wx", mode: 0o600 }); }
  let created: any[];
  try { created = await prisma.$transaction(async tx => {
    const output: any[] = [];
    for (const group of groups.values()) {
      const first = group[0];
      const latest = await tx.timetableVersion.findFirst({ where: { classId: first.classId, academicYear: first.academicYear, term: first.term }, orderBy: { revision: "desc" }, select: { revision: true } });
      const version = await tx.timetableVersion.create({ data: { classId: first.classId, academicYear: first.academicYear, term: first.term, revision: (latest?.revision ?? 0) + 1, status: "draft", sourceFileName: (sourceFile?.originalname ?? String(sourceFileName ?? "")).slice(0, 255) || null, sourceFileKey: sourceFile ? "pending" : null, sourceHash, createdById: req.user!.id, createdByRole: req.user!.role } });
      for (const row of group) await tx.lesson.create({ data: { name: row.name, day: row.day, startTime: row.startTime, endTime: row.endTime, periodNumber: row.periodNumber, status: row.isBreak ? "break" : "scheduled", classId: row.classId, subjectId: row.isBreak ? null : row.subjectId, teacherId: row.teacherId || null, teacherLabel: row.teacherName || null, roomId: row.roomId || null, roomLabel: row.roomName || null, timetableVersionId: version.id } });
      await tx.timetableAudit.create({ data: { versionId: version.id, actorId: req.user!.id, actorRole: req.user!.role, action: "draft_created", details: { lessonCount: group.length, sourceFileName: version.sourceFileName } } });
      output.push(version);
    }
    return output;
  }); } catch (error) { if (stagingFile) await unlink(stagingFile).catch(() => undefined); throw error; }
  let sourceStored = !sourceFile;
  if (sourceFile && stagingFile) {
    try {
      for (const version of created) { const destination = path.join(privateTimetableDir, `${version.id}.xlsx`); await copyFile(stagingFile, destination); await prisma.timetableVersion.update({ where: { id: version.id }, data: { sourceFileKey: version.id } }); }
      sourceStored = true;
    } catch { sourceStored = false; }
    await unlink(stagingFile).catch(() => undefined);
  }
  res.status(201).json({ success: true, data: created, sourceStored });
}));

router.get("/versions/:id/original", asyncHandler(async (req, res) => {
  requireAdmin(req); if (!isObjectId(req.params.id)) throw notFound("Timetable source file not found");
  const version = await prisma.timetableVersion.findUnique({ where: { id: req.params.id }, select: { id: true, sourceFileName: true, sourceFileKey: true } });
  if (!version?.sourceFileKey) throw notFound("The original workbook is unavailable for this timetable.");
  const file = await readFile(path.join(privateTimetableDir, `${version.id}.xlsx`)).catch(() => null);
  if (!file) throw notFound("The original workbook is unavailable from this server.");
  res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment(version.sourceFileName ?? "timetable.xlsx").send(file);
}));

router.patch("/versions/:id/metadata", asyncHandler(async (req, res) => {
  requireAdmin(req);
  if (!isObjectId(req.params.id)) throw notFound("Timetable not found");
  const academicYear = String(req.body?.academicYear ?? "").trim();
  const term = String(req.body?.term ?? "").trim();
  if (!academicYear || academicYear.length > 32 || term.length > 32) throw badRequest("Enter a valid academic year and a term shorter than 33 characters.");
  const updated = await prisma.$transaction(async tx => {
    const version = await tx.timetableVersion.findUnique({ where: { id: req.params.id } });
    if (!version) throw notFound("Timetable not found");
    if (version.status !== "draft") throw badRequest("Only an unpublished draft can be renamed.");
    const duplicate = await tx.timetableVersion.findFirst({ where: { id: { not: version.id }, classId: version.classId, academicYear, term, revision: version.revision }, select: { id: true } });
    if (duplicate) throw badRequest("A timetable with this class, academic year, term, and revision already exists.");
    const result = await tx.timetableVersion.update({ where: { id: version.id }, data: { academicYear, term } });
    await tx.timetableAudit.create({ data: { versionId: version.id, actorId: req.user!.id, actorRole: req.user!.role, action: "metadata_updated", details: { previousAcademicYear: version.academicYear, previousTerm: version.term, academicYear, term } } });
    return result;
  });
  res.json({ success: true, data: updated });
}));

router.post("/versions/:id/revise", asyncHandler(async (req, res) => {
  requireAdmin(req);
  if (!isObjectId(req.params.id)) throw notFound("Timetable not found");
  const revision = await prisma.$transaction(async tx => {
    const source = await tx.timetableVersion.findUnique({ where: { id: req.params.id }, include: { lessons: true } });
    if (!source) throw notFound("Timetable not found");
    if (!["published", "superseded"].includes(source.status)) throw badRequest("Only a published timetable can be revised. Open its draft instead.");
    const latest = await tx.timetableVersion.findFirst({ where: { classId: source.classId, academicYear: source.academicYear, term: source.term }, orderBy: { revision: "desc" }, select: { revision: true } });
    const draft = await tx.timetableVersion.create({ data: { classId: source.classId, academicYear: source.academicYear, term: source.term, revision: (latest?.revision ?? source.revision) + 1, status: "draft", sourceFileName: source.sourceFileName, createdById: req.user!.id, createdByRole: req.user!.role } });
    for (const lesson of source.lessons) await tx.lesson.create({ data: { name: lesson.name, day: lesson.day, startTime: lesson.startTime, endTime: lesson.endTime, periodNumber: lesson.periodNumber, status: lesson.status, classId: lesson.classId, subjectId: lesson.subjectId, teacherId: lesson.teacherId, teacherLabel: lesson.teacherLabel, roomId: lesson.roomId, roomLabel: lesson.roomLabel, timetableVersionId: draft.id } });
    await tx.timetableAudit.create({ data: { versionId: draft.id, actorId: req.user!.id, actorRole: req.user!.role, action: "revision_created", details: { sourceVersionId: source.id, copiedLessonCount: source.lessons.length } } });
    return draft;
  });
  res.status(201).json({ success: true, data: revision });
}));

router.patch("/versions/:id/lessons/:lessonId", asyncHandler(async (req, res) => {
  requireAdmin(req);
  if (!isObjectId(req.params.id) || !isObjectId(req.params.lessonId)) throw notFound("Timetable lesson not found");
  const updated = await prisma.$transaction(async tx => {
    const version = await tx.timetableVersion.findUnique({ where: { id: req.params.id } });
    const lesson = await tx.lesson.findUnique({ where: { id: req.params.lessonId } });
    if (!version || !lesson || lesson.timetableVersionId !== version.id) throw notFound("Timetable lesson not found");
    if (version.status !== "draft") throw badRequest("Published schedules are immutable. Create a revision draft to edit this lesson.");
    const isBreak = String(req.body?.status ?? lesson.status).toLowerCase() === "break";
    const day = String(req.body?.day ?? lesson.day).toUpperCase();
    if (!DAYS.includes(day)) throw badRequest("Choose a valid weekday.");
    const startText = String(req.body?.start ?? `${String(minutes(lesson.startTime) / 60 | 0).padStart(2, "0")}:${String(minutes(lesson.startTime) % 60).padStart(2, "0")}`);
    const endText = String(req.body?.end ?? `${String(minutes(lesson.endTime) / 60 | 0).padStart(2, "0")}:${String(minutes(lesson.endTime) % 60).padStart(2, "0")}`);
    const startTime = schoolTime(startText); const endTime = schoolTime(endText);
    if (!startTime || !endTime || minutes(startTime) >= minutes(endTime)) throw badRequest("Enter a valid time range; the end must be later than the start.");
    const subjectId = isBreak ? null : String(req.body?.subjectId ?? lesson.subjectId ?? "");
    const teacherId = isBreak ? null : String(req.body?.teacherId ?? lesson.teacherId ?? "") || null;
    const roomId = isBreak ? null : String(req.body?.roomId ?? lesson.roomId ?? "") || null;
    if (!isBreak && (!subjectId || !isObjectId(subjectId))) throw badRequest("Choose a valid subject.");
    if (subjectId && !(await tx.subject.findUnique({ where: { id: subjectId }, select: { id: true } }))) throw badRequest("Subject no longer exists.");
    if (teacherId && !(await tx.teacher.findUnique({ where: { id: teacherId }, select: { id: true } }))) throw badRequest("Teacher no longer exists.");
    if (roomId && !(await tx.room.findUnique({ where: { id: roomId }, select: { id: true } }))) throw badRequest("Room no longer exists.");
    if (teacherId) {
      const assignments = await tx.teachingAssignment.findMany({ where: { teacherId, classId: version.classId, subjectId: subjectId!, status: "active" }, select: { startDate: true, endDate: true } });
      const assigned = assignments.some((row) => isWithinWindow(row.startDate, row.endDate));
      if (!assigned) throw badRequest("The selected teacher does not have an active assignment for this class and subject.");
    }
    const periodNumber = req.body?.periodNumber === null || req.body?.periodNumber === "" ? null : Number(req.body?.periodNumber ?? lesson.periodNumber);
    if (periodNumber !== null && (!Number.isSafeInteger(periodNumber) || periodNumber < 1)) throw badRequest("Period must be a positive whole number.");
    const name = String(req.body?.name ?? (isBreak ? lesson.name : lesson.name)).trim().slice(0, 120);
    if (!name) throw badRequest("Enter a lesson name.");
    const collision = (await tx.lesson.findMany({ where: { id: { not: lesson.id }, day }, select: { id: true, classId: true, teacherId: true, roomId: true, startTime: true, endTime: true, status: true, timetableVersionId: true, timetableVersion: { select: { status: true } } } })).find(other => {
      const sameDraftClass = other.classId === version.classId && other.timetableVersionId === version.id;
      const publishedElsewhere = other.classId !== version.classId && (other.timetableVersion?.status === "published" || (!other.timetableVersionId && !["superseded", "draft", "needs_review", "cancelled", "CANCELLED", "canceled", "CANCELED"].includes(other.status ?? "")));
      const actorConflict = Boolean((teacherId && other.teacherId === teacherId) || (roomId && other.roomId === roomId));
      return (sameDraftClass || (publishedElsewhere && actorConflict)) && overlaps(minutes(other.startTime), minutes(other.endTime), minutes(startTime), minutes(endTime));
    });
    if (collision) throw badRequest("This lesson overlaps another lesson for its class, teacher, or room.");
    const saved = await tx.lesson.update({ where: { id: lesson.id }, data: { name, day, startTime, endTime, periodNumber, status: isBreak ? "break" : "scheduled", subjectId, teacherId, teacherLabel: String(req.body?.teacherLabel ?? lesson.teacherLabel ?? "").trim() || null, roomId, roomLabel: String(req.body?.roomLabel ?? lesson.roomLabel ?? "").trim() || null } });
    await tx.timetableAudit.create({ data: { versionId: version.id, actorId: req.user!.id, actorRole: req.user!.role, action: "lesson_updated", details: { lessonId: lesson.id, previousName: lesson.name, previousDay: lesson.day, previousPeriod: lesson.periodNumber, name, day, periodNumber } } });
    return saved;
  });
  res.json({ success: true, data: updated });
}));

router.delete("/versions/:id/lessons/:lessonId", asyncHandler(async (req, res) => {
  requireAdmin(req);
  if (!isObjectId(req.params.id) || !isObjectId(req.params.lessonId)) throw notFound("Timetable lesson not found");
  await prisma.$transaction(async tx => {
    const [version, lesson] = await Promise.all([tx.timetableVersion.findUnique({ where: { id: req.params.id } }), tx.lesson.findUnique({ where: { id: req.params.lessonId } })]);
    if (!version || !lesson || lesson.timetableVersionId !== version.id) throw notFound("Timetable lesson not found");
    if (version.status !== "draft") throw badRequest("Published schedules are immutable. Create a revision draft before removing lessons.");
    await tx.lesson.delete({ where: { id: lesson.id } });
    await tx.timetableAudit.create({ data: { versionId: version.id, actorId: req.user!.id, actorRole: req.user!.role, action: "lesson_removed", details: { lessonId: lesson.id, previousName: lesson.name, day: lesson.day, periodNumber: lesson.periodNumber } } });
  });
  res.json({ success: true });
}));

router.post("/versions/:id/publish", asyncHandler(async (req, res) => {
  requireAdmin(req); if (!isObjectId(req.params.id)) throw notFound("Timetable not found");
  let result: any;
  try { result = await retryTransaction(() => prisma.$transaction(async tx => {
    const version = await tx.timetableVersion.findUnique({ where: { id: req.params.id }, include: { lessons: true, class: true } });
    if (!version) throw notFound("Timetable not found");
    if (version.status === "published") return { version, alreadyPublished: true };
    if (version.status !== "draft" && version.status !== "ready_to_publish") throw badRequest("Only a reviewed draft can be published.");
    if (!version.lessons.length) throw badRequest("An empty timetable cannot be published.");
    const classTeacherIds = [...new Set(version.lessons.map(x => x.teacherId).filter((x): x is string => Boolean(x)))];
    const classRoomIds = [...new Set(version.lessons.map(x => x.roomId).filter((x): x is string => Boolean(x)))];
    const actorFilters: any[] = [];
    if (classTeacherIds.length) actorFilters.push({ teacherId: { in: classTeacherIds } });
    if (classRoomIds.length) actorFilters.push({ roomId: { in: classRoomIds } });
    const others = actorFilters.length ? await tx.lesson.findMany({ where: { classId: { not: version.classId }, day: { in: [...new Set(version.lessons.map(x => x.day))] }, status: { notIn: ["superseded", "draft", "needs_review", "cancelled", "CANCELLED", "canceled", "CANCELED"] }, AND: [{ OR: actorFilters }, { timetableVersionId: { not: version.id } }, { timetableVersion: { is: { status: "published" } } }] }, select: { id: true, name: true, day: true, startTime: true, endTime: true, teacherId: true, roomId: true } }) : [];
    const conflict = version.lessons.find(a => others.some(b => a.day === b.day && overlaps(minutes(a.startTime), minutes(a.endTime), minutes(b.startTime), minutes(b.endTime)) && ((a.teacherId && a.teacherId === b.teacherId) || (a.roomId && a.roomId === b.roomId))));
    if (conflict) throw badRequest(`A published timetable already occupies a class, teacher, or room during ${conflict.day} ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", hour: "2-digit", minute: "2-digit" }).format(conflict.startTime)}.`);
    const previouslyPublished = await tx.timetableVersion.findMany({ where: { classId: version.classId, status: "published" }, include: { lessons: { select: { teacherId: true } } } });
    await tx.timetableVersion.updateMany({ where: { classId: version.classId, status: "published" }, data: { status: "superseded", effectiveTo: new Date() } });
    await tx.lesson.updateMany({ where: { classId: version.classId, timetableVersionId: null, status: { not: "superseded" } }, data: { status: "superseded" } });
    const publishedAt = new Date();
    const publishClaim = await tx.timetableVersion.updateMany({ where: { id: version.id, status: version.status }, data: { status: "published", publishedById: req.user!.id, publishedAt, effectiveFrom: version.effectiveFrom ?? publishedAt } });
    if (publishClaim.count !== 1) throw badRequest("This timetable changed while you were publishing it. Reload and review the latest version.");
    const published = await tx.timetableVersion.findUniqueOrThrow({ where: { id: version.id } });
    await tx.timetableAudit.create({ data: { versionId: version.id, actorId: req.user!.id, actorRole: req.user!.role, action: "published", details: { lessonCount: version.lessons.length } } });
    const students = await tx.student.findMany({ where: { classId: version.classId }, select: { id: true, parentId: true } });
    const assignedTeachers = (await tx.teachingAssignment.findMany({ where: { classId: version.classId, status: "active", subjectId: { in: [...new Set(version.lessons.map(lesson => lesson.subjectId).filter((id): id is string => Boolean(id)))] } }, select: { teacherId: true, startDate: true, endDate: true } })).filter((row) => isWithinWindow(row.startDate, row.endDate, publishedAt));
    const classLinkedTeachers = await tx.teacher.findMany({ where: { OR: [{ primaryClassId: version.classId }, { assignedClassIds: { has: version.classId } }] }, select: { id: true } });
    const recipients = new Map<string, string>();
    for (const student of students) { recipients.set(`student:${student.id}`, "student"); if (student.parentId) recipients.set(`parent:${student.parentId}`, "parent"); }
    for (const teacherId of new Set(version.lessons.map(x => x.teacherId).filter((x): x is string => Boolean(x)))) recipients.set(`teacher:${teacherId}`, "teacher");
    for (const { teacherId } of assignedTeachers) recipients.set(`teacher:${teacherId}`, "teacher");
    if (version.class.teacherId) recipients.set(`teacher:${version.class.teacherId}`, "teacher");
    for (const teacher of classLinkedTeachers) recipients.set(`teacher:${teacher.id}`, "teacher");
    for (const teacherId of previouslyPublished.flatMap(x => x.lessons.map(lesson => lesson.teacherId).filter((id): id is string => Boolean(id)))) recipients.set(`teacher:${teacherId}`, "teacher");
    for (const [key, recipientModel] of recipients) {
      const recipientId = key.slice(key.indexOf(":") + 1);
      await tx.timetableNotification.upsert({ where: { dedupeKey: `${version.id}:${key}` }, create: { dedupeKey: `${version.id}:${key}`, recipientId, recipientModel, title: "Timetable updated", message: `${version.class.name} timetable was published.`, href: "/my-timetable", versionId: version.id }, update: {} });
    }
    return { version: published, alreadyPublished: false };
  })); } catch (error) {
    // A competing publish may commit while this transaction receives a Mongo
    // write conflict. Re-read the authoritative state so the retry is still
    // an idempotent success after its notices have committed atomically.
    const latest = await prisma.timetableVersion.findUnique({ where: { id: req.params.id } });
    if (!latest || latest.status !== "published") throw error;
    result = { version: latest, alreadyPublished: true };
  }
  res.json({ success: true, data: result });
}));

router.post("/versions/:id/archive", asyncHandler(async (req, res) => {
  requireAdmin(req); if (!isObjectId(req.params.id)) throw notFound("Timetable not found");
  const version = await prisma.timetableVersion.findUnique({ where: { id: req.params.id } });
  if (!version) throw notFound("Timetable not found");
  if (!["draft", "superseded"].includes(version.status)) throw badRequest("Only drafts or superseded versions can be archived.");
  const updated = await prisma.$transaction(async tx => {
    const claimed = await tx.timetableVersion.updateMany({ where: { id: version.id, status: version.status }, data: { status: "archived" } });
    if (claimed.count !== 1) throw badRequest("The timetable changed; reload and retry.");
    await tx.timetableAudit.create({ data: { versionId: version.id, actorId: req.user!.id, actorRole: req.user!.role, action: "archived" } });
    return tx.timetableVersion.findUniqueOrThrow({ where: { id: version.id } });
  });
  res.json({ success: true, data: updated });
}));

/** A teacher may view their own assigned lessons and the timetable of classes
 * explicitly linked to their teacher profile/homeroom. This endpoint exposes
 * timetable data only; it does not widen lesson edit or academic-record access.
 */
router.get("/my-lessons", asyncHandler(async (req, res) => {
  if (req.user?.role !== "teacher") throw forbidden("This timetable view is for teachers.");
  const teacher = await prisma.teacher.findUnique({ where: { id: req.user.id }, select: { id: true, primaryClassId: true, assignedClassIds: true } });
  if (!teacher) throw forbidden("Teacher profile not found.");
  const now = new Date();
  const [assignmentRows, homerooms, publishedVersionRows] = await Promise.all([
    prisma.teachingAssignment.findMany({ where: { teacherId: teacher.id, status: "active" }, select: { classId: true, subjectId: true, startDate: true, endDate: true } }),
    prisma.class.findMany({ where: { teacherId: teacher.id }, select: { id: true } }),
    prisma.timetableVersion.findMany({ where: { status: "published" }, select: { id: true, classId: true, effectiveFrom: true, effectiveTo: true } }),
  ]);
  // Optional date windows are checked in JS — Prisma's MongoDB `$expr` cannot
  // match records that omit those fields (see `isWithinWindow`).
  const assignments = assignmentRows.filter((row) => isWithinWindow(row.startDate, row.endDate, now));
  const publishedVersions = publishedVersionRows.filter((row) => isWithinWindow(row.effectiveFrom, row.effectiveTo, now));
  // Scope lessons to what the teacher actually teaches: lessons they personally
  // teach, plus lessons matching their active (class, subject) assignments.
  // Do NOT widen by `classId` alone — that leaks lessons other teachers teach
  // in the same class (e.g. a homeroom teacher seeing every subject's lessons).
  const scope: any[] = [{ teacherId: teacher.id }];
  for (const assignment of assignments) scope.push({ classId: assignment.classId, subjectId: assignment.subjectId });
  const versionedClassIds = [...new Set(publishedVersions.map(version => version.classId))];
  const effectiveVersionIds = publishedVersions.map((version) => version.id);
  const lessons = await prisma.lesson.findMany({ where: { AND: [
    { OR: scope },
    { OR: [
      { timetableVersionId: null, status: { notIn: ["superseded", "draft", "needs_review", "cancelled", "CANCELLED", "canceled", "CANCELED"] }, ...(versionedClassIds.length ? { classId: { notIn: versionedClassIds } } : {}) },
      ...(effectiveVersionIds.length ? [{ timetableVersionId: { in: effectiveVersionIds } }] : []),
    ] },
  ] }, include: { class: { select: { id: true, name: true, grade: true } }, subject: { select: { id: true, name: true } }, teacher: { select: { id: true, fullName: true } }, room: { select: { id: true, name: true } } }, orderBy: [{ day: "asc" }, { periodNumber: "asc" }, { startTime: "asc" }], take: 500 });
  res.json({ success: true, data: lessons });
}));

router.get("/my-notifications", asyncHandler(async (req, res) => {
  const role = req.user?.role;
  if (!role || !["teacher", "student", "parent"].includes(role)) throw forbidden();
  const notices = await prisma.timetableNotification.findMany({ where: { recipientId: req.user!.id, recipientModel: role }, orderBy: { createdAt: "desc" }, take: 50 });
  res.json({ success: true, data: notices });
}));

router.get("/export.csv", asyncHandler(async (req, res) => {
  requireAdmin(req);
  const where: any = { ...(req.query.classId ? { classId: String(req.query.classId) } : {}), ...(req.query.status ? { status: String(req.query.status) } : {}), ...(req.query.academicYear ? { academicYear: String(req.query.academicYear) } : {}), ...(req.query.term ? { term: String(req.query.term) } : {}) };
  if (req.query.search) where.class = { is: { name: { contains: String(req.query.search).slice(0, 80), mode: "insensitive" } } };
  if (where.classId && !isObjectId(where.classId)) throw badRequest("Invalid class id");
  applyEffectiveRange(where, req.query as any);
  const lessonFilter: any = {};
  for (const key of ["teacherId", "subjectId"]) if (req.query[key]) { if (!isObjectId(String(req.query[key]))) throw badRequest(`Invalid ${key}`); lessonFilter[key] = String(req.query[key]); }
  if (req.query.day) { const day = String(req.query.day).toUpperCase(); if (!DAYS.includes(day)) throw badRequest("Invalid weekday"); lessonFilter.day = day; }
  if (Object.keys(lessonFilter).length) where.lessons = { some: lessonFilter };
  const versions = await prisma.timetableVersion.findMany({ where, include: { class: true, lessons: { where: lessonFilter, include: { subject: true, teacher: true, room: true }, take: 200 } }, orderBy: [{ academicYear: "asc" }, { term: "asc" }, { revision: "asc" }], take: 100 });
  const q = (value: unknown) => {
    const safe = String(value ?? "").replace(/^([\t\r\n ]*)([=+\-@])/, "$1'$2").replace(/"/g, '""');
    return `"${safe}"`;
  };
  const lines = ["Academic Year,Term,Class,Status,Revision,Day,Period,Start,End,Subject,Teacher,Room"];
  for (const version of versions) for (const lesson of version.lessons) lines.push([version.academicYear, version.term, version.class.name, version.status, version.revision, lesson.day, lesson.periodNumber, new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(lesson.startTime), new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(lesson.endTime), lesson.subject?.name ?? lesson.name, lesson.teacher?.fullName ?? lesson.teacherLabel, lesson.room?.name ?? lesson.roomLabel].map(q).join(","));
  res.type("text/csv; charset=utf-8").attachment("connected-timetables.csv").send(`\uFEFF${lines.join("\r\n")}`);
}));

router.get("/export.xlsx", asyncHandler(async (req, res) => {
  requireAdmin(req);
  const where: any = { ...(req.query.classId ? { classId: String(req.query.classId) } : {}), ...(req.query.status ? { status: String(req.query.status) } : {}), ...(req.query.academicYear ? { academicYear: String(req.query.academicYear) } : {}), ...(req.query.term ? { term: String(req.query.term) } : {}) };
  if (req.query.search) where.class = { is: { name: { contains: String(req.query.search).slice(0, 80), mode: "insensitive" } } };
  if (where.classId && !isObjectId(where.classId)) throw badRequest("Invalid class id");
  applyEffectiveRange(where, req.query as any);
  const lessonFilter: any = {};
  for (const key of ["teacherId", "subjectId"]) if (req.query[key]) { if (!isObjectId(String(req.query[key]))) throw badRequest(`Invalid ${key}`); lessonFilter[key] = String(req.query[key]); }
  if (req.query.day) { const day = String(req.query.day).toUpperCase(); if (!DAYS.includes(day)) throw badRequest("Invalid weekday"); lessonFilter.day = day; }
  if (Object.keys(lessonFilter).length) where.lessons = { some: lessonFilter };
  const versions = await prisma.timetableVersion.findMany({ where, include: { class: true, lessons: { where: lessonFilter, include: { subject: true, teacher: true, room: true }, orderBy: [{ day: "asc" }, { periodNumber: "asc" }, { startTime: "asc" }], take: 200 } }, orderBy: [{ academicYear: "asc" }, { term: "asc" }, { revision: "asc" }], take: 100 });
  const workbook = new ExcelJS.Workbook(); workbook.creator = "ConnectED"; workbook.subject = "Published and draft timetable data";
  const sheet = workbook.addWorksheet("Timetables", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "Academic year", key: "year", width: 18 }, { header: "Term", key: "term", width: 16 }, { header: "Class", key: "class", width: 22 }, { header: "Status", key: "status", width: 18 }, { header: "Revision", key: "revision", width: 12 }, { header: "Day", key: "day", width: 16 }, { header: "Period", key: "period", width: 12 }, { header: "Start time", key: "start", width: 14 }, { header: "End time", key: "end", width: 14 }, { header: "Subject", key: "subject", width: 22 }, { header: "Teacher", key: "teacher", width: 24 }, { header: "Room", key: "room", width: 18 },
  ];
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
  const label = (date: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  for (const version of versions) for (const lesson of version.lessons) sheet.addRow({ year: version.academicYear, term: version.term, class: version.class.name, status: version.status, revision: version.revision, day: lesson.day, period: lesson.periodNumber ?? "", start: label(lesson.startTime), end: label(lesson.endTime), subject: lesson.subject?.name ?? lesson.name, teacher: lesson.teacher?.fullName ?? lesson.teacherLabel ?? "", room: lesson.room?.name ?? lesson.roomLabel ?? "" });
  const buffer = await workbook.xlsx.writeBuffer();
  res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment("connected-timetables.xlsx").send(Buffer.from(buffer));
}));

export const timetablesRouter = router;
