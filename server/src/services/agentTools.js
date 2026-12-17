import { z } from "zod";
import Resource, { CATEGORIES } from "../models/Resource.js";
import { getResourceSlots } from "./bookingService.js";
import { isValidDateString, hhmmToMinutes } from "../utils/time.js";

const escapeRegex = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const toolDefinitions = [
  {
    type: "function",
    function: {
      name: "search_resources",
      description:
        "Search active bookable resources. Prefer the category and minCapacity filters. 'keyword' matches names and descriptions only, so use it sparingly. Returns up to 8 resources with their ids.",
      parameters: {
        type: "object",
        properties: {
          category: { type: "string", enum: CATEGORIES },
          minCapacity: { type: "integer", minimum: 1 },
          location: { type: "string", description: "City, building or floor text" },
          keyword: { type: "string" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_availability",
      description:
        "Get the real open 30-minute slots of one resource on one date, merged into time ranges (Asia/Kolkata local time). Optionally restrict to a time window with from/to.",
      parameters: {
        type: "object",
        properties: {
          resourceId: { type: "string", description: "Resource id from search_resources" },
          date: { type: "string", description: "YYYY-MM-DD" },
          from: { type: "string", description: "Earliest start, HH:mm (optional)" },
          to: { type: "string", description: "Latest end, HH:mm (optional)" },
        },
        required: ["resourceId", "date"],
        additionalProperties: false,
      },
    },
  },
];

const searchArgs = z.object({
  category: z.enum(CATEGORIES).optional(),
  minCapacity: z.coerce.number().int().min(1).max(10000).optional(),
  location: z.string().trim().max(100).optional(),
  keyword: z.string().trim().max(100).optional(),
});

const availabilityArgs = z.object({
  resourceId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid resourceId"),
  date: z.string().refine(isValidDateString, "date must be a valid YYYY-MM-DD"),
  from: z.string().regex(HHMM).optional(),
  to: z.string().regex(HHMM).optional(),
});

const clean = (obj) =>
  Object.fromEntries(
    Object.entries(obj || {}).filter(([, v]) => v !== null && v !== "")
  );

const mergeRanges = (slots) => {
  const ranges = [];
  for (const slot of slots) {
    const last = ranges[ranges.length - 1];
    if (last && last.endTime === slot.startTime) last.endTime = slot.endTime;
    else ranges.push({ startTime: slot.startTime, endTime: slot.endTime });
  }
  return ranges;
};

const searchResources = async (rawArgs) => {
  const args = searchArgs.parse(clean(rawArgs));
  const filter = { isActive: true };

  if (args.category) filter.category = args.category;
  if (args.minCapacity) filter.capacity = { $gte: args.minCapacity };
  if (args.location) filter.location = new RegExp(escapeRegex(args.location), "i");
  if (args.keyword) {
    const pattern = new RegExp(escapeRegex(args.keyword), "i");
    filter.$or = [{ name: pattern }, { description: pattern }];
  }

  const resources = await Resource.find(filter).sort({ capacity: 1 }).limit(8);

  return {
    count: resources.length,
    resources: resources.map((r) => ({
      id: r._id.toString(),
      name: r.name,
      category: r.category,
      location: r.location,
      capacity: r.capacity,
      description: (r.description || "").slice(0, 160),
    })),
  };
};

const getAvailability = async (rawArgs, ctx) => {
  const args = availabilityArgs.parse(clean(rawArgs));
  const resource = await Resource.findById(args.resourceId);

  if (!resource || !resource.isActive) {
    return { error: "Resource not found or inactive" };
  }

  const day = await getResourceSlots(resource, args.date);
  const fromMin = args.from ? hhmmToMinutes(args.from) : 0;
  const toMin = args.to ? hhmmToMinutes(args.to) : 24 * 60;

  const open = day.slots.filter(
    (s) =>
      s.status === "available" &&
      hhmmToMinutes(s.startTime) >= fromMin &&
      hhmmToMinutes(s.endTime) <= toMin
  );
  const availableRanges = mergeRanges(open);

  if (availableRanges.length > 0) {
    ctx.suggestions.set(`${args.resourceId}:${args.date}`, {
      resourceId: args.resourceId,
      name: resource.name,
      category: resource.category,
      location: resource.location,
      capacity: resource.capacity,
      date: args.date,
      availableRanges: availableRanges.slice(0, 6),
    });
  }

  return {
    resource: { id: args.resourceId, name: resource.name },
    date: args.date,
    availableRanges,
    ...(day.reason ? { note: day.reason } : {}),
    ...(availableRanges.length === 0 && !day.reason
      ? { note: "No open slots in the requested window" }
      : {}),
  };
};

export const executeTool = async (name, rawArgs, ctx) => {
  let args = rawArgs;
  if (typeof rawArgs === "string") {
    try {
      args = JSON.parse(rawArgs || "{}");
    } catch {
      return { error: "Tool arguments were not valid JSON" };
    }
  }

  try {
    if (name === "search_resources") return await searchResources(args);
    if (name === "get_availability") return await getAvailability(args, ctx);
    return { error: `Unknown tool: ${name}` };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        error: "Invalid arguments",
        details: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      };
    }
    console.error("Agent tool failed:", name, error.message);
    return { error: "Tool failed" };
  }
};