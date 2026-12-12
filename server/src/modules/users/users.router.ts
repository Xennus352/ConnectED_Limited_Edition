import { stripSecrets } from "../../lib/serialize";
import { RequestHandler, Router } from "express";

import { prisma } from "../../config/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { badRequest, forbidden, notFound } from "../../lib/errors";
import { isObjectId } from "../../lib/query";
import { mapDoc } from "../../lib/serialize";
import {
  LocatedUser,
  USER_DELEGATES,
  USER_MODELS,
  findUserById,
  findUsersByIds,
  locatedToPublic,
  searchUsers,
} from "../../lib/users";
import { emitToUser } from "../../sockets";

/**
 * Routes served under `/api/users` (behind `requireAuth`):
 *
 * - GET    /api/users/banned | /suspended        suspended users (admins)
 * - PUT    /api/users/:id/ban | /suspend         suspend a user with optional reason (admins)
 * - PUT    /api/users/:id/unban | /unsuspend     reinstate a suspended user (admins)
 * - PUT    /api/users/:id/chat-block             restrict a user's messaging (admins)
 * - PUT    /api/users/:id/chat-unblock           restore a user's messaging (admins)
 * - GET    /api/users/blocks                     users blocked by the signed-in user (any role)
 * - POST   /api/users/blocks                     block a user (any role)
 * - DELETE /api/users/blocks/:targetId           unblock a user (any role)
 * - GET    /api/users/directory                  contact picker (any signed-in user)
 */
export const usersRouter = Router();

const isAdmin = (req: { user?: { role?: string } }): boolean =>
  req.user?.role === "admin" || req.user?.role === "super-admin";

const requireAdmin: RequestHandler = asyncHandler(async (req, _res, next) => {
  if (!isAdmin(req)) {
    throw forbidden("Only administrators can manage account suspensions and chat restrictions");
  }
  next();
});

// ---------------------------------------------------------------------------
// GET /api/users/banned  |  GET /api/users/suspended
// ---------------------------------------------------------------------------
const listSuspended: RequestHandler = asyncHandler(async (_req, res) => {
  const suspended: LocatedUser[] = [];

  for (const model of USER_MODELS) {
    const docs = await USER_DELEGATES[model].findMany({
      where: {
        OR: [{ isBanned: true }, { status: "suspended" }],
      },
      orderBy: { updatedAt: "desc" },
    });

    for (const doc of docs) suspended.push({ id: doc.id, model, doc });
  }

  res.json({
    success: true,
    data: suspended.map(locatedToPublic),
    meta: { total: suspended.length, skip: 0, limit: suspended.length, page: 1 },
  });
});

usersRouter.get("/banned", requireAdmin, listSuspended);
usersRouter.get("/suspended", requireAdmin, listSuspended);

// ---------------------------------------------------------------------------
// PUT /api/users/:id/ban | /suspend  &  /unban | /unsuspend
// ---------------------------------------------------------------------------
const setSuspension = (suspended: boolean): RequestHandler =>
  asyncHandler(async (req, res) => {
    const located = await findUserById(req.params.id);
    if (!located) throw notFound("User not found");

    if (suspended && located.id === req.user?.id) {
      throw badRequest("You cannot suspend your own account");
    }

    const reason =
      typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";

    const updated = await USER_DELEGATES[located.model].update({
      where: { id: located.id },
      data: suspended
        ? {
            isBanned: true,
            status: "suspended",
            suspendedReason: reason || "Account suspended by administrator",
            suspendedAt: new Date(),
          }
        : {
            isBanned: false,
            status: located.model === "Student" ? "enrolled" : "active",
            suspendedReason: "",
            suspendedAt: null,
          },
    });

    if (suspended) emitToUser(located.id, "user:banned", { userId: located.id });

    res.json({
      success: true,
      data: stripSecrets({ ...mapDoc(updated), model: located.model }),
    });
  });

usersRouter.put("/:id/ban", requireAdmin, setSuspension(true));
usersRouter.put("/:id/suspend", requireAdmin, setSuspension(true));
usersRouter.put("/:id/unban", requireAdmin, setSuspension(false));
usersRouter.put("/:id/unsuspend", requireAdmin, setSuspension(false));

// ---------------------------------------------------------------------------
// PUT /api/users/:id/chat-block  |  PUT /api/users/:id/chat-unblock (Admin)
// ---------------------------------------------------------------------------
const setChatBlock = (blocked: boolean): RequestHandler =>
  asyncHandler(async (req, res) => {
    const located = await findUserById(req.params.id);
    if (!located) throw notFound("User not found");

    const reason =
      typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";

    const updated = await USER_DELEGATES[located.model].update({
      where: { id: located.id },
      data: blocked
        ? {
            chatBlocked: true,
            chatBlockReason: reason || "Messaging privileges restricted by an administrator",
            chatBlockedAt: new Date(),
          }
        : {
            chatBlocked: false,
            chatBlockReason: "",
            chatBlockedAt: null,
          },
    });

    emitToUser(located.id, "user:chat-block", {
      userId: located.id,
      chatBlocked: blocked,
      reason: updated.chatBlockReason ?? "",
    });

    res.json({
      success: true,
      data: stripSecrets({ ...mapDoc(updated), model: located.model }),
    });
  });

