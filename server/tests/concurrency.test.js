import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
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

const CONCURRENCY = 20;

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

const createUsers = async (count) => {
  const users = [];
  for (let i = 0; i < count; i++) {
    const user = await User.create({
      name: `Load Tester ${i}`,
      email: `loadtester${i}@example.com`,
      password: "Password123",
    });
    users.push({ user, token: generateToken(user) });
  }
  return users;
};

const book = (token, resourceId, start, end, purpose = "Concurrency test") =>
  request(app)
    .post("/api/bookings")
    .set("Authorization", `Bearer ${token}`)
    .send({ resource: resourceId, start, end, purpose });

const countStatuses = (responses) =>
  responses.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

describe("Double-booking prevention (database level)", () => {
  let resource;
  let users;
  let slots;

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
      name: "Concurrency Room",
      category: "meeting-room",
      location: "Test Lab",
      capacity: 10,
    });
    users = await createUsers(CONCURRENCY);

    const res = await request(app).get(
      `/api/resources/${resource._id}/slots?date=${nextWeekday()}`
    );
    expect(res.status).toBe(200);
    slots = res.body.slots;
    expect(slots.length).toBeGreaterThanOrEqual(4);
    expect(slots.every((s) => s.status === "available")).toBe(true);
  });

  it("has the unique partial index on slotKeys", async () => {
    const indexes = await Booking.collection.indexes();
    const index = indexes.find((i) => i.name === "uniq_confirmed_slotkeys");

    expect(index).toBeDefined();
    expect(index.unique).toBe(true);
    expect(index.partialFilterExpression).toEqual({ status: "confirmed" });
  });

  it(`allows exactly one of ${CONCURRENCY} simultaneous bookings for the same slot`, async () => {
    const { start, end } = slots[0];

    const responses = await Promise.all(
      users.map(({ token }) => book(token, resource._id.toString(), start, end))
    );

    const counts = countStatuses(responses);
    expect(counts[201]).toBe(1);
    expect(counts[409]).toBe(CONCURRENCY - 1);
    expect(Object.keys(counts).sort()).toEqual(["201", "409"]);

    const confirmed = await Booking.countDocuments({
      resource: resource._id,
      status: "confirmed",
    });
    expect(confirmed).toBe(1);
  });

  it("allows only one of several simultaneous overlapping multi-slot bookings", async () => {
    // Group A: slots 1-2, Group B: slots 2-3 (they overlap on slot 2)
    const groupA = { start: slots[1].start, end: slots[2].end };
    const groupB = { start: slots[2].start, end: slots[3].end };

    const responses = await Promise.all(
      users.map(({ token }, i) => {
        const range = i % 2 === 0 ? groupA : groupB;
        return book(token, resource._id.toString(), range.start, range.end);
      })
    );

    const counts = countStatuses(responses);
    expect(counts[201]).toBe(1);
    expect(counts[409]).toBe(CONCURRENCY - 1);

    const confirmed = await Booking.countDocuments({ status: "confirmed" });
    expect(confirmed).toBe(1);
  });

  it("releases slots on cancellation so they can be rebooked", async () => {
    const { start, end } = slots[0];
    const resourceId = resource._id.toString();

    const first = await book(users[0].token, resourceId, start, end);
    expect(first.status).toBe(201);

    const blocked = await book(users[1].token, resourceId, start, end);
    expect(blocked.status).toBe(409);

    const cancel = await request(app)
      .patch(`/api/bookings/${first.body.booking._id}/cancel`)
      .set("Authorization", `Bearer ${users[0].token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.booking.status).toBe("cancelled");

    const rebook = await book(users[1].token, resourceId, start, end);
    expect(rebook.status).toBe(201);

    const again = await book(users[2].token, resourceId, start, end);
    expect(again.status).toBe(409);

    const confirmed = await Booking.countDocuments({ status: "confirmed" });
    const cancelled = await Booking.countDocuments({ status: "cancelled" });
    expect(confirmed).toBe(1);
    expect(cancelled).toBe(1);
  });
});