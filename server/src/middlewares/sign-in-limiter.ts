import type { RequestHandler } from "express";
// Bounded process-local login throttle. Proxy headers are deliberately untrusted.
const attempts = new Map<string, { count: number; until: number }>();
const windowMs = 15 * 60 * 1000;
export const signInLimiter: RequestHandler = (req, res, next) => {
  const now = Date.now();
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  const key = req.ip || "unknown";
  let entry = attempts.get(key);
  if (!entry) {
    if (attempts.size >= 10000) { res.status(503).json({ success: false, message: "Please try again later" }); return; }
    entry = { count: 0, until: now + windowMs }; attempts.set(key, entry);
  }
  if (entry.count >= 30) {
    res.setHeader("Retry-After", Math.ceil((entry.until - now) / 1000));
    res.status(429).json({ success: false, message: "Too many sign-in attempts. Please try again later." }); return;
  }
  entry.count++;
  res.on("finish", () => { if (res.statusCode < 400) entry!.count = Math.max(0, entry!.count - 1); });
  next();
};
