/**
 * Client mirror of `server/src/lib/grading.ts`. The API is always the source
 * of truth (it stores the derived percentage/grade), but the form shows a
 * live preview as the teacher types, and lists render grade colours — so the
 * same banding lives here too. Keep the two in sync.
 */

export interface GradeBand {
  grade: string;
  min: number;
  max: number;
  point: number;
  pass: boolean;
}

export const GRADE_BANDS: readonly GradeBand[] = [
  { grade: "A*", min: 90, max: 100, point: 4.0, pass: true },
  { grade: "A", min: 80, max: 89.999, point: 3.7, pass: true },
  { grade: "B", min: 70, max: 79.999, point: 3.0, pass: true },
  { grade: "C", min: 60, max: 69.999, point: 2.3, pass: true },
  { grade: "D", min: 50, max: 59.999, point: 1.7, pass: true },
  { grade: "E", min: 40, max: 49.999, point: 1.0, pass: true },
  { grade: "F", min: 0, max: 39.999, point: 0.0, pass: false },
];

export const PASS_MARK = 40;

export const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const toFinite = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const percentageFor = (score: number, totalMarks: number): number => {
  if (!totalMarks || totalMarks <= 0) return 0;
  return round2((toFinite(score) / toFinite(totalMarks)) * 100);
};

export const bandFor = (percentage: number): GradeBand => {
  const clamped = Math.min(Math.max(percentage, 0), 100);
  return (
    GRADE_BANDS.find((band) => clamped >= band.min && clamped <= band.max) ??
    GRADE_BANDS[GRADE_BANDS.length - 1]
  );
};

export interface Grade {
  percentage: number;
  grade: string;
  gradePoint: number;
  passed: boolean;
}

export const gradeFor = (score: number, totalMarks: number): Grade => {
  const percentage = percentageFor(score, totalMarks);
  const band = bandFor(percentage);
  return {
    percentage,
    grade: band.grade,
    gradePoint: band.point,
    passed: band.pass,
  };
};

/** A tailwind palette for a grade badge. */
export const gradeBadgeClass = (grade?: string): string => {
  switch (grade) {
    case "A*":
    case "A":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    case "B":
      return "bg-sky-500/15 text-sky-700 dark:text-sky-400";
    case "C":
      return "bg-indigo-500/15 text-indigo-700 dark:text-indigo-400";
    case "D":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
    case "E":
      return "bg-orange-500/15 text-orange-700 dark:text-orange-400";
    case "F":
      return "bg-rose-500/15 text-rose-700 dark:text-rose-400";
    default:
      return "bg-muted text-muted-foreground";
  }
};

export const resultStatusBadgeClass = (status?: string): string =>
  status === "published"
    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
    : "bg-amber-500/15 text-amber-700 dark:text-amber-400";
