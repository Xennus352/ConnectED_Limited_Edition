import { Router } from "express";
import ExcelJS from "exceljs";
import { attendanceRate, attendanceSessionKey, attendanceStatus } from "./attendance-domain";

import { prisma } from "../../config/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors";
import { isObjectId, readFilter, toDate } from "../../lib/query";
import { mapDoc } from "../../lib/serialize";
import {
  gradeFor,
  gradeForPercentage,
  round2,
  toFinite,
} from "../../lib/grading";
import {
  ADMIN_ROLES,
  STAFF_ROLES,
  assertRole,
  assertStaff,
  assertTeacherClass,
  pushScope,
  teacherClassIds,
} from "../../lib/authz";
import {
  assertTeacherAttendanceAccess,
  assertTeacherLesson,
  assertTeacherPair,
  scopeHasClass,
  teacherAttendanceWhere,
  teacherLessonIds,
  teacherResultOr,
  teacherScope,
} from "../../lib/teaching";
import { crudRouter } from "../shared/crud";

/**
 * Announcements and events are authored by either an admin or a teacher, which
 * a document database cannot express as a relation. The author is therefore
 * stored as `createdById` + `createdByModel` and resolved here on read.
 */
const withAuthor = async (doc: any) => {
  if (!doc) return doc;

  const model = doc.createdByModel;
  const id = doc.createdById;

  if (!id) {
    doc.createdBy = null;
    delete doc.createdById;
    return doc;
  }

  const delegate: any = model === "teacher" ? prisma.teacher : prisma.admin;

  const author = await delegate.findUnique({
    where: { id },
    select: { id: true, fullName: true, profilePhoto: true, role: true },
  });

  doc.createdBy = author ? mapDoc(author) : null;
  delete doc.createdById;

  return doc;
};

const stampAuthor = (req: any) => (data: Record<string, any>) => {
  if (!data.createdByModel) {
    data.createdByModel = req?.user?.role ?? "admin";
  }
  if (!data.createdById && req?.user?.id) {
    data.createdById = req.user.id;
  }
  return data;
};

/**
 * Resolves the polymorphic `recordedById`/`recordedByModel` pair on a result
 * into a `recordedBy` person object, mirroring how announcements resolve their
 * author.
 */
const withRecorder = async (doc: any) => {
  if (!doc) return doc;

  const model = doc.recordedByModel;
  const id = doc.recordedById;

  if (!id || (model !== "admin" && model !== "super-admin" && model !== "teacher")) {
    doc.recordedBy = null;
    delete doc.recordedById;
    delete doc.recordedByModel;
    return doc;
  }

  const delegate: any = model === "teacher" ? prisma.teacher : prisma.admin;
  const recorder = await delegate.findUnique({
    where: { id },
    select: { id: true, fullName: true, profilePhoto: true, role: true },
  });

  doc.recordedBy = recorder ? mapDoc(recorder) : null;
  delete doc.recordedById;
  delete doc.recordedByModel;

  return doc;
};

/** Teachers write their own records; everyone else may only read theirs. */
const approvedStatuses = ["approved", "finished"];

const parentChildren = async (parentId: string, childId?: string) => {
  if (childId && !isObjectId(childId)) return [];
  return prisma.student.findMany({
    where: { parentId, ...(childId ? { id: childId } : {}) },
    select: { id: true, classId: true },
  });
};

const parentClassIds = async (parentId: string, childId?: string): Promise<string[]> => {
  const children = await parentChildren(parentId, childId);
  return [...new Set(children.map((child) => child.classId).filter((id): id is string => Boolean(id)))];
};

/** Scopes published-record reads by audience (students/parents → approved). */
const broadcastReadScope = async (req: any, where: Record<string, any>) => {
  const role = req.user?.role;
  if (role === "teacher") {
    const scope = await teacherClassIds(req.user.id);
    where.AND = [
      {
        OR: [
          { createdById: req.user.id },
          ...(scope.size ? [{ classId: { in: [...scope] } }] : []),
        ],
      },
    ];
  } else if (role === "student" || role === "parent") {
    where.status = { in: approvedStatuses };
    if (role === "student") {
      const student = await prisma.student.findUnique({ where: { id: req.user.id }, select: { classId: true } });
      pushScope(where, { OR: [{ classId: null }, ...(student?.classId ? [{ classId: student.classId }] : [])] });
    } else {
      const classIds = await parentClassIds(req.user.id, String(req.query?.childId ?? "") || undefined);
      pushScope(where, { OR: [{ classId: null }, { classId: { in: classIds } }] });
    }
  }
};

const broadcastReadOneScope = async (req: any, doc: Record<string, any>) => {
  if (req.user?.role !== "parent" && req.user?.role !== "student") return;
  if (!approvedStatuses.includes(String(doc.status))) {
    throw forbidden("You do not have access to this event");
  }
  if (!doc.classId) return;
  if (req.user?.role === "student") {
    const student = await prisma.student.findUnique({ where: { id: req.user.id }, select: { classId: true } });
    if (student?.classId !== String(doc.classId)) throw forbidden("You do not have access to this event");
    return;
  }
  const classIds = await parentClassIds(req.user.id);
  if (!classIds.includes(String(doc.classId))) {
    throw forbidden("You do not have access to this event");
  }
};

/**
 * Announcements/events ownership + approval guard. Teachers and drivers may
 * manage only records they authored, and can never flip a record to
 * `approved`/`rejected` — that authority stays with admins, preserving the
 * existing workflow.
 */
const broadcastWriteScope = async (
  req: any,
  mode: "create" | "update" | "delete",
  target: Record<string, any>,
  payload?: Record<string, any>
) => {
  const role = req.user?.role;
  if (role !== "teacher" && role !== "driver") return;

  if (mode === "delete") {
    if (target.createdById !== req.user.id || target.createdByModel !== "teacher") {
      throw forbidden("You can only delete records you wrote");
    }
    return;
  }

  if (mode === "create") {
    // The author identity always comes from the session, never the body.
    target.createdById = req.user.id;
    target.createdByModel = "teacher";
    if (target.classId) await assertTeacherClass(req, target.classId);
    if (payload?.status && ["approved", "rejected"].includes(payload.status)) {
      payload.status = "pending";
    }
    return;
  }

  // update
  if (target.createdById !== req.user.id || target.createdByModel !== "teacher") {
    throw forbidden("You can only edit records you wrote");
  }
  const nextClass = payload?.classId ?? target.classId ?? null;
  if (nextClass) await assertTeacherClass(req, nextClass);
  if (payload?.status && ["approved", "rejected"].includes(payload.status)) {
    payload.status = "pending";
  }
};

const broadcastAuthz = {
  writeRoles: STAFF_ROLES,
  readScope: broadcastReadScope,
  readOneScope: broadcastReadOneScope,
  writeScope: broadcastWriteScope,
};

// ---------------------------------------------------------------------------
// GET /results
// ---------------------------------------------------------------------------
const RESULT_STATUSES = ["draft", "published"] as const;

/**
 * Resolves an assessment (exam xor assignment) and asserts it belongs to the
 * given class. Returns the assessment's grading defaults and subject so the
 * result can inherit them.
 */
