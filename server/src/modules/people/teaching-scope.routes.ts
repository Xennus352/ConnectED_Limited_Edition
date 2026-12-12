import { Router } from "express";

import { prisma } from "../../config/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { forbidden, notFound } from "../../lib/errors";
import { mapDoc } from "../../lib/serialize";
import { ADMIN_ROLES, assertRole } from "../../lib/authz";
import { teacherScope } from "../../lib/teaching";

export const teachingAssignmentsRouter = Router();

teachingAssignmentsRouter.get(
  "/teacher/:teacherId/scope",
  asyncHandler(async (req, res) => {
    assertRole(req, ADMIN_ROLES);
    const teacherId = req.params.teacherId;
    if (!teacherId) throw notFound("Teacher not found");
    const scope = await teacherScope(teacherId);
    res.json({ success: true, data: scope });
  })
);

teachingAssignmentsRouter.get(
  "/teacher/:teacherId/my-scope",
  asyncHandler(async (req, res) => {
    const uid = req.user?.id;
    if (!uid) throw forbidden("Authentication required");
    if (req.user?.role === "teacher" && uid !== req.params.teacherId) {
      throw forbidden("You cannot view another teacher's scope");
    }
    // admins/others? but UI might call for self; allow teacher/admin? keep simple
    if (req.user?.role !== "teacher") {
      assertRole(req, ADMIN_ROLES);
    }
    const scope = await teacherScope(req.params.teacherId);
    res.json({ success: true, data: scope });
  })
);

export default teachingAssignmentsRouter;
