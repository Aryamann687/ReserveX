import "dotenv/config";
import connectDB from "./config/db.js";
import app from "./app.js";
import User from "./models/user.js";
import Resource from "./models/Resource.js";
import Booking from "./models/Booking.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  try {
    // Ensure indexes exist BEFORE accepting requests.
    // Booking's unique partial index is what prevents double bookings.
    await Promise.all([User.init(), Resource.init(), Booking.init()]);
    console.log("Database indexes ready");
  } catch (error) {
    console.error("Failed to build database indexes:", error.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`ReserveX server running on port ${PORT}`);
  });
};

startServer();