export const TIMETABLE_TIME_ZONE = "Asia/Yangon";

export const parseClockMinutes = (raw: string): number | null => {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || hour > 23) return null;
  if (match[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (/pm/i.test(match[3]) ? 12 : 0);
  }
  return hour * 60 + minute;
};

/** Stores a wall-clock lesson time as a date anchored in the school's timezone. */
export const schoolTime = (raw: string): Date | null => {
  const value = parseClockMinutes(raw);
  if (value === null) return null;
  return new Date(Date.UTC(2000, 0, 1, Math.floor(value / 60), value % 60) - 390 * 60_000);
};

export const schoolMinutes = (value: Date): number => {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TIMETABLE_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(value);
  return Number(parts.find(part => part.type === "hour")?.value) * 60 + Number(parts.find(part => part.type === "minute")?.value);
};

export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number): boolean =>
  aStart < bEnd && bStart < aEnd;

export type LessonPhase = "current" | "upcoming" | "completed" | "later" | "other_day";

/** Weekly lesson interval semantics are start-inclusive and end-exclusive. */
export const lessonPhase = (args: { lessonDay: string; selectedDay: string; currentDay: string; start: number; end: number; now: number }): LessonPhase => {
  if (args.lessonDay.toUpperCase() !== args.selectedDay.toUpperCase() || args.lessonDay.toUpperCase() !== args.currentDay.toUpperCase()) return "other_day";
  if (args.start <= args.now && args.now < args.end) return "current";
  if (args.start > args.now) return "upcoming";
  if (args.end <= args.now) return "completed";
  return "later";
};
