import { badRequest } from "../../lib/errors";

/** Validate the raw payload before coercion (null/empty must never become 0). */
export const parseGpsFix = (body: Record<string, unknown>, now = new Date()) => {
  const number = (key: string, min: number, max: number, fallback?: number): number => {
    const value = body[key];
    if (value === undefined && fallback !== undefined) return fallback;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      throw badRequest(`Invalid ${key}`);
    }
    return value;
  };
  const latitude = number("latitude", -90, 90);
  const longitude = number("longitude", -180, 180);
  const speed = number("speed", 0, 400, 0);
  const heading = number("heading", 0, 360, 0) % 360;
  const accuracy = number("accuracy", 0, Number.MAX_VALUE, 0);
  let recordedAt = now;
  if (body.recordedAt !== undefined) {
    if (typeof body.recordedAt !== "string" || !body.recordedAt.trim()) {
      throw badRequest("Invalid GPS timestamp");
    }
    recordedAt = new Date(body.recordedAt);
    const age = now.getTime() - recordedAt.getTime();
    if (!Number.isFinite(age) || age > 30000 || age < -5000) {
      throw badRequest("GPS fix is too old or its timestamp is invalid");
    }
  }
  return { latitude, longitude, speed, heading, accuracy, recordedAt };
};
