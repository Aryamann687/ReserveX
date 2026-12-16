import { rateLimit } from "express-rate-limit";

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