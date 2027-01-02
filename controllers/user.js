import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomInt, randomUUID } from "node:crypto";
import { User } from "../models/user.js";
import { Order } from "../models/order.js";
import { Session } from "../models/sessionSchema.js";
import { verifyEmail } from "../emailVerification/verifyEmail.js";
import { sendOTPMail } from "../emailVerification/sendOtpMail.js";
import { uploadToCloudinary } from "../utils/UploadImage.js";
import cloudinary from "../utils/cloudinary.js";
import {
  EMAIL_SEND_FAILED_CODE,
  EMAIL_SERVICE_UNAVAILABLE_CODE,
  OTP_SEND_FAILED_CODE,
  isEmailSendError,
  isEmailServiceError,
  isOtpSendError,
} from "../emailVerification/emailServiceError.js";

const PASSWORD_RESET_OTP_TTL_MS = 5 * 60 * 1000;
const PASSWORD_RESET_VERIFICATION_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const ADMIN_USER_ORDER_LIMIT = 10;
const ADMIN_USER_ORDER_MAX_LIMIT = 50;

const ORDER_STATUS_GROUPS = {
  all: null,
  pending: ["placed", "processing"],
  shipped: ["shipped"],
  delivered: ["delivered"],
  cancelled: ["cancelled"],
};

// fields that must never be sent to the frontend
const HIDDEN_FIELDS =
  "-password -otp -otpExpiry -otpRequestedAt -otpAttempts -otpVerifiedExpiry -token -isOtpVerified";

const toSafeUser = (user) => {
  const safeUser = user.toObject();
  for (const field of HIDDEN_FIELDS.split(" ")) {
    delete safeUser[field.slice(1)];
  }
  return safeUser;
};

const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  };
};

// REGISTER
export const register = async (req, res) => {
  try {
    const { firstName, lastName, password } = req.body;
    const email = req.body.email?.trim().toLowerCase();

    if (
      !firstName?.trim() ||
      !lastName?.trim() ||
      !email ||
      !password?.trim()
    ) {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: "All fields are required",
      });
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_EMAIL",
        message: "Invalid email format",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: "Password must be at least 6 characters",
      });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(409).json({
        success: false,
        code: "EMAIL_ALREADY_REGISTERED",
        message: "This email is already registered. Please log in instead.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      firstName,
      lastName,
      email,
      password: hashedPassword,
    });

    const token = jwt.sign({ id: newUser._id }, process.env.SECRET_KEY, {
      expiresIn: "10m",
    });
    newUser.token = token;

    await verifyEmail(token, newUser);
    await newUser.save();

    return res.status(200).json({
      success: true,
      message: "User registered successfully",
    });
  } catch (error) {
    console.error("Registration error:", error);
    if (isEmailServiceError(error)) {
      return res.status(503).json({
        success: false,
        code: EMAIL_SERVICE_UNAVAILABLE_CODE,
        message:
          "Our email service is temporarily unavailable. Please try again later.",
      });
    }

    if (isEmailSendError(error)) {
      return res.status(502).json({
        success: false,
        code: EMAIL_SEND_FAILED_CODE,
        message:
          "We couldn't send your verification email. Please try again later.",
      });
    }

    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "EMAIL_ALREADY_REGISTERED",
        message: "This email is already registered. Please log in instead.",
      });
    }

    return res.status(500).json({
      success: false,
      code: "INTERNAL_ERROR",
      message: "We couldn't complete registration. Please try again later.",
    });
  }
};

// VERIFY EMAIL
export const verify = async (req, res) => {
  try {
    const { token } = req.params;

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.SECRET_KEY);
    } catch (e) {
      const expired = e.name === "TokenExpiredError";
      return res.status(400).json({
        success: false,
        code: expired ? "TOKEN_EXPIRED" : "INVALID_VERIFICATION_TOKEN",
        message: expired
          ? "Registration token has expired"
          : "Token verification failed",
      });
    }

    const user = await User.findOne({ _id: decoded.id, token });
    if (!user) {
      return res.status(400).json({
        success: false,
        code: "INVALID_VERIFICATION_TOKEN",
        message: "Invalid or already used verification token",
      });
    }

    user.isVerified = true;
    user.token = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Email verification successful",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// REVERIFY EMAIL
