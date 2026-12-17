import Booking from "../models/Booking.js";
import Resource from "../models/Resource.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  createBooking,
  cancelBooking,
  getResourceSlots,
} from "../services/bookingService.js";

const RESOURCE_FIELDS = "name category location capacity imageUrl timezone";

export const getSlots = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.validated.params.id);

  if (!resource || (!resource.isActive && req.user?.role !== "admin")) {
    throw new AppError("Resource not found", 404);
  }

  const result = await getResourceSlots(resource, req.validated.query.date);

  res.json({
    success: true,
    resource: { _id: resource._id, name: resource.name },
    ...result,
  });
});

export const createBookingHandler = asyncHandler(async (req, res) => {
  const booking = await createBooking(req.user, req.body);
  await booking.populate("resource", RESOURCE_FIELDS);

  res.status(201).json({ success: true, booking });
});

export const getMyBookings = asyncHandler(async (req, res) => {
  const { status, upcoming, page, limit } = req.validated.query;

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (upcoming === true) filter.startTime = { $gte: new Date() };
  if (upcoming === false) filter.startTime = { $lt: new Date() };

  const sort = upcoming === true ? { startTime: 1 } : { startTime: -1 };

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("resource", RESOURCE_FIELDS),
    Booking.countDocuments(filter),
  ]);

  res.json({
    success: true,
    bookings,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.validated.params.id)
    .populate("resource", RESOURCE_FIELDS)
    .populate("user", "name email");

  // Read the owner id defensively: an orphaned booking (user document missing)
  // must not crash this handler. It simply counts as "not the owner".
  const ownerId = booking?.user?._id?.toString();
  const isOwner = Boolean(ownerId) && ownerId === req.user._id.toString();

  if (!booking || (!isOwner && req.user.role !== "admin")) {
    throw new AppError("Booking not found", 404);
  }

  res.json({ success: true, booking });
});

export const cancelBookingHandler = asyncHandler(async (req, res) => {
  const booking = await cancelBooking(req.validated.params.id, req.user);
  await booking.populate("resource", RESOURCE_FIELDS);

  res.json({ success: true, message: "Booking cancelled", booking });
});