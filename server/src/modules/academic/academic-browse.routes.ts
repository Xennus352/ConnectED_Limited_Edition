import { Request, Router } from "express";

import { prisma } from "../../config/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { badRequest, forbidden } from "../../lib/errors";
import { isObjectId, readFilter } from "../../lib/query";
import { mapDoc } from "../../lib/serialize";
import { ADMIN_ROLES } from "../../lib/authz";
import { teacherScope } from "../../lib/teaching";

/**
 * The class-first academic workspace.
 *
 * Six modules (`subjects`, `lessons`, `exams`, `assignments`, `results`,
 * `attendance`) share one browsing experience: the client first shows the
 * classes and subjects the signed-in user may see, and only then the records
 * for the selected class/subject. This router answers "what may I browse, and
 * how many records are there?" with a single role-scoped call, so the counts
 * and the cards themselves can never leak a class or subject the user is not
 * authorized for — the list endpoints enforce the same scopes independently.
 */
export const ACADEMIC_MODULES = [
  "subjects",
  "lessons",
  "exams",
  "assignments",
  "results",
  "attendance",
] as const;

export type AcademicModule = (typeof ACADEMIC_MODULES)[number];

const READ_ROLES = [...ADMIN_ROLES, "teacher", "student", "parent"] as const;

/** Roles allowed to create/edit the records of each module's workspace. */
const MANAGE_ROLES: Record<AcademicModule, readonly string[]> = {
  subjects: ADMIN_ROLES,
  lessons: [...ADMIN_ROLES, "teacher"],
  exams: [...ADMIN_ROLES, "teacher"],
  assignments: [...ADMIN_ROLES, "teacher"],
  results: [...ADMIN_ROLES, "teacher"],
  attendance: [...ADMIN_ROLES, "teacher"],
};

/**
 * `null` means "every class" (admins). Otherwise the class ids the signed-in
 * user may browse. Teachers use their exact teaching assignments (plus the
 * classes they are the homeroom teacher of); students their own class; parents
 * the classes of their linked children.
 */
const scopedClassIds = async (req: Request): Promise<string[] | null> => {
  const role = req.user?.role;
  const uid = req.user?.id;
  if (!uid || !role) throw forbidden("Authentication required");

  if (role === "admin" || role === "super-admin") return null;
  if (role === "teacher") {
    const scope = await teacherScope(uid);
    return scope.classIds;
  }

  if (role === "student") {
    const student = await prisma.student.findUnique({
      where: { id: uid },
      select: { classId: true },
    });
    return student?.classId ? [student.classId] : [];
  }

  if (role === "parent") {
    const children = await prisma.student.findMany({
      where: { parentId: uid },
      select: { classId: true },
    });
    return [
      ...new Set(
        children
          .map((child) => child.classId)
          .filter((id): id is string => Boolean(id))
      ),
    ];
  }

  return [];
};

export const academicBrowseRouter = Router();

academicBrowseRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const role = user.role?.toLowerCase?.() ?? "";
    if (!(READ_ROLES as readonly string[]).includes(role)) {
      throw forbidden("You do not have access to the academic workspace");
    }

    const module = String(req.query.module ?? "").toLowerCase() as AcademicModule;
    if (!(ACADEMIC_MODULES as readonly string[]).includes(module)) {
      throw badRequest("Unknown academic module");
    }

    const search = (readFilter(req.query, "search") ?? "").trim().toLowerCase();
    const requestedClass = readFilter(req.query, "class");
    const requestedSubject = readFilter(req.query, "subject");

    // ---- class scope -----------------------------------------------------
    let classFilterIds: string[] | null = await scopedClassIds(req);
    // The class attendance workspace edits daily attendance without a lesson
    // context, which is limited to a teacher's homeroom classes. Keep their
    // assigned lessons available for subject attendance cards, but only offer
    // class cards that the workspace can actually open.
    let lessonClassFilterIds = classFilterIds;
    if (role === "teacher" && module === "attendance") {
      const scope = await teacherScope(user.id);
      classFilterIds = scope.homeroomClassIds;
    }
    if (requestedClass) {
      if (!isObjectId(requestedClass)) {
        classFilterIds = [];
        lessonClassFilterIds = [];
      } else {
        if (classFilterIds === null) classFilterIds = [requestedClass];
        else classFilterIds = classFilterIds.filter((id) => id === requestedClass);
        if (lessonClassFilterIds === null) lessonClassFilterIds = [requestedClass];
        else lessonClassFilterIds = lessonClassFilterIds.filter((id) => id === requestedClass);
      }
    }
    const classWhere =
      classFilterIds === null ? {} : { id: { in: classFilterIds } };

    const [classes, lessons, authors] = await Promise.all([
      prisma.class.findMany({
        where: classWhere,
        select: {
          id: true,
          name: true,
          grade: true,
          capacity: true,
          teacher: { select: { id: true, fullName: true, profilePhoto: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.lesson.findMany({
        where: lessonClassFilterIds === null ? {} : { classId: { in: lessonClassFilterIds } },
        select: { id: true, classId: true, subjectId: true },
      }),
      prisma.teacher.findMany({
        select: { id: true, fullName: true, profilePhoto: true, subjectIds: true },
      }),
    ]);

    const klassById = new Map(classes.map((klass) => [klass.id, klass]));

    const lessonIdsByClass = new Map<string, string[]>();
    const lessonIdsBySubject = new Map<string, string[]>();
    const subjectIdsByClass = new Map<string, Set<string>>();
    const classIdsBySubject = new Map<string, Set<string>>();

    const addToIndex = (index: Map<string, string[]>, key: string, value: string) => {
      const list = index.get(key) ?? [];
      list.push(value);
      index.set(key, list);
    };
    const addToSetIndex = (index: Map<string, Set<string>>, key: string, value: string) => {
      const set = index.get(key) ?? new Set<string>();
      set.add(value);
      index.set(key, set);
    };

    for (const lesson of lessons) {
      if (lesson.classId) {
        addToIndex(lessonIdsByClass, lesson.classId, lesson.id);
        if (lesson.subjectId) addToSetIndex(subjectIdsByClass, lesson.classId, lesson.subjectId);
      }
      if (lesson.subjectId) {
        addToIndex(lessonIdsBySubject, lesson.subjectId, lesson.id);
        if (lesson.classId) addToSetIndex(classIdsBySubject, lesson.subjectId, lesson.classId);
      }
    }

    // ---- subject scope ---------------------------------------------------
    const lessonSubjectIds = [...lessonIdsBySubject.keys()];

    let subjectFilterIds: string[] | null;
    if (role === "admin" || role === "super-admin") {
      subjectFilterIds = null;
    } else if (role === "teacher") {
      const scope = await teacherScope(user.id);
      subjectFilterIds = scope.subjectIds;
    } else {
      subjectFilterIds = lessonSubjectIds;
    }

    // Inside a class workspace the subject cards must be the subjects that
    // class actually teaches, even for an admin.
    if (requestedClass && subjectFilterIds === null) {
      subjectFilterIds = lessonSubjectIds;
    }
    if (requestedSubject) {
      if (!isObjectId(requestedSubject)) subjectFilterIds = [];
      else if (subjectFilterIds === null) subjectFilterIds = [requestedSubject];
      else subjectFilterIds = subjectFilterIds.filter((id) => id === requestedSubject);
    }

    const subjectWhere =
      subjectFilterIds === null ? {} : { id: { in: subjectFilterIds } };

    const subjects = await prisma.subject.findMany({
      where: subjectWhere,
      select: { id: true, name: true, imgUrl: true, description: true },
      orderBy: { name: "asc" },
    });

    // ---- counts ----------------------------------------------------------
    const publishedOnly =
      module === "results" && (role === "student" || role === "parent");

    const countForClass = (classId: string): number | Promise<number> => {
      const scopedLessonIds = lessonIdsByClass.get(classId) ?? [];
      switch (module) {
        case "subjects":
          return subjectIdsByClass.get(classId)?.size ?? 0;
        case "lessons":
          return scopedLessonIds.length;
        case "exams":
          return scopedLessonIds.length
            ? prisma.exam.count({ where: { lessonId: { in: scopedLessonIds } } })
            : 0;
        case "assignments":
          return scopedLessonIds.length
            ? prisma.assignment.count({ where: { lessonId: { in: scopedLessonIds } } })
            : 0;
        case "results":
          return prisma.result.count({
            where: { classId, ...(publishedOnly ? { status: "published" } : {}) },
          });
        case "attendance":
          return prisma.attendance.count({ where: { classId } });
      }
    };

    const countForSubject = (subjectId: string): number | Promise<number> => {
      const scopedLessonIds = lessonIdsBySubject.get(subjectId) ?? [];
      switch (module) {
        case "subjects":
          return 0;
        case "lessons":
          return scopedLessonIds.length;
        case "exams":
          return scopedLessonIds.length
            ? prisma.exam.count({ where: { lessonId: { in: scopedLessonIds } } })
            : 0;
        case "assignments":
          return scopedLessonIds.length
            ? prisma.assignment.count({ where: { lessonId: { in: scopedLessonIds } } })
            : 0;
        case "results":
          return prisma.result.count({
            where: { subjectId, ...(publishedOnly ? { status: "published" } : {}) },
          });
        case "attendance":
          return scopedLessonIds.length
            ? prisma.attendance.count({ where: { lessonId: { in: scopedLessonIds } } })
            : 0;
      }
    };

    const teachersBySubject = new Map<
      string,
      Array<{ id: string; fullName: string; profilePhoto: string }>
    >();
    for (const author of authors) {
      for (const subjectId of author.subjectIds) {
        const list = teachersBySubject.get(subjectId) ?? [];
        list.push({
          id: author.id,
          fullName: author.fullName,
          profilePhoto: author.profilePhoto,
        });
        teachersBySubject.set(subjectId, list);
      }
    }

    const matchingClasses = search
      ? classes.filter(
          (klass) =>
            klass.name.toLowerCase().includes(search) ||
            (klass.grade ?? "").toLowerCase().includes(search)
        )
      : classes;

    const matchingSubjects = search
      ? subjects.filter((subject) => subject.name.toLowerCase().includes(search))
      : subjects;

    const classCards = await Promise.all(
      matchingClasses.map(async (klass) => ({
        id: klass.id,
        name: klass.name,
        grade: klass.grade,
        capacity: klass.capacity,
        teacher: klass.teacher,
        subjectCount: subjectIdsByClass.get(klass.id)?.size ?? 0,
        studentCount: await prisma.student.count({ where: { classId: klass.id } }),
        recordCount: await countForClass(klass.id),
      }))
    );

    const subjectCards = await Promise.all(
      matchingSubjects.map(async (subject) => ({
        id: subject.id,
        name: subject.name,
        imgUrl: subject.imgUrl,
        description: subject.description,
        teachers: teachersBySubject.get(subject.id) ?? [],
        classes: [...(classIdsBySubject.get(subject.id) ?? new Set<string>())]
          .map((id) => klassById.get(id))
          .filter((klass): klass is NonNullable<typeof klass> => Boolean(klass))
          .map((klass) => ({ id: klass.id, name: klass.name })),
        recordCount: await countForSubject(subject.id),
      }))
    );

    res.json({
      success: true,
      data: mapDoc({
        module,
        role,
        canManage: MANAGE_ROLES[module].includes(role),
        classes: classCards,
        subjects: subjectCards,
      }),
    });
  })
);

export default academicBrowseRouter;