const loadAssessment = async (
  kind: "exam" | "assignment",
  id: string
): Promise<{
  name: string;
  totalMarks: number;
  weight: number;
  classId: string | null;
  subjectId: string | null;
} | null> => {
  if (kind === "exam") {
    const exam = await prisma.exam.findUnique({
      where: { id },
      select: {
        name: true,
        totalMarks: true,
        weight: true,
        lesson: { select: { classId: true, subjectId: true } },
      },
    });
    if (!exam) return null;
    return {
      name: exam.name,
      totalMarks: toFinite(exam.totalMarks, 100),
      weight: toFinite(exam.weight, 100),
      classId: exam.lesson?.classId ?? null,
      subjectId: exam.lesson?.subjectId ?? null,
    };
  }

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: {
      name: true,
      totalMarks: true,
      weight: true,
      lesson: { select: { classId: true, subjectId: true } },
    },
  });
  if (!assignment) return null;
  return {
    name: assignment.name,
    totalMarks: toFinite(assignment.totalMarks, 100),
    weight: toFinite(assignment.weight, 100),
    classId: assignment.lesson?.classId ?? null,
    subjectId: assignment.lesson?.subjectId ?? null,
  };
};

/** A parent or student may only read results that have been published. */
const assertPublished = (doc: Record<string, any>) => {
  if (!RESULT_STATUSES.includes(doc.status as any) || doc.status !== "published") {
    throw forbidden("This result has not been published yet");
  }
};

const resultReadOneScope = async (req: any, doc: Record<string, any>) => {
  const role = req.user?.role;
  if (role === "teacher") {
    await assertTeacherPair(
      req,
      doc.classId,
      doc.subjectId,
      "You do not have access to this result"
    );
    if (doc.studentId && doc.classId) {
      const student = await prisma.student.findFirst({
        where: { id: String(doc.studentId), classId: String(doc.classId) },
        select: { id: true },
      });
      if (!student) throw forbidden("You do not have access to this result");
    }
  } else if (role === "student") {
    if (String(doc.studentId ?? "") !== String(req.user.id)) {
      throw forbidden("You can only view your own results");
    }
    assertPublished(doc);
  } else if (role === "parent") {
    const root = await prisma.student.findUnique({
      where: { id: doc.studentId },
      select: { parentId: true },
    });
    if (!root || root.parentId !== req.user.id) {
      throw forbidden("You can only view your children's results");
    }
    assertPublished(doc);
  }
};

/**
 * Computes the derived columns (percentage, grade, GPA, subject, publish
 * stamp, recorder) from the stored mark. Runs on create and update, so a
 * hand-crafted API request cannot store a score with a stale grade.
 */
const deriveResult = async (
  data: Record<string, any>,
  mode: "create" | "update",
  req: any
): Promise<Record<string, any>> => {
  const existing =
    mode === "update" && req?.params?.id
      ? await prisma.result.findUnique({ where: { id: req.params.id } })
      : null;

  const studentId = String(data.studentId ?? existing?.studentId ?? "");
  if (studentId) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { classId: true },
    });
    if (student?.classId) data.classId = student.classId;
  }

  // Exactly one assessment per result. If the payload names one, drop the
  // other, so switching exam → assignment does not leave both set.
  if (data.assignmentId) data.examId = null;
  else if (data.examId) data.assignmentId = null;

  const examId = data.examId !== undefined ? data.examId : existing?.examId ?? null;
  const assignmentId =
    data.assignmentId !== undefined ? data.assignmentId : existing?.assignmentId ?? null;

  let assessment: Awaited<ReturnType<typeof loadAssessment>> = null;
  if (examId) assessment = await loadAssessment("exam", String(examId));
  else if (assignmentId) assessment = await loadAssessment("assignment", String(assignmentId));

  const totalMarks = toFinite(
    data.totalMarks ?? existing?.totalMarks ?? assessment?.totalMarks ?? 100,
    100
  );
  if (totalMarks <= 0) throw badRequest("Total marks must be greater than zero");

  const score = toFinite(data.score ?? existing?.score ?? 0, 0);
  if (score < 0) throw badRequest("Score cannot be negative");
  if (score > totalMarks) throw badRequest("Score cannot be higher than the total marks");

  const weight = toFinite(data.weight ?? existing?.weight ?? assessment?.weight ?? 100, 100);
  if (weight < 0) throw badRequest("Weight cannot be negative");

  data.score = score;
  data.totalMarks = totalMarks;
  data.weight = weight;

  const grade = gradeFor(score, totalMarks);
  data.percentage = grade.percentage;
  data.grade = grade.grade;
  data.gradePoint = grade.gradePoint;

  if (assessment?.subjectId) data.subjectId = assessment.subjectId;
  else if (assessment) data.subjectId = null;

  const status = String(data.status ?? existing?.status ?? "draft");
  if (!RESULT_STATUSES.includes(status as any)) {
    throw badRequest("Invalid result status");
  }
  data.status = status;
  if (status === "published") {
    data.publishedAt = existing?.publishedAt ?? new Date();
  } else {
    data.publishedAt = null;
  }

  // The recorder is stamped once on create and never overwritten on edit.
  if (mode === "create") {
    data.recordedById = req?.user?.id ?? null;
    data.recordedByModel = req?.user?.role ?? "";
  }

  return data;
};

