import type { Request, Response, NextFunction } from "express";
import { prisma } from "../../config/prisma";
import { badRequest, forbidden, notFound } from "../../lib/errors";
import { emitBusLocation, emitBusStatus } from "../../sockets";
import { resolveDriverBusId } from "./fleet";
import { parseGpsFix } from "./gps";

/**
 * POST /api/buses/:id/location
 *
 * Driver GPS ingestion. The bus id comes from the URL and MUST belong to the
 * authenticated driver — a driver can never write another vehicle's position.
 * On success the current state row is updated, the historical point appended,
 * and `bus:location` is emitted to authorized subscribers only.
 */
export const updateDriverLocation = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = (req as any).user;
    if (!user || user.role !== "driver") {
      throw forbidden("Only drivers can update a bus location");
    }

    const busId = String(req.params.id || "");
    if (!busId) throw badRequest("Missing bus id");

    const { latitude, longitude, speed, heading, accuracy, recordedAt } = parseGpsFix(req.body || {});

    const driver = await prisma.driver.findUnique({
      where: { id: user.id },
      select: { id: true, busId: true },
    });
    if (!driver) throw notFound("Driver not found");

    const bus = await prisma.bus.findUnique({ where: { id: busId } });
    if (!bus) throw notFound("Bus not found");

    // Authorization: this driver must be assigned to THIS bus.
    const assignedBusId = await resolveDriverBusId(driver.id);
    if (assignedBusId !== busId) {
      throw forbidden("You are not assigned to this bus");
    }

    if (bus.lastLocationAt && recordedAt <= bus.lastLocationAt) {
      throw badRequest("GPS fix must be newer than the last location");
    }

    // A live GPS fix from the assigned driver means the vehicle is being
    // tracked, so any non-RUNNING state flips to RUNNING — the map never
    // shows a "stopped" bus that is actively reporting movement.
    const status = "RUNNING";

    await prisma.bus.update({
      where: { id: busId },
      data: {
        currentLatitude: Number(latitude),
        currentLongitude: Number(longitude),
        currentSpeed: speed,
        heading,
        lastLocationAt: recordedAt,
        status,
      },
    });

    // Historical trail lives in its own collection — the map renders from the
    // current-state row above, never from this table.
    await prisma.busLocation.create({
      data: {
        busId,
        latitude: Number(latitude),
        longitude: Number(longitude),
        speed,
        heading,
        accuracy,
        recordedAt,
      },
    });

    const timestamp = recordedAt.toISOString();

    emitBusLocation({
      busId,
      latitude: Number(latitude),
      longitude: Number(longitude),
      speed,
      heading,
      accuracy,
      status,
      timestamp,
    });

    if (status !== bus.status) {
      emitBusStatus({ busId, status, lastLocationAt: timestamp, timestamp });
    }

    res.json({ success: true, data: { busId, status, lastLocationAt: timestamp } });
  } catch (e) {
    next(e);
  }
};

/** POST /api/buses/:id/start-trip */
export const startTrip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    if (!user || user.role !== "driver") throw forbidden("Only drivers");

    const busId = String(req.params.id || "");
    const driver = await prisma.driver.findUnique({
      where: { id: user.id },
      select: { id: true },
    });
    if (!driver) throw notFound("Driver not found");

    const assignedBusId = await resolveDriverBusId(driver.id);
    if (!assignedBusId) throw notFound("No assigned bus");
    if (assignedBusId !== busId) throw forbidden("You are not assigned to this bus");

    const now = new Date();
    const bus = await prisma.bus.update({
      where: { id: busId },
      data: { status: "RUNNING" },
    });

    const timestamp = now.toISOString();
    emitBusStatus({ busId, status: bus.status, lastLocationAt: bus.lastLocationAt?.toISOString() ?? null, timestamp });

    res.json({ success: true, data: bus });
  } catch (e) {
    next(e);
  }
};

/** POST /api/buses/:id/stop-trip */
export const stopTrip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    if (!user || user.role !== "driver") throw forbidden("Only drivers");

    const busId = String(req.params.id || "");
    const driver = await prisma.driver.findUnique({
      where: { id: user.id },
      select: { id: true },
    });
    if (!driver) throw notFound("Driver not found");

    const assignedBusId = await resolveDriverBusId(driver.id);
    if (!assignedBusId) throw notFound("No assigned bus");
    if (assignedBusId !== busId) throw forbidden("You are not assigned to this bus");

    const now = new Date();
    const bus = await prisma.bus.update({
      where: { id: busId },
      data: { status: "STOPPED", currentSpeed: 0 },
    });

    const timestamp = now.toISOString();
    emitBusStatus({ busId, status: bus.status, lastLocationAt: bus.lastLocationAt?.toISOString() ?? null, timestamp });

    res.json({ success: true, data: bus });
  } catch (e) {
    next(e);
  }
};
