import { rateLimit, ipKeyGenerator } from "express-rate-limit";

const skipInTest = () => process.env.NODE_ENV === "test";

const buildHandler = (message) => (_req, res) => {
  res.status(429).json({ success: false, message });
};

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  handler: buildHandler(
    "Too many authentication attempts. Please try again in 15 minutes."
  ),
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  handler: buildHandler("Too many requests. Please try again later."),
});

// Per-user limit on booking creation (route must run `protect` first).
// Counts every attempt, including conflicts, to slow slot-hoarding scripts.
export const bookingLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user ? `user:${req.user._id.toString()}` : ipKeyGenerator(req.ip),
  handler: buildHandler(
    "Too many booking attempts. Please wait a few minutes and try again."
  ),
});