export const resultsRouter = crudRouter({
  delegate: "result",
  include: {
    student: {
      select: { id: true, fullName: true, profilePhoto: true, username: true },
    },
    exam: { select: { id: true, name: true, totalMarks: true } },
    assignment: { select: { id: true, name: true, totalMarks: true } },
    class: { select: { id: true, name: true } },
    subject: { select: { id: true, name: true } },
  },
  searchable: ["description", "remarks"],
  statusField: true,
  dateField: "createdAt",
  relationFilters: { class: "classId", student: "studentId", subject: "subjectId" },
  relationInputs: {
    student: "studentId",
    exam: "examId",
    assignment: "assignmentId",
    class: "classId",
  },
  dates: [],
  orderBy: { createdAt: "desc" },
  resolve: withRecorder,
  postWhere: (where, query) => {
    const type = query.type;
    if (type === "exam") where.examId = { not: null };
    if (type === "assignment") where.assignmentId = { not: null };
  },
  authz: {
    readRoles: [...ADMIN_ROLES, "teacher", "parent", "student"],
    writeRoles: [...ADMIN_ROLES, "teacher"],
    readScope: async (req, where) => {
      const role = req.user?.role;
      const uid = req.user?.id;
      if (!uid) return;
      if (role === "teacher") {
        const scope = await teacherScope(uid);
        const or = teacherResultOr(scope);
        pushScope(where, or.length ? { OR: or } : { id: { in: [] } });
      } else if (role === "student") {
        // A student only ever sees their own, published results.
        pushScope(where, { studentId: uid });
        pushScope(where, { status: "published" });
      } else if (role === "parent") {
        const children = await parentChildren(uid, String(req.query?.childId ?? "") || undefined);
        pushScope(where, { studentId: { in: children.map((c) => c.id) } });
        pushScope(where, { status: "published" });
      }
    },
    readOneScope: resultReadOneScope,
    writeScope: async (req, mode, target, payload) => {
      if (mode === "delete") {
        if (req.user?.role === "teacher") {
          await assertTeacherPair(
            req,
            target.classId,
            target.subjectId,
            "You do not have access to this result"
          );
        }
        return;
      }

      const studentId = String(payload?.studentId ?? target.studentId ?? "");
      const student = studentId
        ? await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, classId: true } })
        : null;
      if (!student?.classId) throw badRequest("A student enrolled in a class is required");

      const examId = String(payload?.examId ?? target.examId ?? "");
      const assignmentId = String(payload?.assignmentId ?? target.assignmentId ?? "");
      if (!examId && !assignmentId) throw badRequest("Choose an exam or assignment for this result");

      // The assessment carries the real (class, subject) pair; a teacher must be
      // assigned to both to grade or publish it.
      let assessmentClassId: string | null = null;
      let assessmentSubjectId: string | null = null;
      if (examId) {
        const exam = await loadAssessment("exam", examId);
        if (!exam || exam.classId !== student.classId) throw badRequest("The exam does not belong to the student's class");
        assessmentClassId = exam.classId;
        assessmentSubjectId = exam.subjectId;
      }
      if (assignmentId) {
        const assignment = await loadAssessment("assignment", assignmentId);
        if (!assignment || assignment.classId !== student.classId) throw badRequest("The assignment does not belong to the student's class");
        assessmentClassId = assignment.classId;
        assessmentSubjectId = assignment.subjectId;
      }
      if (req.user?.role === "teacher") {
        await assertTeacherPair(
          req,
          assessmentClassId ?? student.classId,
          assessmentSubjectId,
          "You can only record results for a class and subject you teach"
        );
      }

      // Teachers may publish their own class results, but only an admin can
      // publish a result outside the classes a teacher owns — enforced above
      // by the class/subject scope check.
      if (payload?.status !== undefined && !RESULT_STATUSES.includes(String(payload.status) as any)) {
        throw badRequest("Invalid result status");
      }
    },
  },
  beforeWrite: deriveResult,
  extraRoutes: (router) => {
    // POST /results/bulk — record a whole class roster for one assessment in
    // one call. Each row is upserted on (student, assessment) so a re-submit
    // corrects the mark instead of creating a duplicate.
    router.post(
      "/bulk",
      asyncHandler(async (req, res) => {
        assertRole(req, [...ADMIN_ROLES, "teacher"]);

        const { classId, examId, assignmentId, totalMarks, weight, status, remarks, entries } =
          req.body ?? {};

        if (!isObjectId(classId)) throw badRequest("A valid classId is required");

        const hasExam = isObjectId(examId);
        const hasAssignment = isObjectId(assignmentId);
        if (hasExam === hasAssignment) throw badRequest("Choose exactly one exam or assignment");

        const assessment = hasExam
          ? await loadAssessment("exam", String(examId))
          : await loadAssessment("assignment", String(assignmentId));
        if (!assessment) throw badRequest("The assessment does not exist");
        if (assessment.classId !== classId) {
          throw badRequest("The assessment does not belong to this class");
        }
        if (req.user?.role === "teacher") {
          await assertTeacherPair(
            req,
            classId,
            assessment.subjectId,
            "You can only record results for a class and subject you teach"
          );
        }

        if (!Array.isArray(entries) || entries.length === 0) {
          throw badRequest("entries must be a non-empty array");
        }
        if (entries.length > 300) throw badRequest("Too many entries in one request");

        const resolvedTotal = toFinite(totalMarks ?? assessment.totalMarks, assessment.totalMarks);
        if (resolvedTotal <= 0) throw badRequest("Total marks must be greater than zero");
        const resolvedWeight = toFinite(weight ?? assessment.weight, assessment.weight);
        const resolvedStatus = RESULT_STATUSES.includes(String(status) as any)
          ? String(status)
          : "draft";

        const inClass = await prisma.student.findMany({
          where: { classId, id: { in: entries.map((e) => e?.studentId).filter(isObjectId) } },
          select: { id: true },
        });
        const validIds = new Set(inClass.map((s) => s.id));

        const applied: string[] = [];
        const skipped: string[] = [];

        for (const entry of entries) {
          if (!isObjectId(entry?.studentId) || !validIds.has(entry.studentId)) {
            skipped.push(String(entry?.studentId ?? "unknown"));
            continue;
          }
          const score = toFinite(entry.score, 0);
          if (score < 0 || score > resolvedTotal) {
            skipped.push(entry.studentId);
            continue;
          }

          const grade = gradeFor(score, resolvedTotal);
          const data = {
            score,
            totalMarks: resolvedTotal,
            weight: resolvedWeight,
            percentage: grade.percentage,
            grade: grade.grade,
            gradePoint: grade.gradePoint,
            status: resolvedStatus,
            remarks: typeof entry.remarks === "string" ? entry.remarks : String(remarks ?? ""),
            publishedAt: resolvedStatus === "published" ? new Date() : null,
            studentId: entry.studentId,
            classId,
            examId: hasExam ? String(examId) : null,
            assignmentId: hasAssignment ? String(assignmentId) : null,
            subjectId: assessment.subjectId,
          };

          const existing = await prisma.result.findFirst({
            where: {
              studentId: entry.studentId,
              classId,
              ...(hasExam ? { examId: String(examId) } : { assignmentId: String(assignmentId) }),
            },
            select: { id: true },
          });

          if (existing) {
            await prisma.result.update({ where: { id: existing.id }, data });
          } else {
            await prisma.result.create({
              data: {
                ...data,
                description: hasExam ? "Exam result" : "Assignment result",
                recordedById: req.user?.id ?? null,
                recordedByModel: req.user?.role ?? "",
              },
            });
          }
          applied.push(entry.studentId);
        }

        res.json({
          success: true,
          data: { applied, skipped },
          meta: { total: applied.length, skipped: skipped.length },
        });
      })
    );

    // GET /results/report-sheet?classId=…&examId=&assignmentId=&status=
    // A class-wide mark sheet: every student's results, subject averages,
    // overall average, grade and class position.
    router.get(
      "/report-sheet",
      asyncHandler(async (req, res) => {
        assertRole(req, [...ADMIN_ROLES, "teacher"]);

        const classId = String(req.query.classId ?? "");
        if (!isObjectId(classId)) throw badRequest("A valid classId is required");

        let teacherFilter: Record<string, any> | null = null;
        if (req.user?.role === "teacher") {
          const scope = await teacherScope(req.user.id);
          if (!scopeHasClass(scope, classId)) {
            throw forbidden("You do not have access to this class");
          }
          // A teacher's mark sheet only ever contains the subjects they teach
          // in this class, never the whole school's marks for it.
          const or = teacherResultOr(scope).filter(
            (clause) => clause.classId === classId
          );
          teacherFilter = or.length ? { OR: or } : { id: { in: [] } };
        }

        const cls = await prisma.class.findUnique({
          where: { id: classId },
          select: { id: true, name: true, grade: true },
        });
        if (!cls) throw notFound("Class not found");

        const examId = isObjectId(req.query.examId) ? String(req.query.examId) : null;
        const assignmentId = isObjectId(req.query.assignmentId)
          ? String(req.query.assignmentId)
          : null;

        const where: Record<string, any> = { classId };
        if (examId) where.examId = examId;
        if (assignmentId) where.assignmentId = assignmentId;
        const status = String(req.query.status ?? "");
        if (RESULT_STATUSES.includes(status as any)) where.status = status;
        if (teacherFilter) where.AND = [teacherFilter];

        const [students, results] = await Promise.all([
          prisma.student.findMany({
            where: { classId },
            select: { id: true, fullName: true, profilePhoto: true, username: true },
            orderBy: { fullName: "asc" },
          }),
          prisma.result.findMany({
            where,
            include: {
              subject: { select: { id: true, name: true } },
              exam: { select: { id: true, name: true } },
              assignment: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: "desc" },
          }),
        ]);

        const resultByStudent = new Map<string, any[]>();
        for (const result of results) {
          const key = String(result.studentId ?? "");
          if (!resultByStudent.has(key)) resultByStudent.set(key, []);
          resultByStudent.get(key)!.push(result);
        }

        const rows = students.map((student) => {
          const list = resultByStudent.get(student.id) ?? [];

          const scored = list.reduce((sum, r) => sum + toFinite(r.score), 0);
          const total = list.reduce((sum, r) => sum + toFinite(r.totalMarks), 0);
          const average = total > 0 ? round2((scored / total) * 100) : null;
          const graded = average === null ? null : gradeForPercentage(average);

          // Subject-level breakdown for the mark sheet.
          const subjects = new Map<string, { subject: any; scored: number; total: number }>();
          for (const r of list) {
            const key = String(r.subjectId ?? r.subject?.id ?? "__general__");
            const entry =
              subjects.get(key) ??
              {
                subject: r.subject ? mapDoc(r.subject) : { _id: null, name: "General" },
                scored: 0,
                total: 0,
              };
            entry.scored += toFinite(r.score);
            entry.total += toFinite(r.totalMarks);
            subjects.set(key, entry);
          }

          return {
            student: mapDoc(student),
            results: list.map(mapDoc),
            bySubject: [...subjects.values()].map((entry) => {
              const avg = entry.total > 0 ? round2((entry.scored / entry.total) * 100) : null;
              return {
                subject: entry.subject,
                average: avg,
                grade: avg === null ? null : gradeForPercentage(avg).grade,
              };
            }),
            average,
            grade: graded?.grade ?? null,
            gradePoint: graded?.gradePoint ?? null,
            passed: graded ? graded.passed : null,
            count: list.length,
            position: null as number | null,
          };
        });

        // Rank by overall average, giving tied averages the same position.
        const ranked = rows.filter((row) => row.average !== null).sort((a, b) => (b.average as number) - (a.average as number));
        let previous: number | null = null;
        let position = 0;
        ranked.forEach((row, index) => {
          if (row.average !== previous) {
            position = index + 1;
            previous = row.average as number;
          }
          row.position = position;
        });

        const averages = rows.map((r) => r.average).filter((v): v is number => v !== null);
        const summary = {
          totalStudents: students.length,
          assessed: averages.length,
          classAverage: averages.length ? round2(averages.reduce((a, b) => a + b, 0) / averages.length) : null,
          highest: averages.length ? Math.max(...averages) : null,
          lowest: averages.length ? Math.min(...averages) : null,
          passRate: averages.length
            ? round2((rows.filter((r) => r.passed).length / averages.length) * 100)
            : null,
        };

        const gradedResults = results.filter((r) => RESULT_STATUSES.includes(r.status as any));
        const publishedCount = gradedResults.filter((r) => r.status === "published").length;

        res.json({
          success: true,
          data: {
            class: mapDoc(cls),
            assessment: examId || assignmentId
              ? { type: examId ? "exam" : "assignment", id: examId ?? assignmentId }
              : null,
            students: rows,
            summary: {
              ...summary,
              results: results.length,
              published: publishedCount,
              draft: results.length - publishedCount,
            },
          },
        });
      })
    );
  },
});

