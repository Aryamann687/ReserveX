import Booking from "../models/Booking.js";
import Resource from "../models/Resource.js";
import AppError from "../utils/AppError.js";
import { getDaySlots } from "./availabilityService.js";
import {
  DEFAULT_TIMEZONE,
  buildSlotKeys,
  toLocalDateString,
  zonedToUtc,
} from "../utils/time.js";
import { MAX_SLOTS_PER_BOOKING } from "../models/Booking.js";

const CONFLICT_MESSAGE =
  "One or more selected slots are already booked. Please choose different slots.";

// Slot keys of all confirmed bookings overlapping the given local date
const getBookedKeysForDay = async (resource, dateStr) => {
  const timezone = resource.timezone || DEFAULT_TIMEZONE;
  const dayStart = zonedToUtc(dateStr, 0, timezone);
  const dayEnd = zonedToUtc(dateStr, 24 * 60, timezone);

  const bookings = await Booking.find({
    resource: resource._id,
    status: "confirmed",
    startTime: { $lt: dayEnd },
    endTime: { $gt: dayStart },
  }).select("slotKeys");

  return new Set(bookings.flatMap((b) => b.slotKeys));
};

export const getResourceSlots = async (resource, dateStr) => {
  const bookedKeys = await getBookedKeysForDay(resource, dateStr);
  return getDaySlots(resource, dateStr, { bookedKeys });
};

export const createBooking = async (user, { resource: resourceId, start, end, purpose }) => {
  const resource = await Resource.findById(resourceId);
  if (!resource) throw new AppError("Resource not found", 404);
  if (!resource.isActive) {
    throw new AppError("This resource is not available for booking", 400);
  }

  const timezone = resource.timezone || DEFAULT_TIMEZONE;
  const date = toLocalDateString(start, timezone);
  const lastInstant = new Date(end.getTime() - 1);

  if (toLocalDateString(lastInstant, timezone) !== date) {
    throw new AppError("A booking must be within a single calendar day", 400);
  }

  const slotKeys = buildSlotKeys(resource._id.toString(), start, end);
  if (slotKeys.length === 0 || slotKeys.length > MAX_SLOTS_PER_BOOKING) {
    throw new AppError(
      `A booking must cover between 1 and ${MAX_SLOTS_PER_BOOKING} slots (30 minutes each)`,
      400
    );
  }

  // Friendly pre-check. The unique index below is the actual guarantee.
  const existing = await Booking.find({
    status: "confirmed",
    slotKeys: { $in: slotKeys },
  }).select("slotKeys");
  const bookedKeys = new Set(existing.flatMap((b) => b.slotKeys));

  const day = getDaySlots(resource, date, { bookedKeys });
  const slotsByStart = new Map(day.slots.map((s) => [s.start, s]));

  for (let t = start.getTime(); t < end.getTime(); t += 30 * 60 * 1000) {
    const slot = slotsByStart.get(new Date(t).toISOString());
    if (!slot) {
      throw new AppError(
        day.reason ||
          "Selected time is outside the resource's available hours or not aligned to 30-minute slots",
        400
      );
    }
    if (slot.status === "past") {
      throw new AppError("Cannot book a time in the past", 400);
    }
    if (slot.status === "booked") {
      throw new AppError(CONFLICT_MESSAGE, 409);
    }
  }

  try {
    return await Booking.create({
      user: user._id,
      resource: resource._id,
      date,
      startTime: start,
      endTime: end,
      purpose,
      status: "confirmed",
      slotKeys,
    });
  } catch (error) {
    // Lost a race with a simultaneous request: the unique index rejected it
    if (error.code === 11000) {
      throw new AppError(CONFLICT_MESSAGE, 409);
    }
    throw error;
  }
};

export const cancelBooking = async (bookingId, user) => {
  const booking = await Booking.findById(bookingId);

  const isOwner = booking && booking.user.toString() === user._id.toString();
  if (!booking || (!isOwner && user.role !== "admin")) {
    throw new AppError("Booking not found", 404);
  }

  if (booking.status === "cancelled") {
    throw new AppError("Booking is already cancelled", 400);
  }
  if (booking.startTime <= new Date()) {
    throw new AppError("Bookings that have already started cannot be cancelled", 400);
  }

  // Conditional update: only one concurrent cancel can succeed
  const cancelled = await Booking.findOneAndUpdate(
    { _id: booking._id, status: "confirmed" },
    { status: "cancelled", cancelledAt: new Date(), cancelledBy: user._id },
    { returnDocument: "after" }
  );

  if (!cancelled) {
    throw new AppError("Booking is already cancelled", 400);
  }
  return cancelled;
};