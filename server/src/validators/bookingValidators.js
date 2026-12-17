import { z } from "zod";
import { BOOKING_STATUSES } from "../models/Booking.js";

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const isRealDate = (value) => {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
};

const dateString = z
  .string()
  .regex(DATE_REGEX, "Date must be YYYY-MM-DD")
  .refine(isRealDate, "Invalid calendar date");

const objectId = (label) =>
  z.string().regex(OBJECT_ID, `Invalid ${label} id`);

const utcInstant = z
  .string()
  .datetime({ message: "Must be a UTC ISO timestamp, e.g. 2026-12-18T04:30:00.000Z" })
  .transform((value) => new Date(value));

const daysBetween = (from, to) =>
  (new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000;

export const createBookingSchema = z
  .object({
    resource: objectId("resource"),
    start: utcInstant,
    end: utcInstant,
    purpose: z
      .string({ required_error: "Purpose is required" })
      .trim()
      .min(3, "Purpose must be at least 3 characters")
      .max(300, "Purpose must be at most 300 characters"),
  })
  .strict()
  .refine((data) => data.end > data.start, {
    message: "end must be after start",
    path: ["end"],
  });

const paging = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

const dateRangeCheck = (data) =>
  !data.from || !data.to || data.from <= data.to;

export const myBookingsQuerySchema = z
  .object({
    status: z.enum(BOOKING_STATUSES).optional(),
    upcoming: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    ...paging,
  })
  .strict();

export const adminBookingsQuerySchema = z
  .object({
    status: z.enum(BOOKING_STATUSES).optional(),
    resource: objectId("resource").optional(),
    user: objectId("user").optional(),
    from: dateString.optional(),
    to: dateString.optional(),
    ...paging,
  })
  .strict()
  .refine(dateRangeCheck, { message: "from must not be after to", path: ["to"] });

export const utilizationQuerySchema = z
  .object({
    from: dateString.optional(),
    to: dateString.optional(),
  })
  .strict()
  .refine(dateRangeCheck, { message: "from must not be after to", path: ["to"] })
  .refine(
    (data) => !data.from || !data.to || daysBetween(data.from, data.to) <= 366,
    { message: "Date range cannot exceed 366 days", path: ["to"] }
  );