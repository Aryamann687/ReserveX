export const TZ = "Asia/Kolkata";

export const CATEGORY_LABELS = {
  "meeting-room": "Meeting room",
  laboratory: "Laboratory",
  equipment: "Equipment",
  other: "Other",
};

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Today's calendar date (YYYY-MM-DD) in the given timezone
export const todayString = (tz = TZ) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export const formatDate = (iso, tz = TZ) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

export const formatTime = (iso, tz = TZ) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));

export const formatRange = (start, end, tz = TZ) =>
  `${formatDate(start, tz)}, ${formatTime(start, tz)} - ${formatTime(end, tz)}`;

// Formats a plain "YYYY-MM-DD" string without timezone shifts
export const formatDateString = (dateStr) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${dateStr}T00:00:00Z`));