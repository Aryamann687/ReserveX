export const SLOT_MINUTES = 30;
export const SLOT_MS = SLOT_MINUTES * 60 * 1000;
export const DEFAULT_TIMEZONE = "Asia/Kolkata";

const DATE_REGEX = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const isValidDateString = (value) => {
  const match = DATE_REGEX.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
};

export const hhmmToMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const minutesToHHmm = (minutes) => {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}:${m}`;
};

// Weekday (0 = Sunday) of a calendar date; independent of timezone
export const getDayOfWeek = (dateStr) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

// Offset (ms) of a timezone from UTC at a given instant
const getOffsetMs = (timeZone, utcMs) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));

  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second")
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
};

// Converts a local date ("YYYY-MM-DD") plus minutes-from-midnight in the
// given timezone to a UTC Date.
export const zonedToUtc = (
  dateStr,
  minutesFromMidnight,
  timeZone = DEFAULT_TIMEZONE
) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, minutesFromMidnight);
  const firstOffset = getOffsetMs(timeZone, guess);
  let utc = guess - firstOffset;
  const secondOffset = getOffsetMs(timeZone, utc);
  if (secondOffset !== firstOffset) utc = guess - secondOffset;
  return new Date(utc);
};

// Local calendar date ("YYYY-MM-DD") of a UTC instant in a timezone
export const toLocalDateString = (date, timeZone = DEFAULT_TIMEZONE) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

// Deterministic identifier of one physical 30-minute slot of one resource
export const buildSlotKey = (resourceId, slotStartUtc) =>
  `${resourceId}:${slotStartUtc.toISOString()}`;

// All slot keys covered by [startUtc, endUtc), de-duplicated
export const buildSlotKeys = (resourceId, startUtc, endUtc) => {
  const keys = new Set();
  for (let t = startUtc.getTime(); t < endUtc.getTime(); t += SLOT_MS) {
    keys.add(buildSlotKey(resourceId, new Date(t)));
  }
  return [...keys];
};