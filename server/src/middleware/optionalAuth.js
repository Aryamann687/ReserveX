import jwt from "jsonwebtoken";
import User from "../models/user.js";

const optionalAuth = async (req, _res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return next();
  }

  try {
    const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user) req.user = user;
  } catch {
    // Invalid or expired token: continue as an anonymous visitor
  }

  next();
};

export default optionalAuth;