import { Router } from "express";
import {
  createBookingHandler,
  getMyBookings,
  getBooking,
  cancelBookingHandler,
} from "../controllers/bookingController.js";
import { protect } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { bookingLimiter } from "../middleware/rateLimiter.js";
import {
  createBookingSchema,
  myBookingsQuerySchema,
} from "../validators/bookingValidators.js";
import { idParamSchema } from "../validators/resourceValidators.js";

const router = Router();

router.use(protect);

router.post(
  "/",
  bookingLimiter,
  validate(createBookingSchema),
  createBookingHandler
);
router.get("/mine", validate(myBookingsQuerySchema, "query"), getMyBookings);
router.get("/:id", validate(idParamSchema, "params"), getBooking);
router.patch(
  "/:id/cancel",
  validate(idParamSchema, "params"),
  cancelBookingHandler
);

export default router;