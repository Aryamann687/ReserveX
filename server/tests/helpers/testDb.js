import "dotenv/config";
import mongoose from "mongoose";
import User from "../../src/models/user.js";
import Resource from "../../src/models/Resource.js";
import Booking from "../../src/models/Booking.js";

export const TEST_DB_NAME = "reservex_test";

const assertTestDb = () => {
  if (mongoose.connection.name !== TEST_DB_NAME) {
    throw new Error(
      `Refusing to run: connected to "${mongoose.connection.name}", expected "${TEST_DB_NAME}"`
    );
  }
};

export const connectTestDb = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not set in server/.env");
  }

  await mongoose.connect(process.env.MONGODB_URI, { dbName: TEST_DB_NAME });
  assertTestDb();

  // Make sure indexes (especially Booking's unique slotKeys index) are built
  await Promise.all([User.init(), Resource.init(), Booking.init()]);
};

export const clearTestDb = async () => {
  assertTestDb();
  await Promise.all([
    Booking.deleteMany({}),
    Resource.deleteMany({}),
    User.deleteMany({}),
  ]);
};

export const disconnectTestDb = async () => {
  await mongoose.disconnect();
};