export const reVerify = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({
        success: false,
        code: email ? "INVALID_EMAIL" : "VALIDATION_ERROR",
        message: email ? "Enter a valid email address." : "Email is required",
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "User not found" });
    }

    if (user.isVerified) {
      return res.status(409).json({
        success: false,
        code: "EMAIL_ALREADY_VERIFIED",
        message: "Email already verified",
      });
    }

    const token = jwt.sign({ id: user._id }, process.env.SECRET_KEY, {
      jwtid: randomUUID(),
      expiresIn: "10m",
    });
    const oldToken = user.token;
    user.token = token;
    await user.save();

    try {
      await verifyEmail(token, user);
    } catch (error) {
      user.token = oldToken; // email failed, so restore the old link
      await user.save();
      throw error; // the outer catch sends the error message
    }

    return res.status(200).json({
      success: true,
      code: "EMAIL_VERIFICATION_SENT",
      message: "Verification email sent successfully.",
    });
  } catch (error) {
    if (isEmailServiceError(error)) {
      return res.status(503).json({
        success: false,
        code: EMAIL_SERVICE_UNAVAILABLE_CODE,
        message:
          "Our email service is temporarily unavailable. Please try again later.",
      });
    }

    if (isEmailSendError(error)) {
      return res.status(502).json({
        success: false,
        code: EMAIL_SEND_FAILED_CODE,
        message:
          "We couldn't send your verification email. Please try again later.",
      });
    }

    return res.status(500).json({
      success: false,
      code: "INTERNAL_ERROR",
      message:
        "We couldn't resend your verification email. Please try again later.",
    });
  }
};

// REFRESH ACCESS TOKEN
export const refreshAccessToken = async (req, res) => {
  try {
    const { id, sid, rid, type } = jwt.verify(req.cookies.refreshToken, process.env.SECRET_KEY);
    if (type !== "refresh" || !rid) throw new Error("Wrong token");

    const newId = randomUUID();
    const session = await Session.findOneAndUpdate(
      { _id: sid, userId: id, refreshId: rid },
      { refreshId: newId },
    );

    if (!session) {
      await Session.deleteOne({ _id: sid }); 
      return res.status(401).json({ success: false, message: "Please log in again" });
    }

    const accessToken = jwt.sign({ id, sid, type: "access" }, process.env.SECRET_KEY, { expiresIn: "15m" });
    const refreshToken = jwt.sign({ id, sid, type: "refresh", rid: newId }, process.env.SECRET_KEY, { expiresIn: "20d" });

    const options = getCookieOptions();
    res.cookie("accessToken", accessToken, { ...options, maxAge: 15 * 60 * 1000 });
    res.cookie("refreshToken", refreshToken, { ...options, maxAge: 20 * 24 * 60 * 60 * 1000 });

    return res.status(200).json({ success: true });
  } catch {
    return res.status(401).json({ success: false, message: "Please log in again" });
  }
};

