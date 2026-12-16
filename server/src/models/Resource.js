import mongoose from "mongoose";

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const CATEGORIES = ["meeting-room", "laboratory", "equipment", "other"];

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

const availabilityWindowSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number,
      required: [true, "dayOfWeek is required"],
      min: 0,
      max: 6,
    },
    startTime: {
      type: String,
      required: [true, "startTime is required"],
      match: [TIME_REGEX, "startTime must be HH:mm"],
    },
    endTime: {
      type: String,
      required: [true, "endTime is required"],
      match: [TIME_REGEX, "endTime must be HH:mm"],
    },
  },
  { _id: false }
);

const blackoutDateSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: [true, "Blackout date is required"],
      match: [DATE_REGEX, "Blackout date must be YYYY-MM-DD"],
    },
    reason: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const defaultWeeklyAvailability = () =>
  [1, 2, 3, 4, 5].map((dayOfWeek) => ({
    dayOfWeek,
    startTime: "09:00",
    endTime: "18:00",
  }));

const resourceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: { values: CATEGORIES, message: "Invalid category" },
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
      maxlength: 150,
    },
    capacity: {
      type: Number,
      required: [true, "Capacity is required"],
      min: [1, "Capacity must be at least 1"],
      max: [10000, "Capacity is too large"],
      validate: {
        validator: Number.isInteger,
        message: "Capacity must be a whole number",
      },
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
      validate: {
        validator: (v) => !v || /^https?:\/\/\S+$/i.test(v),
        message: "imageUrl must be a valid http(s) URL",
      },
    },
    isActive: { type: Boolean, default: true },
    timezone: { type: String, default: "Asia/Kolkata" },
    weeklyAvailability: {
      type: [availabilityWindowSchema],
      default: defaultWeeklyAvailability,
      validate: {
        validator(windows) {
          const byDay = {};
          for (const w of windows) {
            const start = toMinutes(w.startTime);
            const end = toMinutes(w.endTime);
            if (start % 30 !== 0 || end % 30 !== 0) return false;
            if (end <= start) return false;
            (byDay[w.dayOfWeek] ||= []).push([start, end]);
          }
          for (const ranges of Object.values(byDay)) {
            ranges.sort((a, b) => a[0] - b[0]);
            for (let i = 1; i < ranges.length; i++) {
              if (ranges[i][0] < ranges[i - 1][1]) return false;
            }
          }
          return true;
        },
        message:
          "Availability windows must start/end on 30-minute boundaries, end after start, and not overlap within a day",
      },
    },
    blackoutDates: {
      type: [blackoutDateSchema],
      default: [],
      validate: {
        validator(list) {
          const dates = list.map((b) => b.date);
          return new Set(dates).size === dates.length;
        },
        message: "Duplicate blackout dates are not allowed",
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

// Indexes for browse, filter and search
resourceSchema.index({ name: "text", description: "text", location: "text" });
resourceSchema.index({ isActive: 1, category: 1 });
resourceSchema.index({ isActive: 1, capacity: 1 });
resourceSchema.index({ location: 1 });

resourceSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Resource = mongoose.model("Resource", resourceSchema);

export default Resource;