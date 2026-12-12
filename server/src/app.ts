import path from "path";
import { prisma } from "./config/prisma";
import { asyncHandler } from "./lib/async-handler";
import { signInLimiter } from "./middlewares/sign-in-limiter";
import cors from "cors";
import express, { Router } from "express";
import morgan from "morgan";

import config from "./config/env";
import { requireAuth, requireRole } from "./middlewares/auth.middleware";
import {
  errorHandler,
  notFoundHandler,
} from "./middlewares/error.middleware";

import { me, signIn } from "./modules/auth/auth.routes";
import { analytics } from "./modules/analytics/analytics.routes";
import { uploadRouter } from "./modules/upload/upload.routes";
import {
  adminsRouter,
  parentsRouter,
  studentsRouter,
  teachersRouter,
  driversRouter,
} from "./modules/users/users.routes";
import { usersRouter } from "./modules/users/users.router";
import { aiRouter } from "./modules/ai/ai.routes";
import { teachingAssignmentsRouter, teachingScopeRouter } from "./modules/people/teaching.routes";
import { conversationsRouter } from "./modules/chat/chat.routes";import {
  assignmentsRouter,
  classesRouter,
  examsRouter,
  lessonsRouter,
  roomsRouter,
  subjectsRouter,
  studentDashboardRouter,
} from "./modules/academic/academic.routes";
import { academicBrowseRouter } from "./modules/academic/academic-browse.routes";
import { timetablesRouter } from "./modules/academic/timetables.routes";
import {
  announcementsRouter,
  attendancesRouter,
  eventsRouter,
  resultsRouter,
} from "./modules/records/records.routes";
import {
  busesRouter,
  routesRouter,
  routeStopsRouter,
  busAssignmentsRouter,
  busLocationRouter,
  transportCustomRouter,
  busAdminRouter,
  fuelRouter,
  incidentsRouter,
  maintenanceRouter,
  reportsRouter,
  tripsAdminRouter,
  tripsRouter,
} from "./modules/transportation/transportation.routes";

export const createApp = () => {
  const app = express();

  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "same-origin");
    next();
  });
  // Axios considers 304 outside its default successful status range, and
  // authenticated API documents must not be reused from a browser cache.
  // Sending ordinary 200 JSON responses avoids failed reload/retry loops.
  app.disable("etag");
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

  app.use(
    cors({
      origin: config.clientOrigins.length
        ? config.clientOrigins
        : true, // `true` reflects any origin — convenient while developing
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    })
  );

  // Uploaded avatars / subject covers
  app.use(
    "/uploads",
    express.static(path.join(__dirname, "..", "uploads"), {
      dotfiles: "deny",
      setHeaders: (res) => {
        res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
        res.setHeader("Content-Disposition", "attachment");
      },
    })
  );

  const api = Router();
  api.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  api.get("/health", (_req, res) => {
    res.json({
      success: true,
      name: config.name,
      status: "up",
      time: new Date().toISOString(),
    });
  });

  api.get("/ready", asyncHandler(async (_req, res) => {
    await prisma.$runCommandRaw({ ping: 1 });
    res.json({ success: true, database: "ready" });
  }));

  // --- public ------------------------------------------------------------
  api.post("/auth/sign-in", signInLimiter, signIn);

  // --- everything below needs a valid token -------------------------------
  api.use(requireAuth);

  api.get("/auth/me", me);
  api.get("/analytics", analytics);
  api.use("/upload", uploadRouter);

  api.use("/admins", adminsRouter);
  api.use("/teachers", teachersRouter);
  api.use("/students", studentsRouter);
  api.use("/parents", parentsRouter);
  api.use("/drivers", driversRouter);
  api.use("/teaching-assignments", teachingAssignmentsRouter);
  api.use("/teaching-scope", teachingScopeRouter);

  api.use("/users", usersRouter);
  api.use("/ai", aiRouter);
  api.use("/conversations", conversationsRouter);

  // Scoped + telemetry endpoints FIRST: they own `/buses/:id/track` and the
  // driver GPS routes, which must not fall into the admin-only CRUD guard
  // below (the guard applies to unmatched paths only).
  api.use("/", transportCustomRouter);

  // Raw transportation CRUD is an administration surface: current bus
  // coordinates, GPS history and student assignments must never be readable
  // by arbitrary signed-in roles. Everyone else goes through the scoped
  // endpoints above (`/admin/fleet`, `/parent/fleet`, `/driver/bus`,
  // `/buses/:id/track`), which filter by role before returning anything.
  const fleetAdmins = requireRole("admin", "super-admin");

  // Advanced administration routers: workflow endpoints (tripsAdminRouter)
  // and safe-delete overrides (busAdminRouter) are mounted BEFORE their
  // generic CRUD counterparts so they win the route match.
  api.use("/maintenance", fleetAdmins, maintenanceRouter);
  api.use("/trips", fleetAdmins, tripsAdminRouter);
  api.use("/trips", fleetAdmins, tripsRouter);
  api.use("/fuel", fleetAdmins, fuelRouter);
  api.use("/incidents", fleetAdmins, incidentsRouter);
  api.use("/reports", fleetAdmins, reportsRouter);
  api.use("/buses", fleetAdmins, busAdminRouter);
  api.use("/buses", fleetAdmins, busesRouter);
  api.use("/routes", fleetAdmins, routesRouter);
  api.use("/route-stops", fleetAdmins, routeStopsRouter);
  api.use("/bus-assignments", fleetAdmins, busAssignmentsRouter);
  api.use("/bus-locations", fleetAdmins, busLocationRouter);

  api.use("/academic", academicBrowseRouter);
  api.use("/timetables", timetablesRouter);
  api.use("/classes", classesRouter);
  api.use("/rooms", roomsRouter);
  api.use("/subjects", subjectsRouter);
  api.use("/lessons", lessonsRouter);
  api.use("/exams", examsRouter);
  api.use("/assignments", assignmentsRouter);
  api.use("/student", studentDashboardRouter);

  api.use("/results", resultsRouter);
  api.use("/attendances", attendancesRouter);
  api.use("/announcements", announcementsRouter);
  api.use("/events", eventsRouter);

  app.use("/api", api);

  if (process.env.NODE_ENV === "production") {
    const clientDir = path.resolve(__dirname, "../../client/dist");
    app.use(express.static(clientDir, { index: false }));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) return next();
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(clientDir, "index.html"));
    });
  }
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

export default createApp;
