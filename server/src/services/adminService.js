import Resource from "../models/Resource.js";
import Booking from "../models/Booking.js";
import {
  DEFAULT_TIMEZONE,
  getDayOfWeek,
  hhmmToMinutes,
  toLocalDateString,
} from "../utils/time.js";

const addDays = (dateStr, n) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

const listDates = (from, to) => {
  const dates = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  return dates;
};

export const resolveRange = ({ from, to } = {}) => {
  const end = to || toLocalDateString(new Date(), DEFAULT_TIMEZONE);
  const start = from || addDays(end, -29);
  return { from: start, to: end };
};

export const getDashboardStats = async () => {
  const [
    totalResources,
    activeResources,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    recentBookings,
  ] = await Promise.all([
    Resource.countDocuments(),
    Resource.countDocuments({ isActive: true }),
    Booking.countDocuments(),
    Booking.countDocuments({ status: "confirmed" }),
    Booking.countDocuments({ status: "cancelled" }),
    Booking.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("resource", "name category location")
      .populate("user", "name email"),
  ]);

  return {
    totalResources,
    activeResources,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    recentBookings,
  };
};

export const getUtilizationReport = async (query = {}) => {
  const { from, to } = resolveRange(query);
  const dates = listDates(from, to);

  const [resources, bookedStats] = await Promise.all([
    Resource.find().select(
      "name category location isActive weeklyAvailability blackoutDates"
    ),
    Booking.aggregate([
      {
        $match: {
          status: "confirmed",
          date: { $gte: from, $lte: to },
        },
      },
      {
        $group: {
          _id: "$resource",
          bookings: { $sum: 1 },
          bookedMs: { $sum: { $subtract: ["$endTime", "$startTime"] } },
        },
      },
    ]),
  ]);

  const statsById = new Map(bookedStats.map((s) => [s._id.toString(), s]));

  const rows = resources.map((resource) => {
    const blackout = new Set(resource.blackoutDates.map((b) => b.date));
    let availableMinutes = 0;

    for (const date of dates) {
      if (blackout.has(date)) continue;
      const dow = getDayOfWeek(date);
      for (const w of resource.weeklyAvailability) {
        if (w.dayOfWeek === dow) {
          availableMinutes += hhmmToMinutes(w.endTime) - hhmmToMinutes(w.startTime);
        }
      }
    }

    const stats = statsById.get(resource._id.toString());
    const bookedMinutes = stats ? Math.round(stats.bookedMs / 60000) : 0;

    return {
      resource: {
        _id: resource._id,
        name: resource.name,
        category: resource.category,
        location: resource.location,
        isActive: resource.isActive,
      },
      confirmedBookings: stats ? stats.bookings : 0,
      bookedMinutes,
      availableMinutes,
      utilizationPercent:
        availableMinutes > 0
          ? Math.round((bookedMinutes / availableMinutes) * 1000) / 10
          : 0,
    };
  });

  rows.sort((a, b) => b.utilizationPercent - a.utilizationPercent);

  const totalBooked = rows.reduce((sum, r) => sum + r.bookedMinutes, 0);
  const totalAvailable = rows.reduce((sum, r) => sum + r.availableMinutes, 0);

  return {
    from,
    to,
    overall: {
      bookedMinutes: totalBooked,
      availableMinutes: totalAvailable,
      utilizationPercent:
        totalAvailable > 0
          ? Math.round((totalBooked / totalAvailable) * 1000) / 10
          : 0,
    },
    resources: rows,
  };
};