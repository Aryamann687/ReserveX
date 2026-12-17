import Booking from "../models/Booking.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  getDashboardStats,
  getUtilizationReport,
} from "../services/adminService.js";

export const getStats = asyncHandler(async (_req, res) => {
  const stats = await getDashboardStats();
  res.json({ success: true, stats });
});

export const getAllBookings = asyncHandler(async (req, res) => {
  const { status, resource, user, from, to, page, limit } =
    req.validated.query;

  const filter = {};
  if (status) filter.status = status;
  if (resource) filter.resource = resource;
  if (user) filter.user = user;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort({ startTime: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("resource", "name category location")
      .populate("user", "name email"),
    Booking.countDocuments(filter),
  ]);

  res.json({
    success: true,
    bookings,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const getUtilization = asyncHandler(async (req, res) => {
  const report = await getUtilizationReport(req.validated.query);
  res.json({ success: true, report });
});