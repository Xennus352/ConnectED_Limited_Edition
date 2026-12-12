/**
 * The single source of truth for how a raw mark becomes a percentage, a
 * letter grade and a GPA point. Keeping it in one place means the results
 * API, the class report sheet and (via a mirrored client copy) the UI all
 * agree, and it is easy to audit or replace the scale later.
 *
 * The default scale is the international A*–F banding used by many private
 * schools, mapped onto a 4.0 GPA. A mark of 40 (an E) is the pass mark.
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

/** Rounds to two decimals without float dust (e.g. 1.005 → 1.01). */
export const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

/** Guards a value into a finite number, falling back to `fallback`. */
export const toFinite = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** score / totalMarks as a 0–100 percentage, rounded to two decimals. */
export const percentageFor = (score: number, totalMarks: number): number => {
  if (!totalMarks || totalMarks <= 0) return 0;
  return round2((score / totalMarks) * 100);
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

/** Turns a raw mark into the full derived grade set. */
export const gradeFor = (score: number, totalMarks: number): Grade => {
  const percentage = percentageFor(toFinite(score), toFinite(totalMarks, 100));
  const band = bandFor(percentage);
  return {
    percentage,
    grade: band.grade,
    gradePoint: band.point,
    passed: band.pass,
  };
};

/** Grade/point for an already-computed percentage (aggregates, averages). */
export const gradeForPercentage = (percentage: number): Grade => {
  const rounded = round2(toFinite(percentage));
  const band = bandFor(rounded);
  return {
    percentage: rounded,
    grade: band.grade,
    gradePoint: band.point,
    passed: band.pass,
  };
};