usersRouter.put("/:id/chat-block", requireAdmin, setChatBlock(true));
usersRouter.put("/:id/chat-unblock", requireAdmin, setChatBlock(false));

// ---------------------------------------------------------------------------
// User-to-User Blocking (ALL signed-in roles)
// GET /api/users/blocks | POST /api/users/blocks | DELETE /api/users/blocks/:targetId
// ---------------------------------------------------------------------------
usersRouter.get(
  "/blocks",
  asyncHandler(async (req, res) => {
    const me = req.user?.id;
    if (!me) throw forbidden("Not authenticated");

    const blocks = await prisma.userBlock.findMany({
      where: { blockerId: me },
      orderBy: { createdAt: "desc" },
    });

    const targets = await findUsersByIds(blocks.map((b) => b.blockedId));

    const data = blocks
      .map((block) => {
        const located = targets.get(block.blockedId);
        if (!located) return null;
        return {
          _id: block.id,
          blockedId: block.blockedId,
          reason: block.reason ?? "",
          createdAt: block.createdAt,
          user: {
            _id: located.doc.id,
            fullName: located.doc.fullName,
            username: located.doc.username,
            profilePhoto: located.doc.profilePhoto ?? "",
            role: located.doc.role,
            model: located.model,
          },
        };
      })
      .filter(Boolean);

    res.json({
      success: true,
      data,
      meta: { total: data.length, skip: 0, limit: data.length, page: 1 },
    });
  })
);

usersRouter.post(
  "/blocks",
  asyncHandler(async (req, res) => {
    const me = req.user?.id;
    if (!me) throw forbidden("Not authenticated");

    const targetId = String(req.body?.targetUserId ?? "").trim();
    const reason =
      typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 240) : "";

    if (!isObjectId(targetId)) throw badRequest("Valid targetUserId is required");
    if (targetId === me) throw badRequest("You cannot block yourself");

    const target = await findUserById(targetId);
    if (!target) throw notFound("User not found");

    const record = await prisma.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId: me, blockedId: targetId } },
      update: { reason },
      create: { blockerId: me, blockedId: targetId, reason },
    });

    // Notify both users so any active chat view reflects the asymmetric block immediately.
    emitToUser(me, "user:blocks-updated", { blockerId: me, blockedId: targetId, blocked: true });
    emitToUser(targetId, "user:blocks-updated", { blockerId: me, blockedId: targetId, blocked: true });

    res.json({
      success: true,
      data: {
        _id: record.id,
        blockedId: record.blockedId,
        reason: record.reason,
        createdAt: record.createdAt,
        user: {
          _id: target.doc.id,
          fullName: target.doc.fullName,
          username: target.doc.username,
          profilePhoto: target.doc.profilePhoto ?? "",
          role: target.doc.role,
          model: target.model,
        },
      },
    });
  })
);

usersRouter.delete(
  "/blocks/:targetId",
  asyncHandler(async (req, res) => {
    const me = req.user?.id;
    if (!me) throw forbidden("Not authenticated");

    const targetId = String(req.params.targetId ?? "").trim();
    if (!isObjectId(targetId)) throw badRequest("Valid targetId is required");

    await prisma.userBlock.deleteMany({
      where: { blockerId: me, blockedId: targetId },
    });

    // Clear legacy conversation-level block if it was set by me
    await prisma.conversation.updateMany({
      where: {
        participantIds: { hasEvery: [me, targetId] },
        blockedById: me,
      },
      data: { blockedById: null },
    });

    emitToUser(me, "user:blocks-updated", { blockerId: me, blockedId: targetId, blocked: false });
    emitToUser(targetId, "user:blocks-updated", { blockerId: me, blockedId: targetId, blocked: false });

    res.json({ success: true, data: { targetId, unblocked: true } });
  })
);

// ---------------------------------------------------------------------------
// GET /api/users/directory?q=&limit=
// ---------------------------------------------------------------------------
usersRouter.get(
  "/directory",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    const rawLimit = Number(req.query.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.trunc(rawLimit) : 20;

    const found = await searchUsers({
      q,
      excludeId: req.user?.id,
      limit,
    });

    res.json({
      success: true,
      data: found.map((located) => ({
        _id: located.doc.id,
        fullName: located.doc.fullName,
        username: located.doc.username,
        profilePhoto: located.doc.profilePhoto ?? "",
        role: located.doc.role,
        model: located.model,
        isBanned: Boolean(located.doc.isBanned || located.doc.status === "suspended"),
        chatBlocked: Boolean(located.doc.chatBlocked),
      })),
      meta: { total: found.length, skip: 0, limit: limit, page: 1 },
    });
  })
);

export default usersRouter;
