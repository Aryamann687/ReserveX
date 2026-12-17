import { Router } from "express";
import {
  getStats,
  getAllBookings,
  getUtilization,
} from "../controllers/adminController.js";
import { protect, authorize } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import {
  adminBookingsQuerySchema,
  utilizationQuerySchema,
} from "../validators/bookingValidators.js";

const router = Router();

router.use(protect, authorize("admin"));

router.get("/stats", getStats);
router.get("/bookings", validate(adminBookingsQuerySchema, "query"), getAllBookings);
router.get(
  "/reports/utilization",
  validate(utilizationQuerySchema, "query"),
  getUtilization
);

export default router;