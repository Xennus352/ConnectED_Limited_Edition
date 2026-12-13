/**
 * Pure teaching-assignment scope logic.
 *
 * A teacher's academic authority is the set of exact (class, subject) pairs
 * they are assigned to teach. Being a teacher — or being linked to a class or
 * a subject on its own — must never widen that set. Everything in this module
 * is intentionally free of Prisma/database access so the authorization rules
 * can be unit-tested directly; the DB-backed resolvers live in `./teaching`.
 */

export interface AssignmentPair {
  classId: string;
  subjectId: string;
}

export interface TeacherScope {
  teacherId: string;
  /** The distinct (class, subject) combinations the teacher may work in. */
  assignments: AssignmentPair[];
  /** Every class the teacher may browse (assigned classes + homeroom classes). */
  classIds: string[];
  /** Every subject the teacher may see (derived only from assignments). */
  subjectIds: string[];
  /**
   * Classes the teacher is the homeroom/form teacher of (`Class.teacherId`).
   * Homeroom grants the class-wide responsibilities the school already models
   * (daily attendance, the student roster) but never the lessons, exams,
   * assignments or results of subjects the teacher does not teach.
   */
  homeroomClassIds: string[];
}

/** Stable key for a class-subject pair. */
export const pairKey = (classId: string, subjectId: string): string =>
  `${classId}:${subjectId}`;

/**
 * True when a validity window is open at `at`. A missing or null bound means
 * "unbounded", so an assignment/version with no dates is always in effect.
 *
 * The window is applied here, in application code, rather than as a Prisma
 * filter: Prisma's MongoDB connector evaluates comparisons inside an
 * aggregation `$expr`, and in `$expr` a *missing* optional date is never equal
 * to `null`. A database-level null check therefore silently drops every record
 * that simply omits its optional dates.
 */
export const isWithinWindow = (
  start: Date | string | null | undefined,
  end: Date | string | null | undefined,
  at: Date = new Date()
): boolean => {
  const from = start ? new Date(start) : null;
  const until = end ? new Date(end) : null;
  if (from && from.getTime() > at.getTime()) return false;
  if (until && until.getTime() < at.getTime()) return false;
  return true;
};

/**
 * Normalises raw assignment rows into a de-duplicated scope. Invalid or
 * half-populated rows are dropped rather than treated as a wildcard — a
 * missing class or subject must never grant broad access.
 */
export const buildTeacherScope = (
  teacherId: string,
  assignments: AssignmentPair[],
  homeroomClassIds: string[] = []
): TeacherScope => {
  const seen = new Set<string>();
  const pairs: AssignmentPair[] = [];
  const classIds = new Set<string>();
  const subjectIds = new Set<string>();

  for (const assignment of assignments) {
    const classId = assignment?.classId ? String(assignment.classId) : "";
    const subjectId = assignment?.subjectId ? String(assignment.subjectId) : "";
    if (!classId || !subjectId) continue;

    const key = pairKey(classId, subjectId);
    if (seen.has(key)) continue;
    seen.add(key);

    pairs.push({ classId, subjectId });
    classIds.add(classId);
    subjectIds.add(subjectId);
  }

  const homerooms = [
    ...new Set(homeroomClassIds.filter((id): id is string => Boolean(id))),
  ];
  homerooms.forEach((id) => classIds.add(id));

  return {
    teacherId,
    assignments: pairs,
    classIds: [...classIds],
    subjectIds: [...subjectIds],
    homeroomClassIds: homerooms,
  };
};

/** True when the teacher is assigned to this exact class *and* subject. */
export const scopeHasPair = (
  scope: TeacherScope,
  classId?: string | null,
  subjectId?: string | null
): boolean => {
  if (!classId || !subjectId) return false;
  const wanted = pairKey(String(classId), String(subjectId));
  return scope.assignments.some(
    (assignment) => pairKey(assignment.classId, assignment.subjectId) === wanted
  );
};

/** True when the teacher may browse this class at all (assigned or homeroom). */
export const scopeHasClass = (
  scope: TeacherScope,
  classId?: string | null
): boolean => Boolean(classId && scope.classIds.includes(String(classId)));

/** True when the teacher is the homeroom teacher of this class. */
export const scopeHasHomeroom = (
  scope: TeacherScope,
  classId?: string | null
): boolean =>
  Boolean(classId && scope.homeroomClassIds.includes(String(classId)));

/**
 * Prisma `OR` clauses selecting ONLY the lessons a teacher personally teaches
 * (teacherId match). Does NOT include lessons by other teachers in the same
 * class-subject pair — use this when you want strict personal ownership.
 */
export const teacherPersonalLessonOr = (
  scope: TeacherScope
): Record<string, any>[] => {
  const or: Record<string, any>[] = [];
  if (scope.teacherId) or.push({ teacherId: scope.teacherId });
  return or;
};

/**
 * Prisma `OR` clauses selecting the lessons a teacher may touch: the lessons
 * they personally teach, plus any lesson whose (class, subject) pair they are
 * assigned. Subjects the teacher does not teach in a class are excluded even
 * when the teacher teaches another subject in the same class.
 */
export const teacherLessonOr = (
  scope: TeacherScope
): Record<string, any>[] => {
  const or: Record<string, any>[] = [];
  if (scope.teacherId) or.push({ teacherId: scope.teacherId });
  for (const assignment of scope.assignments) {
    or.push({ classId: assignment.classId, subjectId: assignment.subjectId });
  }
  return or;
};

/**
 * Prisma `OR` clauses selecting the results a teacher may read/manage. A result
 * carries its own (classId, subjectId), so the assignment pairs map straight
 * onto it.
 */
export const teacherResultOr = (
  scope: TeacherScope
): Record<string, any>[] =>
  scope.assignments.map((assignment) => ({
    classId: assignment.classId,
    subjectId: assignment.subjectId,
  }));

/**
 * Prisma `OR` clauses selecting the attendance a teacher may read. Lesson
 * attendance follows the authorized lessons; a class-wide (lesson-less) record
 * is only reachable by the class's homeroom teacher — a subject assignment
 * alone never unlocks unrelated class-wide attendance.
 */
export const teacherAttendanceOr = (
  scope: TeacherScope,
  authorizedLessonIds: string[]
): Record<string, any>[] => {
  const or: Record<string, any>[] = [];
  if (authorizedLessonIds.length) {
    or.push({ lessonId: { in: authorizedLessonIds } });
  }
  if (scope.homeroomClassIds.length) {
    or.push({ lessonId: null, classId: { in: scope.homeroomClassIds } });
  }
  return or;
};

/** A `where` fragment that matches nothing (safer than an empty `OR`). */
export const matchesNothing = (): Record<string, any> => ({ id: { in: [] } });
