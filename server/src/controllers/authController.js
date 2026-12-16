import User from "../models/user.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import generateToken from "../utils/generateToken.js";

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError("Email is already registered", 409);
  }

  // Role is intentionally never read from the request: always "user"
  const user = await User.create({ name, email, password, role: "user" });
  const token = generateToken(user);

  res.status(201).json({ success: true, token, user });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+password");
  const isMatch = user ? await user.comparePassword(password) : false;

  if (!user || !isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  const token = generateToken(user);
  res.json({ success: true, token, user });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});