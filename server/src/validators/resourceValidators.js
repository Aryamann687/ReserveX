import { z } from "zod";
import { CATEGORIES } from "../models/Resource.js";

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// Rejects impossible dates such as 2026-02-31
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

const timeString = z.string().regex(TIME_REGEX, "Time must be HH:mm");

const availabilityWindow = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: timeString,
    endTime: timeString,
  })
  .strict()
  .refine(
    (w) => toMinutes(w.startTime) % 30 === 0 && toMinutes(w.endTime) % 30 === 0,
    "Times must be on 30-minute boundaries"
  )
  .refine(
    (w) => toMinutes(w.endTime) > toMinutes(w.startTime),
    "endTime must be after startTime"
  );

const blackoutDate = z
  .object({
    date: dateString,
    reason: z.string().trim().max(200).optional(),
  })
  .strict();

const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Must be a valid http(s) URL");

const resourceBase = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    description: z.string().trim().max(1000).optional(),
    category: z.enum(CATEGORIES, { message: "Invalid category" }),
    location: z.string().trim().min(1, "Location is required").max(150),
    capacity: z
      .number({ message: "Capacity must be a number" })
      .int("Capacity must be a whole number")
      .min(1)
      .max(10000),
    imageUrl: imageUrl.optional(),
    isActive: z.boolean().optional(),
    weeklyAvailability: z.array(availabilityWindow).max(50).optional(),
    blackoutDates: z.array(blackoutDate).max(366).optional(),
  })
  .strict();

export const createResourceSchema = resourceBase;

export const updateResourceSchema = resourceBase
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, "No fields provided to update");

export const listResourcesQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    category: z.enum(CATEGORIES).optional(),
    location: z.string().trim().max(150).optional(),
    minCapacity: z.coerce.number().int().min(1).max(10000).optional(),
    isActive: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict();

export const slotsQuerySchema = z
  .object({
    date: dateString,
  })
  .strict();

export const idParamSchema = z
  .object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id"),
  })
  .strict();