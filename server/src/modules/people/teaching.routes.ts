import { Router } from "express";

import { prisma } from "../../config/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { badRequest, forbidden } from "../../lib/errors";
import { isObjectId } from "../../lib/query";
import { crudRouter } from "../shared/crud";
import { ADMIN_ROLES, assertRole } from "../../lib/authz";

export const teachingAssignmentsRouter = crudRouter({
  delegate: "teachingAssignment",
  include: {
    teacher: { select: { id: true, fullName: true, username: true, profilePhoto: true } },
    class: { select: { id: true, name: true, grade: true } },
    subject: { select: { id: true, name: true, imgUrl: true } },
  },
  relationFilters: {
    teacher: "teacherId",
    class: "classId",
    subject: "subjectId",
  },
  relationInputs: {
    teacher: "teacherId",
    class: "classId",
    subject: "subjectId",
  },
  dates: ["startDate", "endDate"],
  orderBy: { createdAt: "desc" },
  authz: {
    readRoles: ADMIN_ROLES,
    writeRoles: ADMIN_ROLES,
    writeScope: async (req, mode, target, payload) => {
      const p = payload ?? {};
      const teacherId = String(p.teacherId ?? target.teacherId ?? "");
      const classId = String(p.classId ?? target.classId ?? "");
      const subjectId = String(p.subjectId ?? target.subjectId ?? "");
      if (!isObjectId(teacherId)) throw badRequest("A valid teacher is required");
      if (!isObjectId(classId)) throw badRequest("A valid class is required");
      if (!isObjectId(subjectId)) throw badRequest("A valid subject is required");

      const [teacher, klass, subject] = await Promise.all([
        prisma.teacher.findUnique({ where: { id: teacherId }, select: { id: true } }),
        prisma.class.findUnique({ where: { id: classId }, select: { id: true } }),
        prisma.subject.findUnique({ where: { id: subjectId }, select: { id: true } }),
      ]);
      if (!teacher) throw badRequest("Teacher does not exist");
      if (!klass) throw badRequest("Class does not exist");
      if (!subject) throw badRequest("Subject does not exist");

      if (p.status !== undefined) {
        const status = String(p.status);
        if (!["active", "inactive"].includes(status)) {
          throw badRequest("Invalid assignment status");
        }
        p.status = status;
      }
    },
  },
});

export const teachingScopeRouter = Router();
teachingScopeRouter.get(
  "/teacher/:teacherId",
  asyncHandler(async (req, res) => {
    const { teacherScope } = await import("../../lib/teaching");
    const scope = await teacherScope(req.params.teacherId);
    res.json({ success: true, data: scope });
  })
);
teachingScopeRouter.get(
  "/teacher/:teacherId/my-scope",
  asyncHandler(async (req, res) => {
    const uid = req.user?.id;
    if (!uid) throw forbidden("Authentication required");
    if (req.user?.role === "teacher" && uid !== req.params.teacherId) {
      throw forbidden("You cannot view another teacher's scope");
    }
    if (req.user?.role !== "teacher") {
      assertRole(req, ADMIN_ROLES);
    }
    const { teacherScope } = await import("../../lib/teaching");
    const scope = await teacherScope(req.params.teacherId);
    res.json({ success: true, data: scope });
  })
);
