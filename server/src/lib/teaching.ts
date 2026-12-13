import { Request } from "express";

import { prisma } from "../config/prisma";
import { badRequest, forbidden } from "./errors";
import { isObjectId } from "./query";
import {
  AssignmentPair,
  TeacherScope,
  buildTeacherScope,
  isWithinWindow,
  matchesNothing,
  scopeHasHomeroom,
  scopeHasPair,
  teacherAttendanceOr,
  teacherLessonOr,
  teacherPersonalLessonOr,
} from "./teaching-scope";

export * from "./teaching-scope";

const isTeacher = (req: Request): boolean => req.user?.role === "teacher";

/**
 * Resolves the signed-in teacher's academic scope from the database.
 *
 * Only assignments that are `active` *and* inside their validity window count,
 * so deactivating or expiring an assignment immediately stops granting new
 * access. The homeroom link (`Class.teacherId`) is read separately and only
 * ever adds class-wide attendance / roster access — never subject access.
 */
export const teacherScope = async (
  teacherId: string
): Promise<TeacherScope> => {
  const now = new Date();
  const [assignments, homerooms] = await Promise.all([
    prisma.teachingAssignment.findMany({
      where: { teacherId, status: "active" },
      select: { classId: true, subjectId: true, startDate: true, endDate: true },
    }),
    prisma.class.findMany({
      where: { teacherId },
      select: { id: true },
    }),
  ]);

  // The validity window is applied in JS: Prisma's MongoDB `$expr` filters
  // cannot match the absent dates most assignments have (see `isWithinWindow`).
  const active = assignments.filter((assignment) =>
    isWithinWindow(assignment.startDate, assignment.endDate, now)
  );

  return buildTeacherScope(
    teacherId,
    active as AssignmentPair[],
    homerooms.map((klass) => klass.id)
  );
};

/** Every lesson id a teacher may touch, resolved from their scope. */
export const teacherLessonIds = async (
  scope: TeacherScope
): Promise<string[]> => {
  const or = teacherLessonOr(scope);
  if (!or.length) return [];
  const lessons = await prisma.lesson.findMany({
    where: { OR: or },
    select: { id: true },
  });
  return lessons.map((lesson) => lesson.id);
};

/** A Prisma `where` selecting exactly the lessons in scope (or nothing). */
export const teacherLessonWhere = async (
  scope: TeacherScope
): Promise<Record<string, any>> => {
  const or = teacherLessonOr(scope);
  return or.length ? { OR: or } : matchesNothing();
};

/** A Prisma `where` selecting ONLY lessons the teacher personally teaches. */
export const teacherPersonalLessonWhere = async (
  scope: TeacherScope
): Promise<Record<string, any>> => {
  const or = teacherPersonalLessonOr(scope);
  return or.length ? { OR: or } : matchesNothing();
};

/** Lesson ids for lessons the teacher personally teaches. */
export const teacherPersonalLessonIds = async (
  scope: TeacherScope
): Promise<string[]> => {
  const or = teacherPersonalLessonOr(scope);
  if (!or.length) return [];
  const lessons = await prisma.lesson.findMany({
    where: { OR: or },
    select: { id: true },
  });
  return lessons.map((lesson) => lesson.id);
};

/** A Prisma `where` for attendance in scope (or nothing). */
export const teacherAttendanceWhere = async (
  scope: TeacherScope
): Promise<Record<string, any>> => {
  const lessonIds = await teacherLessonIds(scope);
  const or = teacherAttendanceOr(scope, lessonIds);
  return or.length ? { OR: or } : matchesNothing();
};

/**
 * Throws unless the teacher is assigned to this exact class *and* subject.
 * The subject must be the lesson/assessment's real subject — callers resolve
 * it from the record rather than trusting a client-supplied value.
 */
export const assertTeacherPair = async (
  req: Request,
  classId: string | null | undefined,
  subjectId: string | null | undefined,
  message = "You do not have access to this class and subject"
): Promise<void> => {
  if (!isTeacher(req)) return;
  if (!classId || !subjectId) {
    throw forbidden("This record is not linked to a class and subject you teach");
  }
  const scope = await teacherScope(req.user!.id);
  if (!scopeHasPair(scope, classId, subjectId)) throw forbidden(message);
};

/**
 * Throws unless the lesson exists and is inside the teacher's scope. A lesson
 * the teacher personally teaches is always allowed (their historical work),
 * otherwise the lesson's real (class, subject) pair must be assigned.
 */
export const assertTeacherLesson = async (
  req: Request,
  lessonId: string | null | undefined
): Promise<void> => {
  if (!isTeacher(req)) return;
  if (!isObjectId(lessonId)) {
    throw badRequest("A valid lesson is required for this operation");
  }
  const lesson = await prisma.lesson.findUnique({
    where: { id: String(lessonId) },
    select: { id: true, teacherId: true, classId: true, subjectId: true },
  });
  if (!lesson) throw badRequest("The referenced lesson does not exist");

  if (lesson.teacherId === req.user!.id) return;
  await assertTeacherPair(
    req,
    lesson.classId,
    lesson.subjectId,
    "You do not have access to this lesson"
  );
};

/**
 * Attendance write/read guard. When the record names a lesson, that lesson
 * must be in scope. A class-wide (lesson-less) record is only reachable by the
 * class's homeroom teacher — a subject assignment alone never unlocks it.
 */
export const assertTeacherAttendanceAccess = async (
  req: Request,
  classId: string | null | undefined,
  lessonId: string | null | undefined
): Promise<void> => {
  if (!isTeacher(req)) return;

  if (lessonId) {
    await assertTeacherLesson(req, lessonId);
    return;
  }

  if (!classId) {
    throw forbidden("You do not have access to this attendance record");
  }
  const scope = await teacherScope(req.user!.id);
  if (!scopeHasHomeroom(scope, classId)) {
    throw forbidden("You do not have access to this class attendance");
  }
};
