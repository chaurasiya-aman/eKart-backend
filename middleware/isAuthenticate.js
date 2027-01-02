import jwt from "jsonwebtoken";
import { User } from "../models/user.js";
import { Session } from "../models/sessionSchema.js";

const unauthorized = (res, message) =>
  res.status(401).json({ success: false, message });

export const isAuthenticated = async (req, res, next) => {
  try {
    const token = req.cookies.accessToken;
    if (!token) {
      return unauthorized(res, "Access token missing, please login");
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.SECRET_KEY);
    } catch (error) {
      const expired = error.name === "TokenExpiredError";
      return unauthorized(res, expired ? "Access token has expired" : "Invalid access token");
    }

    // only access tokens are allowed here
    if (decoded.type !== "access") {
      return unauthorized(res, "Invalid access token");
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return unauthorized(res, "User not found");
    }

    const sessionExists =
      decoded.sid && (await Session.exists({ _id: decoded.sid, userId: user._id }));
    if (!sessionExists) {
      return unauthorized(res, "Session has expired, please login again");
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error: " + error.message });
  }
};

export const isAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ success: false, message: "Access denied, admins only" });
  }
  next();
};