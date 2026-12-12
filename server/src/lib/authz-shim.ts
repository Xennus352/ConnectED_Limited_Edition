import { Request } from "express";
import { prisma } from "../config/prisma";
import { forbidden } from "./errors";

export const pushScope = (
  where: Record<string, any>,
  guard: Record<string, any>
): void => {
  where.AND = [...(where.AND ?? []), guard];
};

export const STAFF_ROLES = ["admin", "super-admin", "teacher", "driver"] as const;
export const ADMIN_ROLES = ["admin", "super-admin"] as const;

export const isStaff = (req: Request): boolean =>
  Boolean(req.user && STAFF_ROLES.includes(req.user.role as any));
export const isAdmin = (req: Request): boolean =>
  Boolean(req.user && ADMIN_ROLES.includes(req.user.role as any));

export const assertRole = (
  req: Request,
  roles: readonly string[]
): void => {
  const role = req.user?.role?.toLowerCase?.();
  if (!role || !roles.includes(role)) {
    throw forbidden("You do not have permission to perform this action");
  }
};
export const assertStaff = (req: Request): void => assertRole(req, STAFF_ROLES);
export const assertAdmin = (req: Request): void => assertRole(req, ADMIN_ROLES);

/**
 * Backwards-compatible shim: the class-wide teacher scope.
 */
export const teacherClassIds = async (
  teacherId: string
): Promise<Set<string>> => {
  const teacher = await prisma.teacher.findUnique({
    where: { id: teacherId },
    select: { id: true, primaryClassId: true, assignedClassIds: true },
  });
  if (!teacher) return new Set<string>();

  const [classTeachers, taughtLessons, homerooms, assignments] = await Promise.all([
    prisma.class.findMany({
      where: { OR: [{ teacherId }, { id: { in: teacher.assignedClassIds } }] },
      select: { id: true },
    }),
    prisma.lesson.findMany({
      where: { teacherId },
      distinct: ["classId"],
      select: { classId: true },
    }),
    prisma.class.findMany({ where: { teacherId }, select: { id: true } }),
    prisma.teachingAssignment.findMany({
      where: { teacherId, status: "active" },
      select: { classId: true },
    }),
  ]);

  const ids: string[] = classTeachers.map((c) => c.id);
  taughtLessons.forEach((l) => l.classId && ids.push(l.classId));
  if (teacher.primaryClassId) ids.push(teacher.primaryClassId);
  homerooms.forEach((h) => ids.push(h.id));
  assignments.forEach((a) => a.classId && ids.push(a.classId));

  return new Set([...new Set(ids)]);
};

export const scopeClassesForTeacher = async (
  req: Request,
  where: Record<string, any>
): Promise<void> => {
  if (req.user?.role !== "teacher") return;
  const scope = await teacherClassIds(req.user.id);
  pushScope(where, { id: { in: [...scope] } });
};

export const assertTeacherClass = async (
  req: Request,
  classId: string | null | undefined
): Promise<void> => {
  if (req.user?.role !== "teacher") return;
  if (!classId) throw forbidden("A class is required for this operation");
  const scope = await teacherClassIds(req.user.id);
  if (!scope.has(String(classId))) {
    throw forbidden("You do not have access to this class");
  }
};
