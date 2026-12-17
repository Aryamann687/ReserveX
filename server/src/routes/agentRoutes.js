import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import { chatSchema } from "../validators/agentValidators.js";
import { runAssistant } from "../services/agentService.js";

const agentLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "You are sending messages too quickly. Please wait a few minutes.",
    });
  },
});

const router = Router();

router.post(
  "/chat",
  protect,
  agentLimiter,
  validate(chatSchema),
  asyncHandler(async (req, res) => {
    const result = await runAssistant({ messages: req.body.messages });
    res.json({ success: true, ...result });
  })
);

export default router;