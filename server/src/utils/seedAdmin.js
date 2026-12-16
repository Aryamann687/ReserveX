import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/user.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 12;

const promote = process.argv.includes("--promote");

const fail = (message) => {
  console.error(`Seed failed: ${message}`);
  process.exitCode = 1;
};

const run = async () => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    return fail("ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env");
  }
  if (!EMAIL_REGEX.test(email)) {
    return fail("ADMIN_EMAIL is not a valid email address");
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 72) {
    return fail(
      `ADMIN_PASSWORD must be between ${MIN_PASSWORD_LENGTH} and 72 characters`
    );
  }

  await connectDB();

  const existing = await User.findOne({ email });

  if (existing) {
    if (existing.role === "admin") {
      console.log(`Admin already exists for ${email}. No changes made.`);
      return;
    }

    if (!promote) {
      return fail(
        `A regular user with ${email} already exists. ` +
          "Re-run with --promote to upgrade it to admin (its password is kept)."
      );
    }

    existing.role = "admin";
    await existing.save();
    console.log(`Existing user ${email} promoted to admin.`);
    return;
  }

  // Password is hashed by the User model's pre-save hook
  await User.create({
    name: "ReserveX Admin",
    email,
    password,
    role: "admin",
  });

  console.log(`Admin account created for ${email}.`);
};

try {
  await run();
} catch (error) {
  if (error.code === 11000) {
    fail("An account with this email was just created by another process");
  } else {
    fail(error.message);
  }
} finally {
  await mongoose.disconnect();
}