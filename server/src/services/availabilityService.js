import {
  SLOT_MINUTES,
  DEFAULT_TIMEZONE,
  hhmmToMinutes,
  minutesToHHmm,
  getDayOfWeek,
  zonedToUtc,
  buildSlotKey,
} from "../utils/time.js";

export const getDaySlots = (
  resource,
  dateStr,
  { bookedKeys = new Set(), now = new Date() } = {}
) => {
  const timezone = resource.timezone || DEFAULT_TIMEZONE;
  const base = { date: dateStr, timezone, slots: [] };

  if (!resource.isActive) {
    return { ...base, reason: "Resource is inactive" };
  }

  const blackout = (resource.blackoutDates || []).find(
    (b) => b.date === dateStr
  );
  if (blackout) {
    return {
      ...base,
      reason: blackout.reason
        ? `Unavailable: ${blackout.reason}`
        : "Unavailable on this date",
    };
  }

  const dayOfWeek = getDayOfWeek(dateStr);
  const windows = (resource.weeklyAvailability || [])
    .filter((w) => w.dayOfWeek === dayOfWeek)
    .sort((a, b) => hhmmToMinutes(a.startTime) - hhmmToMinutes(b.startTime));

  if (windows.length === 0) {
    return { ...base, reason: "Resource is not available on this day" };
  }

  const resourceId = resource._id.toString();
  const slots = [];

  for (const window of windows) {
    const windowEnd = hhmmToMinutes(window.endTime);
    for (
      let minute = hhmmToMinutes(window.startTime);
      minute + SLOT_MINUTES <= windowEnd;
      minute += SLOT_MINUTES
    ) {
      const start = zonedToUtc(dateStr, minute, timezone);
      const end = zonedToUtc(dateStr, minute + SLOT_MINUTES, timezone);
      const key = buildSlotKey(resourceId, start);

      let status = "available";
      if (start <= now) status = "past";
      else if (bookedKeys.has(key)) status = "booked";

      slots.push({
        startTime: minutesToHHmm(minute),
        endTime: minutesToHHmm(minute + SLOT_MINUTES),
        start: start.toISOString(),
        end: end.toISOString(),
        status,
      });
    }
  }

  return { ...base, slots };
};