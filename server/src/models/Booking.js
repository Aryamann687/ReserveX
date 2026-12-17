
import mongoose from "mongoose";
import { SLOT_MS } from "../utils/time.js";

export const BOOKING_STATUSES = ["confirmed", "cancelled"];
export const MAX_SLOTS_PER_BOOKING = 16;

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    resource: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resource",
      required: true,
    },
    // Local calendar date of the booking in the resource's timezone
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"],
    },
    // Stored in UTC
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    purpose: {
      type: String,
      required: [true, "Purpose is required"],
      trim: true,
      minlength: 3,
      maxlength: 300,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "confirmed",
    },
    slotKeys: {
      type: [String],
      required: true,
      validate: [
        {
          validator: (keys) =>
            keys.length >= 1 && keys.length <= MAX_SLOTS_PER_BOOKING,
          message: `A booking must cover between 1 and ${MAX_SLOTS_PER_BOOKING} slots`,
        },
        {
          validator: (keys) => new Set(keys).size === keys.length,
          message: "slotKeys must be unique within a booking",
        },
      ],
    },
    cancelledAt: { type: Date },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// Remove duplicate slot keys before validation runs
bookingSchema.pre("validate", function () {
  if (Array.isArray(this.slotKeys)) {
    this.slotKeys = [...new Set(this.slotKeys)];
  }

  if (this.startTime && this.endTime) {
    const duration = this.endTime.getTime() - this.startTime.getTime();

    if (duration <= 0) {
      this.invalidate("endTime", "endTime must be after startTime");
    } else if (duration % SLOT_MS !== 0) {
      this.invalidate("endTime", "Bookings must be whole 30-minute slots");
    }
  }
});

/*
 * DOUBLE-BOOKING PROTECTION
 * Unique + partial + multikey index: no two CONFIRMED bookings can contain the
 * same slot key. Cancelled bookings are excluded from the index, so their
 * slots are released automatically.
 */
bookingSchema.index(
  { slotKeys: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "confirmed" },
    name: "uniq_confirmed_slotkeys",
  }
);

// Query indexes
bookingSchema.index({ user: 1, startTime: -1 });
bookingSchema.index({ resource: 1, startTime: 1 });
bookingSchema.index({ status: 1, createdAt: -1 });

bookingSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Booking =
  mongoose.models.Booking || mongoose.model("Booking", bookingSchema);

export default Booking;