// LOGIN
export const login = async (req, res) => {
  try {
    const { password } = req.body;
    const email = req.body.email?.trim().toLowerCase();

    if (!email || !password?.trim()) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No account is registered with this email. Please sign up first.",
      });
    }

    const isPassValid = await bcrypt.compare(password, user.password);
    if (!isPassValid) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password. Please try again.",
      });
    }

    if (!user.isVerified) {
      return res.status(400).json({
        success: false,
        code: "EMAIL_NOT_VERIFIED",
        message: "Please verify your account first",
      });
    }

    const refreshId = randomUUID(); 
    const session = await Session.create({ userId: user._id, refreshId }); 
    const payload = { id: user._id, sid: session._id };

    const accessToken = jwt.sign(
      { ...payload, type: "access" },
      process.env.SECRET_KEY,
      { expiresIn: "15m" },
    );
    const refreshToken = jwt.sign(
      { ...payload, type: "refresh", rid: refreshId }, 
      process.env.SECRET_KEY,
      { expiresIn: "20d" },
    );

    const options = getCookieOptions();
    res.cookie("accessToken", accessToken, { ...options, maxAge: 15 * 60 * 1000 });
    res.cookie("refreshToken", refreshToken, { ...options, maxAge: 20 * 24 * 60 * 60 * 1000 });

    return res.status(200).json({
      success: true,
      message: `Welcome back ${user.firstName}`,
      user: toSafeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// LOGOUT 
export const logout = async (req, res) => {
  try {
    const { sid } = jwt.decode(req.cookies.accessToken);
    await Session.deleteOne({ _id: sid });

    res.clearCookie("accessToken", getCookieOptions());
    res.clearCookie("refreshToken", getCookieOptions());

    return res.status(200).json({
      success: true,
      message: "User logged out successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// FORGOT PASSWORD
export const forgotPassword = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({
        success: false,
        code: email ? "INVALID_EMAIL" : "VALIDATION_ERROR",
        message: email ? "Invalid email format" : "Email is required",
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        code: "EMAIL_NOT_REGISTERED",
        message:
          "No account found with this email address. Please check your email or register a new account.",
      });
    }

    if (user.isVerified === false) {
      return res.status(400).json({
        success: false,
        code: "EMAIL_NOT_VERIFIED",
        message:
          "Your email is not verified. Please verify your email before requesting a password reset.",
      });
    }

    const now = Date.now();
    if (
      user.otpRequestedAt &&
      now - user.otpRequestedAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      return res.status(200).json({
        success: true,
        message: "A reset code was sent recently. Please check your email.",
      });
    }

    const previousOtpState = {
      otp: user.otp,
      otpExpiry: user.otpExpiry,
      otpRequestedAt: user.otpRequestedAt,
      otpAttempts: user.otpAttempts,
      isOtpVerified: user.isOtpVerified,
      otpVerifiedExpiry: user.otpVerifiedExpiry,
    };

    const otp = randomInt(0, 1_000_000).toString().padStart(6, "0");
    user.otp = await bcrypt.hash(otp, 10);
    user.otpExpiry = new Date(now + PASSWORD_RESET_OTP_TTL_MS);
    user.otpRequestedAt = new Date(now);
    user.otpAttempts = 0;
    user.isOtpVerified = false;
    user.otpVerifiedExpiry = null;
    await user.save();

    try {
      await sendOTPMail(user, otp);
    } catch (error) {
      // email failed, so restore the old OTP state
      Object.assign(user, previousOtpState);
      await user.save();

      if (isEmailServiceError(error)) {
        return res.status(503).json({
          success: false,
          code: EMAIL_SERVICE_UNAVAILABLE_CODE,
          message:
            "Our email service is temporarily unavailable. Please try again later.",
        });
      }

      if (isOtpSendError(error)) {
        return res.status(502).json({
          success: false,
          code: OTP_SEND_FAILED_CODE,
          message:
            "We couldn't send your password reset code. Please try again later.",
        });
      }

      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Password reset code sent successfully",
    });
  } catch {
    return res.status(500).json({
      success: false,
      code: "INTERNAL_ERROR",
      message: "We couldn't complete your request. Please try again later.",
    });
  }
};

// VERIFY OTP
export const verifyOTP = async (req, res) => {
  try {
    const { otp } = req.body;
    const email = req.params.email?.trim().toLowerCase();

    if (!/^\d{6}$/.test(otp || "") || !email) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    const user = await User.findOne({ email });
    if (!user || !user.otp || !user.otpExpiry) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid OTP request" });
    }

    if (user.otpExpiry < new Date()) {
      return res.status(400).json({ success: false, message: "OTP expired" });
    }

    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many invalid attempts. Request a new code.",
      });
    }

    const isOtpValid = await bcrypt.compare(otp, user.otp);
    if (!isOtpValid) {
      user.otpAttempts += 1;
      await user.save();
      return res.status(400).json({ success: false, message: "Invalid OTP" });
    }

    user.otp = null;
    user.otpExpiry = null;
    user.otpAttempts = 0;
    user.isOtpVerified = true;
    user.otpVerifiedExpiry = new Date(
      Date.now() + PASSWORD_RESET_VERIFICATION_TTL_MS,
    );
    await user.save();

    const resetToken = jwt.sign(
      { id: user._id, purpose: "password-reset" },
      process.env.SECRET_KEY,
      { expiresIn: "10m" },
    );

    res.cookie("resetToken", resetToken, {
      ...getCookieOptions(),
      maxAge: 10 * 60 * 1000,
    });

    return res
      .status(200)
      .json({ success: true, message: "OTP verified successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// CHANGE PASSWORD
export const changePassword = async (req, res) => {
  try {
    const { newPassword, confirmPassword } = req.body;
    const resetToken = req.cookies.resetToken;
    const email = req.params.email?.trim().toLowerCase();

    if (!newPassword?.trim() || !confirmPassword?.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    if (newPassword !== confirmPassword) {
      return res
        .status(400)
        .json({ success: false, message: "Passwords do not match" });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.SECRET_KEY);
    } catch {
      return res
        .status(400)
        .json({ success: false, message: "Please verify OTP first" });
    }

    const user = await User.findOne({ email });

    if (
      !user ||
      decoded.purpose !== "password-reset" ||
      decoded.id !== user._id.toString() ||
      !user.isOtpVerified ||
      !user.otpVerifiedExpiry ||
      user.otpVerifiedExpiry < new Date()
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Please verify OTP first" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.isOtpVerified = false;
    user.otpVerifiedExpiry = null;
    await user.save();

    // log out from all devices
    await Session.deleteMany({ userId: user._id });

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET ALL USERS (admin)
export const getAllUser = async (req, res) => {
  try {
    const users = await User.find({}).select(HIDDEN_FIELDS).lean();
    return res.status(200).json({ success: true, users });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET ADMIN USER DETAILS
export const getAdminUserDetails = async (req, res) => {
  const { userId } = req.params;
  const group = req.query.group || "all";

  if (!/^[\da-f]{24}$/i.test(userId)) {
    return res.status(400).json({
      success: false,
      code: "INVALID_USER_ID",
      message: "The selected user ID is invalid.",
    });
  }

  if (typeof group !== "string" || !Object.hasOwn(ORDER_STATUS_GROUPS, group)) {
    return res.status(400).json({
      success: false,
      code: "INVALID_ORDER_GROUP",
      message: "Choose a valid order status filter.",
    });
  }

  const parsePositiveInteger = (value, fallback) => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? parsed : null;
  };

  const page = parsePositiveInteger(req.query.page, 1);
  const requestedLimit = parsePositiveInteger(
    req.query.limit,
    ADMIN_USER_ORDER_LIMIT,
  );

  if (!page || !requestedLimit) {
    return res.status(400).json({
      success: false,
      code: "INVALID_PAGINATION",
      message: "Page and page size must be positive integers.",
    });
  }

  const limit = Math.min(requestedLimit, ADMIN_USER_ORDER_MAX_LIMIT);

  try {
    const user = await User.findById(userId)
      .select(
        "firstName lastName email role profilePic isVerified phoneNo address city zipCode about createdAt updatedAt",
      )
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        code: "USER_NOT_FOUND",
        message: "User not found.",
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const orderFilter = { user: userObjectId };
    const statuses = ORDER_STATUS_GROUPS[group];
    if (statuses) orderFilter.status = { $in: statuses };

    const [orders, total, statusCounts] = await Promise.all([
      Order.find(orderFilter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate(
          "items.productId",
          "productName productImage productPrice category brand",
        )
        .lean(),
      Order.countDocuments(orderFilter),
      Order.aggregate([
        { $match: { user: userObjectId } },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            totalAmount: { $sum: "$total" },
          },
        },
      ]),
    ]);

    const countsByStatus = Object.fromEntries(
      statusCounts.map(({ _id, count, totalAmount }) => [
        _id,
        { count, totalAmount },
      ]),
    );

    const counts = {
      all: statusCounts.reduce((sum, item) => sum + item.count, 0),
      pendingProcessing:
        (countsByStatus.placed?.count || 0) +
        (countsByStatus.processing?.count || 0),
      shipped: countsByStatus.shipped?.count || 0,
      delivered: countsByStatus.delivered?.count || 0,
      cancelled: countsByStatus.cancelled?.count || 0,
      totalOrderValue: statusCounts.reduce(
        (sum, item) => sum + item.totalAmount,
        0,
      ),
    };

    return res.status(200).json({
      success: true,
      user,
      orders,
      orderCounts: counts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      code: "USER_DETAILS_LOAD_FAILED",
      message: "We couldn't load this user's details. Please try again.",
    });
  }
};

// GET USER BY ID
export const getUserById = async (req, res) => {
  try {
    const { userId } = req.params;

    if (req.user._id.toString() !== userId && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You don't have access to view this profile",
      });
    }

    const user = await User.findById(userId).select(HIDDEN_FIELDS);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    return res.status(200).json({ success: true, user });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

// UPDATE USER DETAILS
export const updateUserDetails = async (req, res) => {
  try {
    const userId = req.params.id;
    const { firstName, lastName, about, phoneNo, address, city, zipCode } =
      req.body;

    if (req.user._id.toString() !== userId && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You don't have access to update the profile",
      });
    }

    if (
      !firstName?.trim() ||
      !lastName?.trim() ||
      !phoneNo?.trim() ||
      !address?.trim() ||
      !zipCode?.trim() ||
      !city?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill the required fields",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    user.firstName = firstName;
    user.lastName = lastName;
    user.phoneNo = phoneNo;
    user.address = address;
    user.city = city;
    user.zipCode = zipCode;
    if (about !== undefined) user.about = about;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: toSafeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// UPDATE PROFILE PICTURE
export const updateProfilePic = async (req, res) => {
  try {
    const userId = req.params.id;

    if (req.user._id.toString() !== userId && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You don't have access to update the profile",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: "No image uploaded" });
    }

    const result = await uploadToCloudinary(req.file.buffer, "profile_pics");
    const oldPublicId = user.profilePicPublicId;

    user.profilePic = result.secure_url;
    user.profilePicPublicId = result.public_id;
    await user.save();

    if (oldPublicId) {
      await cloudinary.uploader.destroy(oldPublicId).catch((error) => {
        console.error("Previous profile image cleanup failed:", error.message);
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile picture updated successfully",
      profilePic: user.profilePic,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE PROFILE PICTURE
export const deleteProfilePic = async (req, res) => {
  try {
    const userId = req.params.id;

    if (req.user._id.toString() !== userId && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You don't have access to update the profile",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    if (user.profilePicPublicId) {
      await cloudinary.uploader.destroy(user.profilePicPublicId);
    }

    user.profilePic = "";
    user.profilePicPublicId = "";
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile Photo deleted successfully",
      profilePicPublicId: "",
      profilePic: "",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
