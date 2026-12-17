import AppError from "../utils/AppError.js";

export const notFound = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let details = err.details;

  // Mongo duplicate key (unique index violation)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0];
    message =
      field === "email"
        ? "Email is already registered"
        : "Conflict: the requested resource already exists or is already booked";
  }
  // Mongoose schema validation
  else if (err.name === "ValidationError" && err.errors) {
    statusCode = 400;
    message = "Validation failed";
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }
  // Invalid ObjectId etc.
  else if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}`;
  }
  // JWT errors
  else if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token";
  } else if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Token expired";
  }
  // Malformed JSON body
  else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Malformed JSON body";
  }

  const isOperational =
    err.isOperational || statusCode < 500 || err.code === 11000;

  if (!isOperational) {
    console.error("Unexpected error:", err);
    message = "Internal server error";
    details = undefined;
  }

  const body = { success: false, message };
  if (details) body.details = details;

  // Stack traces are opt-in: only when NODE_ENV is explicitly "development"
  if (process.env.NODE_ENV === "development" && statusCode >= 500) {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
};