// ---------------------------------------------------------------------------
// GET /attendances
// ---------------------------------------------------------------------------

/** Inserts or updates one attendance row for (student, class, date, lesson). */
const upsertAttendance = async ({
  studentId,
  classId,
  lessonId,
  date,
  present,
  late,
  minutesLate,
  sessionId,
  actorId,
  actorModel,
  db = prisma,
}: {
  studentId: string;
  classId: string;
  lessonId?: string | null;
  date: Date;
  present: boolean;
  late: boolean;
  minutesLate: number;
  sessionId?: string;
  actorId?: string;
  actorModel?: string;
  db?: any;
}) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Yangon", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const dayStart = new Date(Date.UTC(part("year"), part("month") - 1, part("day")) - 6.5 * 60 * 60 * 1000);

  const existing = await db.attendance.findFirst({
    where: {
      studentId,
      classId,
      ...(lessonId ? { lessonId } : {}),
      ...(!lessonId ? { OR: [{ lessonId: null }, { lessonId: { isSet: false } }] } : {}),
      date: { gte: dayStart, lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000) },
    },
    select: { id: true },
  });

  const data = {
    studentId,
    classId,
    lessonId: lessonId ?? null,
    date: dayStart,
    present,
    late,
    minutesLate,
    ...(sessionId ? { sessionId } : {}),
  };

  if (existing) {
    const before = await db.attendance.findUnique({ where: { id: existing.id } });
    const updated = await db.attendance.update({
      where: { id: existing.id },
      data,
    });
    if (before && (before.present !== present || before.late !== late || before.minutesLate !== minutesLate)) {
      await db.attendanceAudit.create({ data: {
        attendanceId: existing.id,
        sessionId: sessionId ?? before.sessionId ?? undefined,
        studentId,
        previousStatus: attendanceStatus(before.present, before.late),
        newStatus: attendanceStatus(present, late),
        changedById: actorId,
        changedByModel: actorModel ?? "",
      } });
    }
    return updated;
  }
  return db.attendance.create({ data: { ...data, sessionId } });
};

const dateInYangon = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yangon", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const safeSpreadsheetText = (value: unknown) => {
  const raw = String(value ?? "");
  return /^[\u0000-\u0020]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
};
const yangonDayStart = (date: Date) => {
  const [year, month, day] = dateInYangon(date).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) - 6.5 * 60 * 60 * 1000);
};
const sessionKeyFor = (classId: string, date: Date, lessonId?: string | null) => attendanceSessionKey(classId, dateInYangon(date), lessonId);

/**
 * `?subject=` on attendance. The attendance model records a class/session
 * (optionally tied to a lesson); a subject selection therefore resolves to the
 * lessons that teach it and ANDs `lessonId in (…)` onto the query. Class-wide
 * rows with no lesson are deliberately excluded when a subject is chosen.
 */
const scopeAttendanceBySubject = async (
  where: Record<string, any>,
  query: Record<string, any>
): Promise<void> => {
  const subjectId = readFilter(query, "subject");
  if (!subjectId) return;

  if (!isObjectId(subjectId)) {
    pushScope(where, { lessonId: { in: [] } });
    return;
  }

  const lessons = await prisma.lesson.findMany({
    where: { subjectId },
    select: { id: true },
  });
  pushScope(where, { lessonId: { in: lessons.map((lesson) => lesson.id) } });
};

