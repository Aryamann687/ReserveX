import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../src/app.js";
import User from "../src/models/user.js";
import Resource from "../src/models/Resource.js";
import Booking from "../src/models/Booking.js";
import generateToken from "../src/utils/generateToken.js";
import { getDayOfWeek, toLocalDateString } from "../src/utils/time.js";
import {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
} from "./helpers/testDb.js";

// Next weekday at least 2 days ahead (resource default: Mon-Fri 09:00-18:00)
const nextWeekday = () => {
  let date = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  let dateStr = toLocalDateString(date);
  while ([0, 6].includes(getDayOfWeek(dateStr))) {
    date = new Date(date.getTime() + 24 * 60 * 60 * 1000);
    dateStr = toLocalDateString(date);
  }
  return dateStr;
};

const makeUser = async (name, email, role = "user") => {
  const user = await User.create({
    name,
    email,
    password: "Password123",
    role,
  });
  return { user, token: generateToken(user) };
};

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const book = (token, resourceId, start, end, purpose = "Security test") =>
  request(app)
    .post("/api/bookings")
    .set(auth(token))
    .send({ resource: resourceId, start, end, purpose });

const countStatuses = (responses) =>
  responses.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

describe("Security regression tests", () => {
  let resource;
  let resourceId;
  let slots;
  let owner;
  let other;
  let admin;

  beforeAll(async () => {
    await connectTestDb();
  });

  afterAll(async () => {
    await clearTestDb();
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();

    resource = await Resource.create({
      name: "Security Room",
      category: "meeting-room",
      location: "Test Lab",
      capacity: 10,
    });
    resourceId = resource._id.toString();

    owner = await makeUser("Owner", "owner@example.com");
    other = await makeUser("Other", "other@example.com");
    admin = await makeUser("Admin", "admin@example.com", "admin");

    const res = await request(app).get(
      `/api/resources/${resourceId}/slots?date=${nextWeekday()}`
    );
    expect(res.status).toBe(200);
    slots = res.body.slots;
    expect(slots.length).toBeGreaterThanOrEqual(4);
  });

  // ---------------------------------------------------------------- 1
  describe("1. Booking ownership: reading", () => {
    it("owner can read their booking; other users get the same 404 as a nonexistent id", async () => {
      const created = await book(owner.token, resourceId, slots[0].start, slots[0].end);
      expect(created.status).toBe(201);
      const id = created.body.booking._id;

      const asOwner = await request(app).get(`/api/bookings/${id}`).set(auth(owner.token));
      expect(asOwner.status).toBe(200);
      expect(asOwner.body.booking._id).toBe(id);

      const asOther = await request(app).get(`/api/bookings/${id}`).set(auth(other.token));
      const missing = await request(app)
        .get(`/api/bookings/${new mongoose.Types.ObjectId()}`)
        .set(auth(other.token));

      expect(asOther.status).toBe(404);
      expect(missing.status).toBe(404);
      expect(asOther.body).toEqual(missing.body); // no existence leak

      const noToken = await request(app).get(`/api/bookings/${id}`);
      expect(noToken.status).toBe(401);
    });

    it("another user's booking never appears in /mine", async () => {
      await book(owner.token, resourceId, slots[0].start, slots[0].end);

      const mine = await request(app).get("/api/bookings/mine").set(auth(other.token));
      expect(mine.status).toBe(200);
      expect(mine.body.bookings).toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------- 2
  describe("2. Booking ownership: cancelling", () => {
    it("a regular user cannot cancel someone else's booking", async () => {
      const created = await book(owner.token, resourceId, slots[0].start, slots[0].end);
      const id = created.body.booking._id;

      const res = await request(app)
        .patch(`/api/bookings/${id}/cancel`)
        .set(auth(other.token));
      expect(res.status).toBe(404);

      const stored = await Booking.findById(id);
      expect(stored.status).toBe("confirmed");
      expect(stored.cancelledAt).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------- 3
  describe("3. Admin permissions", () => {
    it("admin can read and cancel any booking and list all bookings; regular users cannot use admin routes", async () => {
      const created = await book(owner.token, resourceId, slots[0].start, slots[0].end);
      const id = created.body.booking._id;

      const read = await request(app).get(`/api/bookings/${id}`).set(auth(admin.token));
      expect(read.status).toBe(200);

      const list = await request(app).get("/api/admin/bookings").set(auth(admin.token));
      expect(list.status).toBe(200);
      expect(list.body.bookings.map((b) => b._id)).toContain(id);

      const forbidden = await request(app).get("/api/admin/bookings").set(auth(owner.token));
      expect(forbidden.status).toBe(403);

      const cancel = await request(app)
        .patch(`/api/bookings/${id}/cancel`)
        .set(auth(admin.token));
      expect(cancel.status).toBe(200);
      expect(cancel.body.booking.status).toBe("cancelled");
      expect(cancel.body.booking.cancelledBy).toBe(admin.user._id.toString());
    });
  });

  // ---------------------------------------------------------------- 4
  describe("4. Simultaneous cancellations", () => {
    it("exactly one of 5 simultaneous cancels succeeds and the slot is released once", async () => {
      const created = await book(owner.token, resourceId, slots[0].start, slots[0].end);
      const id = created.body.booking._id;

      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app).patch(`/api/bookings/${id}/cancel`).set(auth(owner.token))
        )
      );

      const counts = countStatuses(responses);
      expect(counts[200]).toBe(1);
      expect(counts[400]).toBe(4);

      const stored = await Booking.findById(id);
      expect(stored.status).toBe("cancelled");
      expect(await Booking.countDocuments({ status: "confirmed" })).toBe(0);

      const rebook = await book(other.token, resourceId, slots[0].start, slots[0].end);
      expect(rebook.status).toBe(201);
    });
  });

  // ---------------------------------------------------------------- 5
  describe("5. Resource mass assignment", () => {
    const validBody = {
      name: "New Lab",
      category: "laboratory",
      location: "Block B",
      capacity: 20,
    };

    it("rejects protected or unknown fields on create and creates nothing", async () => {
      const before = await Resource.countDocuments();
      const forgedOwner = new mongoose.Types.ObjectId().toString();

      for (const extra of [
        { createdBy: forgedOwner },
        { _id: new mongoose.Types.ObjectId().toString() },
        { isAdmin: true },
        { timezone: "UTC" },
      ]) {
        const res = await request(app)
          .post("/api/resources")
          .set(auth(admin.token))
          .send({ ...validBody, ...extra });
        expect(res.status).toBe(400);
      }

      expect(await Resource.countDocuments()).toBe(before);
    });

    it("sets createdBy from the authenticated admin, and non-admins are blocked", async () => {
      const ok = await request(app)
        .post("/api/resources")
        .set(auth(admin.token))
        .send(validBody);
      expect(ok.status).toBe(201);
      expect(ok.body.resource.createdBy).toBe(admin.user._id.toString());

      const blocked = await request(app)
        .post("/api/resources")
        .set(auth(owner.token))
        .send(validBody);
      expect(blocked.status).toBe(403);
    });

    it("rejects protected or unknown fields on update and leaves the resource unchanged", async () => {
      const created = await request(app)
        .post("/api/resources")
        .set(auth(admin.token))
        .send(validBody);
      const id = created.body.resource._id;

      const forged = new mongoose.Types.ObjectId().toString();
      for (const body of [
        { createdBy: forged },
        { bogus: "x" },
        { name: "Renamed", createdBy: forged },
      ]) {
        const res = await request(app)
          .patch(`/api/resources/${id}`)
          .set(auth(admin.token))
          .send(body);
        expect(res.status).toBe(400);
      }

      const stored = await Resource.findById(id);
      expect(stored.name).toBe("New Lab");
      expect(stored.createdBy.toString()).toBe(admin.user._id.toString());
    });
  });

  // ---------------------------------------------------------------- 6
  describe("6. Booking rate limit", () => {
    it("blocks the 21st booking attempt within the window, per user", async () => {
      const spammer = await makeUser("Spammer", "spammer@example.com");

      // Invalid bodies count too: the limiter runs before validation
      const responses = await Promise.all(
        Array.from({ length: 25 }, () =>
          request(app).post("/api/bookings").set(auth(spammer.token)).send({})
        )
      );

      const counts = countStatuses(responses);
      expect(counts[400]).toBe(20);
      expect(counts[429]).toBe(5);

      const limited = responses.find((r) => r.status === 429);
      expect(limited.body.success).toBe(false);

      // A different user is not affected
      const normal = await book(other.token, resourceId, slots[0].start, slots[0].end);
      expect(normal.status).toBe(201);
    });
  });

  // ---------------------------------------------------------------- 7
  describe("7. JWT handling", () => {
    it("rejects an expired token", async () => {
      const expired = jwt.sign(
        {
          id: owner.user._id.toString(),
          role: "user",
          exp: Math.floor(Date.now() / 1000) - 60,
        },
        process.env.JWT_SECRET
      );

      const me = await request(app).get("/api/auth/me").set(auth(expired));
      expect(me.status).toBe(401);
      expect(me.body.message).toBe("Token expired");

      const mine = await request(app).get("/api/bookings/mine").set(auth(expired));
      expect(mine.status).toBe(401);
    });

    it("rejects a token signed with the wrong secret", async () => {
      const forged = jwt.sign(
        { id: owner.user._id.toString(), role: "admin" },
        "not-the-real-secret",
        { expiresIn: "1h" }
      );
      const res = await request(app).get("/api/admin/stats").set(auth(forged));
      expect(res.status).toBe(401);
    });

    it("rejects a valid token whose user no longer exists", async () => {
      const ghost = await makeUser("Ghost", "ghost@example.com");
      await User.deleteOne({ _id: ghost.user._id });

      const res = await request(app).get("/api/auth/me").set(auth(ghost.token));
      expect(res.status).toBe(401);
    });

    it("applies role changes in the database to existing tokens immediately", async () => {
      const promoted = await makeUser("Promoted", "promoted@example.com");

      const before = await request(app).get("/api/admin/stats").set(auth(promoted.token));
      expect(before.status).toBe(403);

      await User.updateOne({ _id: promoted.user._id }, { role: "admin" });
      const during = await request(app).get("/api/admin/stats").set(auth(promoted.token));
      expect(during.status).toBe(200);

      await User.updateOne({ _id: promoted.user._id }, { role: "user" });
      const after = await request(app).get("/api/admin/stats").set(auth(promoted.token));
      expect(after.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------- 8
  describe("8. Booking lifecycle still works", () => {
    it("creates, lists, cancels and rebooks", async () => {
      const created = await book(owner.token, resourceId, slots[0].start, slots[1].end);
      expect(created.status).toBe(201);
      expect(created.body.booking.status).toBe("confirmed");
      expect(created.body.booking.slotKeys).toHaveLength(2);
      const id = created.body.booking._id;

      const mine = await request(app).get("/api/bookings/mine").set(auth(owner.token));
      expect(mine.body.bookings.map((b) => b._id)).toContain(id);

      const conflict = await book(other.token, resourceId, slots[1].start, slots[1].end);
      expect(conflict.status).toBe(409);

      const cancel = await request(app)
        .patch(`/api/bookings/${id}/cancel`)
        .set(auth(owner.token));
      expect(cancel.status).toBe(200);

      const rebook = await book(other.token, resourceId, slots[0].start, slots[1].end);
      expect(rebook.status).toBe(201);
    });
  });

  // ---------------------------------------------------------------- 9
  describe("9. Double-booking protection", () => {
    it(
      "20 simultaneous requests for one slot produce exactly one 201 and nineteen 409",
      async () => {
        const users = [];
        for (let i = 0; i < 20; i++) {
          users.push(await makeUser(`Racer ${i}`, `racer${i}@example.com`));
        }

        const responses = await Promise.all(
          users.map(({ token }) =>
            book(token, resourceId, slots[0].start, slots[0].end, "Race")
          )
        );

        const counts = countStatuses(responses);
        expect(counts[201]).toBe(1);
        expect(counts[409]).toBe(19);

        const confirmed = await Booking.countDocuments({
          resource: resource._id,
          status: "confirmed",
        });
        expect(confirmed).toBe(1);
      },
      90000
    );
  });
});