export const attendancesRouter = crudRouter({
  delegate: "attendance",
  include: {
    student: {
      select: { id: true, fullName: true, profilePhoto: true, username: true },
    },
    lesson: { select: { id: true, name: true, day: true } },
    class: { select: { id: true, name: true } },
  },
  dateField: "date",
  relationFilters: {
    class: "classId",
    lesson: "lessonId",
    student: "studentId",
  },
  relationInputs: {
    student: "studentId",
    lesson: "lessonId",
    class: "classId",
  },
  dates: ["date"],
  orderBy: { date: "desc" },
  postWhere: async (where, query) => {
    await scopeAttendanceBySubject(where, query);
  },
  authz: {
    readRoles: [...ADMIN_ROLES, "teacher", "parent", "student"],
    writeRoles: [...ADMIN_ROLES, "teacher"],
    readScope: async (req, where) => {
      if (req.user?.role === "teacher") {
        const scope = await teacherScope(req.user.id);
        pushScope(where, await teacherAttendanceWhere(scope));
      } else if (req.user?.role === "parent") {
        const children = await parentChildren(req.user.id, String(req.query?.childId ?? "") || undefined);
        pushScope(where, { studentId: { in: children.map((child) => child.id) } });
      } else if (req.user?.role === "student") {
        pushScope(where, { studentId: req.user.id });
      }
    },
    writeScope: async (req, mode, target, payload) => {
      const classId = String(payload?.classId ?? target.classId ?? "");
      const studentId = String(payload?.studentId ?? target.studentId ?? "");
      const lessonId = String(payload?.lessonId ?? target.lessonId ?? "");
      if (req.user?.role === "teacher") {
        await assertTeacherAttendanceAccess(req, classId, lessonId || null);
      }
      if (mode === "delete") throw badRequest("Attendance history cannot be deleted; correct the saved status instead");
      if (mode === "create" || mode === "update") throw badRequest("Use the attendance workspace batch endpoint so session checks and correction history are preserved");
      if (!classId || !studentId) throw badRequest("A student and class are required");
      if (payload?.present !== undefined && typeof payload.present !== "boolean") throw badRequest("Attendance present value must be true or false");
      if (payload?.late !== undefined && typeof payload.late !== "boolean") throw badRequest("Attendance late value must be true or false");
      if (payload?.late === true && payload?.present === false) throw badRequest("An absent student cannot also be marked late");
      if (payload?.minutesLate !== undefined && (!Number.isInteger(payload.minutesLate) || payload.minutesLate < 0)) throw badRequest("Minutes late must be a non-negative whole number");
      const student = await prisma.student.findFirst({ where: { id: studentId, classId }, select: { id: true } });
      if (!student) throw badRequest("The student does not belong to this class");
      if (lessonId) {
        const lesson = await prisma.lesson.findFirst({ where: { id: lessonId, classId }, select: { id: true } });
        if (!lesson) throw badRequest("The lesson does not belong to this class");
      }
    },
    readOneScope: async (req, doc) => {
      if (req.user?.role === "teacher") {
        await assertTeacherAttendanceAccess(
          req,
          doc.classId ? String(doc.classId) : null,
          doc.lessonId ? String(doc.lessonId) : null
        );
        const relatedStudent = doc.classId && doc.studentId
          ? await prisma.student.findFirst({ where: { id: String(doc.studentId), classId: String(doc.classId) }, select: { id: true } })
          : null;
        if (!relatedStudent) {
          throw forbidden("You do not have access to this attendance record");
        }
      } else if (req.user?.role === "parent") {
        const child = doc.studentId ? await prisma.student.findFirst({ where: { id: String(doc.studentId), parentId: req.user.id }, select: { id: true } }) : null;
        if (!child) throw forbidden("You can only view your children's attendance");
      } else if (req.user?.role === "student" && String(doc.studentId ?? "") !== String(req.user.id)) {
        throw forbidden("You can only view your own attendance");
      }
    },
  },
  extraRoutes: (router) => {
    // Classroom workspace: the roster comes from enrolled students, never from
    // attendance rows (which omit students who have not yet been marked).
    router.get("/workspace", asyncHandler(async (req, res) => {
      assertRole(req, [...ADMIN_ROLES, "teacher"]);
      const classId = String(req.query.classId ?? "");
      const rawDate = String(req.query.date ?? "");
      const requestedLessonId = String(req.query.lessonId ?? "") || null;
      if (!isObjectId(classId) || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) throw badRequest("A valid class and date are required");
      if (req.user?.role === "teacher") await assertTeacherAttendanceAccess(req, classId, requestedLessonId);
      const cls = await prisma.class.findUnique({ where: { id: classId }, include: { teacher: { select: { id: true, fullName: true } } } });
      if (!cls) throw notFound("Class not found");
      const [year, month, dayOfMonth] = rawDate.split("-").map(Number);
      const calendarDate = new Date(Date.UTC(year, month - 1, dayOfMonth));
      if (calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() !== month - 1 || calendarDate.getUTCDate() !== dayOfMonth) throw badRequest("Invalid date");
      // Attendance dates are school calendar days in the configured Yangon timezone.
      const start = new Date(Date.UTC(year, month - 1, dayOfMonth) - 6.5 * 60 * 60 * 1000);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Yangon", weekday: "long" }).format(start).toUpperCase();
      const [students, attendance, lessonRows] = await Promise.all([
        prisma.student.findMany({ where: { classId }, select: { id: true, fullName: true, username: true, profilePhoto: true }, orderBy: { fullName: "asc" } }),
        prisma.attendance.findMany({ where: { classId, lessonId: requestedLessonId, date: { gte: start, lt: end } }, select: { id: true, studentId: true, present: true, late: true, minutesLate: true, updatedAt: true, sessionId: true } }),
        prisma.lesson.findMany({ where: { classId, day: weekday, status: { notIn: ["cancelled", "CANCELLED"] } }, include: { subject: { select: { id: true, name: true } } }, orderBy: { startTime: "asc" } }),
      ]);
      if (requestedLessonId && !lessonRows.some((lesson) => lesson.id === requestedLessonId)) throw badRequest("The selected lesson is not scheduled for this class and date");
      const key = sessionKeyFor(classId, start, requestedLessonId);
      let session = await prisma.attendanceSession.findUnique({ where: { sessionKey: key } });
      // Backfill legacy records idempotently when an existing day/period is
      // opened; never create a session for an empty, not-yet-taken roster.
      if (!session && attendance.length) {
        try {
          session = await prisma.attendanceSession.create({ data: {
            sessionKey: key,
            mode: requestedLessonId ? "lesson" : "daily",
            date: start,
            status: "in_progress",
            classId,
            ...(requestedLessonId ? { lessonId: requestedLessonId } : {}),
            createdByModel: "legacy-backfill",
          } });
        } catch (error) {
          session = await prisma.attendanceSession.findUnique({ where: { sessionKey: key } });
          if (!session) throw error;
        }
        await prisma.attendance.updateMany({ where: { id: { in: attendance.map((row) => row.id) }, sessionId: null }, data: { sessionId: session.id } });
      }
      const sessions = [{ id: "daily", name: "Daily attendance", lessonId: null }, ...lessonRows.map((lesson) => ({ id: lesson.id, lessonId: lesson.id, name: `${lesson.subject?.name ?? lesson.name} · ${new Intl.DateTimeFormat("en", { timeZone: "Asia/Yangon", hour: "numeric", minute: "2-digit" }).format(lesson.startTime)}` }))];
      res.json({ success: true, data: { class: mapDoc(cls), students: students.map(mapDoc), attendance: attendance.map(mapDoc), date: rawDate, sessions, selectedLessonId: requestedLessonId, session: session ? mapDoc(session) : null } });
    }));

    router.get("/my-notifications", asyncHandler(async (req, res) => {
      const role = req.user?.role;
      if (role !== "student" && role !== "parent") throw forbidden("Student or parent access required");
      const rows = await prisma.attendanceNotification.findMany({ where: { recipientId: req.user!.id, recipientModel: role }, orderBy: { createdAt: "desc" }, take: 100 });
      res.json({ success: true, data: rows.map(mapDoc) });
    }));

    router.post("/sessions/:sessionId/finalize", asyncHandler(async (req, res) => {
      assertRole(req, [...ADMIN_ROLES, "teacher"]);
      const result = await prisma.$transaction(async (tx) => {
        const session = await tx.attendanceSession.findUnique({ where: { id: req.params.sessionId } });
        if (!session) throw notFound("Attendance session not found");
        if (req.user?.role === "teacher") await assertTeacherAttendanceAccess(req, session.classId, session.lessonId);
        if (session.status === "finalized") return { session, alreadyFinalized: true };
        const [students, records] = await Promise.all([
          tx.student.findMany({ where: { classId: session.classId }, select: { id: true, parentId: true, fullName: true } }),
          tx.attendance.findMany({ where: { sessionId: session.id }, select: { id: true, studentId: true, present: true, late: true } }),
        ]);
        const rosterIds = new Set(students.map((student) => student.id));
        const recordedIds = new Set(records.map((record) => record.studentId).filter((id): id is string => Boolean(id)));
        if (records.length !== rosterIds.size || recordedIds.size !== rosterIds.size || [...rosterIds].some((id) => !recordedIds.has(id))) throw badRequest("Mark every enrolled student before finalizing attendance");
        const studentById = new Map(students.map((student) => [student.id, student]));
        for (const record of records) {
          if (!record.studentId) continue;
          const type = !record.present ? "absence" : record.late ? "late" : null;
          if (!type) continue;
          const student = studentById.get(record.studentId);
          if (!student) continue;
          const title = type === "absence" ? "Attendance absence" : "Late arrival recorded";
          const message = `${student.fullName}: ${type === "absence" ? "absent" : "late"} on ${dateInYangon(session.date)}.`;
          const recipients = [{ id: student.id, model: "student" }, ...(student.parentId ? [{ id: student.parentId, model: "parent" }] : [])];
          for (const recipient of recipients) {
            const eventKey = `${session.id}:${student.id}:${type}:${recipient.model}`;
            await tx.attendanceNotification.upsert({
              where: { eventKey },
              create: { eventKey, recipientId: recipient.id, recipientModel: recipient.model, studentId: student.id, sessionId: session.id, type, title, message },
              update: {},
            });
          }
        }
        const finalized = await tx.attendanceSession.update({ where: { id: session.id }, data: { status: "finalized", finalizedAt: new Date(), revision: { increment: 1 } } });
        return { session: finalized, alreadyFinalized: false };
      }).catch(async (error: any) => {
        if (["P2002", "P2034", 112, "112"].includes(error?.code)) {
          const latest = await prisma.attendanceSession.findUnique({ where: { id: req.params.sessionId } });
          if (latest?.status === "finalized") return { session: latest, alreadyFinalized: true };
          throw conflict("Attendance changed during finalization. Reload the session and try again.");
        }
        throw error;
      });
      res.json({ success: true, data: mapDoc(result.session), alreadyFinalized: result.alreadyFinalized, notificationChannel: "in_app" });
    }));

    router.get("/sessions/:sessionId/history", asyncHandler(async (req, res) => {
      assertRole(req, [...ADMIN_ROLES, "teacher"]);
      const session = await prisma.attendanceSession.findUnique({ where: { id: req.params.sessionId } });
      if (!session) throw notFound("Attendance session not found");
      if (req.user?.role === "teacher") await assertTeacherAttendanceAccess(req, session.classId, session.lessonId);
      const history = await prisma.attendanceAudit.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: "desc" }, take: 1000, include: { attendance: { select: { student: { select: { id: true, fullName: true, username: true } } } } } });
      res.json({ success: true, data: history.map(mapDoc) });
    }));

    router.get("/export.xlsx", asyncHandler(async (req, res) => {
      assertRole(req, [...ADMIN_ROLES, "teacher"]);
      const classId = String(req.query.classId ?? "");
      const from = String(req.query.startDate ?? "");
      const to = String(req.query.endDate ?? from);
      if (!isObjectId(classId) || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw badRequest("Class and valid reporting dates are required");
      if (to < from) throw badRequest("End date must be on or after start date");
      if (req.user?.role === "teacher") {
        const scope = await teacherScope(req.user.id);
        const classWide = scopeHasClass(scope, classId);
        if (!classWide) throw forbidden("You do not have access to this class attendance");
      }
      const dayBounds = (value: string) => { const [y, m, d] = value.split("-").map(Number); const valid = new Date(Date.UTC(y, m - 1, d)); if (valid.getUTCFullYear() !== y || valid.getUTCMonth() !== m - 1 || valid.getUTCDate() !== d) throw badRequest("Invalid reporting date"); return new Date(Date.UTC(y, m - 1, d) - 6.5 * 60 * 60 * 1000); };
      const start = dayBounds(from);
      const end = new Date(dayBounds(to).getTime() + 24 * 60 * 60 * 1000);
      const mode = String(req.query.mode ?? "all");
      if (!["all", "daily", "lesson"].includes(mode)) throw badRequest("Invalid attendance mode");
      const subjectId = String(req.query.subjectId ?? "");
      if (subjectId && !isObjectId(subjectId)) throw badRequest("Invalid subject");
      const lessonId = String(req.query.lessonId ?? "");
      if (lessonId && !isObjectId(lessonId)) throw badRequest("Invalid lesson");
      const studentId = String(req.query.studentId ?? "");
      if (studentId && !isObjectId(studentId)) throw badRequest("Invalid student");
      const cls = await prisma.class.findUnique({ where: { id: classId }, select: { id: true, name: true, grade: true } });
      if (!cls) throw notFound("Class not found");
      const where: Record<string, any> = { classId, date: { gte: start, lt: end } };
      if (mode === "daily") where.lessonId = null;
      if (mode === "lesson") where.lessonId = { not: null };
      if (lessonId) where.lessonId = lessonId;
      if (subjectId) where.lesson = { subjectId };
      if (studentId) where.studentId = studentId;
      if (req.user?.role === "teacher") {
        const scope = await teacherScope(req.user.id);
        pushScope(where, await teacherAttendanceWhere(scope));
      }
      const statusFilter = String(req.query.status ?? "all");
      if (!["all", "present", "absent", "late"].includes(statusFilter)) throw badRequest("Invalid status filter");
      const records = await prisma.attendance.findMany({ where, take: 20001, orderBy: [{ date: "asc" }, { studentId: "asc" }], include: {
        student: { select: { id: true, fullName: true, username: true } },
        lesson: { include: { subject: { select: { name: true } } } },
        session: { select: { mode: true, status: true, teacherId: true, createdById: true, createdByModel: true } },
      } });
      if (records.length > 20000) throw badRequest("This export exceeds 20,000 records. Narrow the date range or filters and try again.");
      const rows = records.filter((record) => {
        const status = attendanceStatus(record.present, record.late);
        return statusFilter === "all" || statusFilter === status;
      });
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "ConnectED";
      workbook.created = new Date();
      const summary = workbook.addWorksheet("Summary");
      const presentCount = rows.filter((r) => r.present && !r.late).length;
      const lateCount = rows.filter((r) => r.present && r.late).length;
      const absentCount = rows.filter((r) => !r.present).length;
      summary.addRows([["ConnectED Attendance Report"], ["Class", safeSpreadsheetText(`${cls.grade} ${cls.name}`)], ["Reporting period", `${from} to ${to}`], ["Mode", mode], ["Saved records", rows.length], ["Present", presentCount], ["Late", lateCount], ["Absent", absentCount], ["Attendance rate (saved sessions)", attendanceRate(presentCount, lateCount, rows.length) ?? 0]]);
      const detail = workbook.addWorksheet("Detailed records");
      detail.addRow(["Student ID", "Student", "Class", "Date", "Mode", "Subject", "Lesson", "Status", "Minutes late", "Recorded by ID", "Recorded at"]);
      for (const record of rows) detail.addRow([safeSpreadsheetText(record.student?.username ?? record.studentId ?? ""), safeSpreadsheetText(record.student?.fullName ?? ""), safeSpreadsheetText(`${cls.grade} ${cls.name}`), dateInYangon(record.date), record.lessonId ? "Subject period" : "Daily", safeSpreadsheetText(record.lesson?.subject?.name ?? ""), safeSpreadsheetText(record.lesson?.name ?? ""), attendanceStatus(record.present, record.late), record.minutesLate, safeSpreadsheetText(record.session?.createdById ?? ""), record.updatedAt]);
      const byStudent = new Map<string, { name: string; eligible: number; present: number; absent: number; late: number }>();
      for (const record of rows) {
        const key = String(record.studentId ?? "unknown");
        const item = byStudent.get(key) ?? { name: record.student?.fullName ?? "Unknown", eligible: 0, present: 0, absent: 0, late: 0 };
        item.eligible++;
        if (!record.present) item.absent++; else if (record.late) item.late++; else item.present++;
        byStudent.set(key, item);
      }
      const studentSheet = workbook.addWorksheet("Student summary");
      studentSheet.addRow(["Student", "Eligible saved sessions", "Present", "Absent", "Late", "Attendance %"]);
      for (const item of byStudent.values()) studentSheet.addRow([safeSpreadsheetText(item.name), item.eligible, item.present, item.absent, item.late, (attendanceRate(item.present, item.late, item.eligible) ?? 0) / 100]);
      studentSheet.getColumn(6).numFmt = "0.0%";
      const bySubject = new Map<string, { name: string; sessions: number; present: number; late: number; absent: number }>();
      for (const record of rows.filter((row) => row.lessonId)) {
        const key = String(record.lesson?.subject?.name ?? "Unassigned subject");
        const item = bySubject.get(key) ?? { name: key, sessions: 0, present: 0, late: 0, absent: 0 };
        item.sessions++;
        if (!record.present) item.absent++; else if (record.late) item.late++; else item.present++;
        bySubject.set(key, item);
      }
      const subjectSheet = workbook.addWorksheet("Subject summary");
      subjectSheet.addRow(["Subject", "Saved sessions", "Present", "Late", "Absent", "Attendance %"]);
      for (const item of bySubject.values()) subjectSheet.addRow([safeSpreadsheetText(item.name), item.sessions, item.present, item.late, item.absent, (attendanceRate(item.present, item.late, item.sessions) ?? 0) / 100]);
      subjectSheet.getColumn(6).numFmt = "0.0%";
      for (const sheet of [summary, detail, studentSheet, subjectSheet]) { sheet.getRow(1).font = { bold: true }; sheet.columns.forEach((column, index) => { column.width = Math.max(14, Math.min(36, ...sheet.getColumn(index + 1).values.slice(1).map((value) => String(value ?? "").length + 2))); }); }
      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="attendance-${classId}-${from}-${to}.xlsx"`);
      res.send(Buffer.from(buffer));
    }));

    router.get("/export.csv", asyncHandler(async (req, res) => {
      assertRole(req, [...ADMIN_ROLES, "teacher"]);
      const classId = String(req.query.classId ?? "");
      const from = String(req.query.startDate ?? "");
      const to = String(req.query.endDate ?? from);
      if (!isObjectId(classId) || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) throw badRequest("Class and valid reporting dates are required");
      if (req.user?.role === "teacher") {
        const scope = await teacherScope(req.user.id);
        if (!scopeHasClass(scope, classId)) throw forbidden("You do not have access to this class attendance");
      }
      const bounds = (value: string) => { const [y, m, d] = value.split("-").map(Number); const check = new Date(Date.UTC(y, m - 1, d)); if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) throw badRequest("Invalid reporting date"); return new Date(Date.UTC(y, m - 1, d) - 6.5 * 3600000); };
      const mode = String(req.query.mode ?? "all");
      if (!["all", "daily", "lesson"].includes(mode)) throw badRequest("Invalid attendance mode");
      const where: Record<string, any> = { classId, date: { gte: bounds(from), lt: new Date(bounds(to).getTime() + 86400000) } };
      if (mode === "daily") where.lessonId = null;
      if (mode === "lesson") where.lessonId = { not: null };
      if (req.query.lessonId) { if (!isObjectId(req.query.lessonId)) throw badRequest("Invalid lesson"); where.lessonId = String(req.query.lessonId); }
      if (req.query.subjectId) { if (!isObjectId(req.query.subjectId)) throw badRequest("Invalid subject"); where.lesson = { subjectId: String(req.query.subjectId) }; }
      if (req.user?.role === "teacher") pushScope(where, await teacherAttendanceWhere(await teacherScope(req.user.id)));
      const statusFilter = String(req.query.status ?? "all");
      if (!["all", "present", "absent", "late"].includes(statusFilter)) throw badRequest("Invalid status filter");
      const studentId = String(req.query.studentId ?? "");
      if (studentId && !isObjectId(studentId)) throw badRequest("Invalid student");
      if (studentId) where.studentId = studentId;
      const statusWhere = statusFilter === "present" ? { present: true, late: false } : statusFilter === "late" ? { present: true, late: true } : statusFilter === "absent" ? { present: false } : {};
      Object.assign(where, statusWhere);
      const records = await prisma.attendance.findMany({ where, take: 20001, orderBy: [{ date: "asc" }, { studentId: "asc" }], include: { student: { select: { username: true, fullName: true } }, lesson: { include: { subject: { select: { name: true } } } }, class: { select: { name: true, grade: true } } } });
      if (records.length > 20000) throw badRequest("This export exceeds 20,000 records. Narrow the date range or filters and try again.");
      const escape = (value: unknown) => `"${safeSpreadsheetText(value).replace(/"/g, '""')}"`;
      const columns = ["Student ID", "Student", "Class", "Date", "Mode", "Subject", "Lesson", "Status", "Minutes late"];
      const rows = records.map((record) => [record.student?.username ?? record.studentId, record.student?.fullName, `${record.class?.grade ?? ""} ${record.class?.name ?? ""}`.trim(), dateInYangon(record.date), record.lessonId ? "Subject period" : "Daily", record.lesson?.subject?.name, record.lesson?.name, attendanceStatus(record.present, record.late), record.minutesLate]);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="attendance-${classId}-${from}-${to}.csv"`);
      res.send([columns, ...rows].map((row) => row.map(escape).join(",")).join("\r\n"));
    }));

    // Keep the legacy path explicit: writes must use the revision-checked,
    // transactional bulk workflow so no caller can bypass session history.
    router.post(
      "/create",
      asyncHandler(async (_req, _res) => {
        throw badRequest("This legacy write path is disabled. Save attendance from the attendance workspace.");
      })
    );

    // POST /attendances/bulk  { classId, date, lessonId?, entries: [...] }
    // Applies a whole roster in one call. Each row is upserted; rows whose
    // student does not belong to the class are reported and skipped.
    router.post(
      "/bulk",
      asyncHandler(async (req, res) => {
        assertRole(req, [...ADMIN_ROLES, "teacher"]);
        const { classId, date, lessonId, entries, expectedRevision } = req.body ?? {};

        if (!isObjectId(classId)) {
          throw badRequest("A valid classId is required");
        }
        if (req.user?.role === "teacher") {
          await assertTeacherAttendanceAccess(req, classId, lessonId || null);
        }
        const day = toDate(date);
        if (!day) throw badRequest("A valid date is required");
        if (!Array.isArray(entries) || entries.length === 0) {
          throw badRequest("entries must be a non-empty array");
        }
        if (entries.length > 500) {
          throw badRequest("Too many entries in one request");
        }
        if (expectedRevision !== null && (!Number.isInteger(expectedRevision) || expectedRevision < 0)) throw badRequest("A valid session revision is required");
      const ids = entries.map((e: any) => e?.studentId);
        if (ids.some((id: any) => !isObjectId(id)) || new Set(ids).size !== ids.length) throw badRequest("Each student must appear exactly once with a valid id");
        if (entries.some((e: any) => typeof e.present !== "boolean" || typeof e.late !== "boolean" || !Number.isInteger(e.minutesLate) || e.minutesLate < 0 || (!e.present && e.late))) throw badRequest("Attendance status is invalid");

        if (lessonId) {
          const lesson = await prisma.lesson.findFirst({ where: { id: lessonId, classId }, select: { id: true } });
          if (!lesson) throw badRequest("The lesson does not belong to this class");
        }

        const inClass = await prisma.student.findMany({
          where: { classId, id: { in: ids } },
          select: { id: true },
        });
        const inClassIds = new Set(inClass.map((s) => s.id));

        if (inClassIds.size !== entries.length) throw badRequest("Every student must belong to the selected class");
        const saved = await prisma.$transaction(async (tx) => {
          const sessionKey = sessionKeyFor(classId, day, lessonId || null);
          let session = await tx.attendanceSession.findUnique({ where: { sessionKey } });
          if (!session) {
            if (expectedRevision !== null) throw conflict("Attendance session changed. Reload the class and review the latest saved marks.");
            const lesson = lessonId ? await tx.lesson.findUnique({ where: { id: lessonId }, select: { subjectId: true, teacherId: true } }) : null;
            session = await tx.attendanceSession.create({ data: {
              sessionKey,
              mode: lessonId ? "lesson" : "daily",
              date: yangonDayStart(day),
              status: "in_progress",
              classId,
              ...(lessonId ? { lessonId, subjectId: lesson?.subjectId ?? undefined, teacherId: lesson?.teacherId ?? undefined } : {}),
              createdById: req.user?.id,
              createdByModel: req.user?.role ?? "",
            } });
          } else if (expectedRevision === null || session.revision !== expectedRevision) {
            throw conflict("Attendance session changed. Reload the class and review the latest saved marks.");
          }
          if (session.status === "finalized" && !ADMIN_ROLES.includes(req.user?.role as any)) throw forbidden("This attendance session is finalized");
          const sessionStart = yangonDayStart(day);
          await tx.attendance.updateMany({
            where: { classId, lessonId: lessonId || null, sessionId: null, date: { gte: sessionStart, lt: new Date(sessionStart.getTime() + 24 * 60 * 60 * 1000) } },
            data: { sessionId: session.id },
          });
          const idsWritten: string[] = [];
          for (const entry of entries) {
            if (!inClassIds.has(entry.studentId)) throw badRequest("Every student must belong to the selected class");
            await upsertAttendance({
              studentId: entry.studentId,
              classId,
              lessonId: lessonId || null,
              date: day,
              present: entry.present !== false,
              late: Boolean(entry.late),
              minutesLate: Math.max(0, Number(entry.minutesLate ?? 0)),
              sessionId: session.id,
              actorId: req.user?.id,
              actorModel: req.user?.role,
              db: tx,
            });
            idsWritten.push(entry.studentId);
          }
          if (session.status === "finalized" && ADMIN_ROLES.includes(req.user?.role as any)) {
            for (const studentId of idsWritten) {
              const audit = await tx.attendanceAudit.findFirst({ where: { sessionId: session.id, studentId }, orderBy: { createdAt: "desc" } });
              if (!audit) continue;
              const student = await tx.student.findUnique({ where: { id: studentId }, select: { id: true, parentId: true, fullName: true } });
              if (!student) continue;
              const recipients = [{ id: student.id, model: "student" }, ...(student.parentId ? [{ id: student.parentId, model: "parent" }] : [])];
              for (const recipient of recipients) {
                const eventKey = `correction:${audit.id}:${recipient.model}`;
                await tx.attendanceNotification.upsert({
                  where: { eventKey },
                  create: { eventKey, recipientId: recipient.id, recipientModel: recipient.model, studentId, sessionId: session.id, type: "correction", title: "Attendance corrected", message: `${student.fullName}: attendance changed from ${audit.previousStatus} to ${audit.newStatus} for ${dateInYangon(day)}.` },
                  update: {},
                });
              }
            }
          }
          const currentSession = await tx.attendanceSession.update({ where: { id: session.id }, data: { revision: { increment: 1 } } });
          return { applied: idsWritten, session: currentSession };
        }).catch((error: any) => {
          if (["P2002", "P2034", 112, "112"].includes(error?.code)) throw conflict("Attendance changed during save. Reload the class and review the latest saved marks.");
          throw error;
        });
        const { applied, session } = saved;
        res.json({
          success: true,
          data: { applied, session: mapDoc(session) },
          meta: { total: applied.length, skipped: 0 },
        });
      })
    );
  },
});

// ---------------------------------------------------------------------------
// GET /announcements
// ---------------------------------------------------------------------------
export const announcementsRouter = crudRouter({
  delegate: "announcement",
  include: { class: { select: { id: true, name: true, capacity: true } } },
  searchable: ["name", "description"],
  statusField: true,
  dateField: "date",
  relationFilters: { class: "classId" },
  relationInputs: { class: "classId", createdBy: "createdById" },
  dates: ["date"],
  orderBy: { date: "desc" },
  resolve: withAuthor,
  beforeWrite: (data, mode, req) => {
    if (mode === "create") return stampAuthor(req)(data);
    // The author of a record never changes when somebody edits it.
    delete data.createdById;
    delete data.createdByModel;
    return data;
  },
  authz: broadcastAuthz,
});

// ---------------------------------------------------------------------------
// GET /events
// ---------------------------------------------------------------------------
export const eventsRouter = crudRouter({
  delegate: "event",
  include: { class: { select: { id: true, name: true, capacity: true } } },
  searchable: ["name", "description"],
  statusField: true,
  dateField: "startDate",
  relationFilters: { class: "classId" },
  relationInputs: { class: "classId", createdBy: "createdById" },
  dates: ["startDate", "endDate"],
  orderBy: { startDate: "desc" },
  resolve: withAuthor,
  beforeWrite: (data, mode, req) => {
    if (mode === "create") return stampAuthor(req)(data);
    delete data.createdById;
    delete data.createdByModel;
    return data;
  },
  authz: broadcastAuthz,
});
