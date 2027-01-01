
import express from "express";
import { isAdmin, isAuthenticated } from "../middleware/isAuthenticate.js";
import {
  changePassword,
  deleteProfilePic,
  forgotPassword,
  getAllUser,
  getAdminUserDetails,
  getUserById,
  login,
  logout,
  register,
  reVerify,
  updateProfilePic,
  updateUserDetails,
  verify,
  verifyOTP,
} from "../controllers/user.js";
import { singleUpload } from "../middleware/multer.js";
import {
  registerLimiter,
  registerAccountLimiter,
  verifyEmailLimiter,
  reVerifyLimiter,
  reVerifyAccountLimiter,
  loginLimiter,
  loginAccountLimiter,
  forgotPasswordLimiter,
  forgotPasswordAccountLimiter,
  verifyOTPLimiter,
  verifyOTPAccountLimiter,
  changePasswordLimiter,
} from "../middleware/rateLimiter.js";

const router = express.Router();

router.post(
  "/register",
  registerLimiter,
  registerAccountLimiter,
  register
);

router.post("/verify/:token", verifyEmailLimiter, verify);

router.post(
  "/reVerify",
  reVerifyLimiter,
  reVerifyAccountLimiter,
  reVerify
);

router.post(
  "/login",
  loginLimiter,
  loginAccountLimiter,
  login
);

router.post("/logout", logout);

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  forgotPasswordAccountLimiter,
  forgotPassword
);

router.post(
  "/verify-otp/:email",
  verifyOTPLimiter,
  verifyOTPAccountLimiter,
  verifyOTP
);

router.put(
  "/change-password/:email",
  changePasswordLimiter,
  changePassword
);

router.get("/get-all", isAuthenticated, isAdmin, getAllUser);

router.get(
  "/admin/:userId/details",
  isAuthenticated,
  isAdmin,
  getAdminUserDetails
);

router.get("/get-user/:userId", isAuthenticated, getUserById);

router.put("/profile/:id", isAuthenticated, updateUserDetails);

router.put(
  "/profile/:id/update-profile",
  isAuthenticated,
  singleUpload,
  updateProfilePic
);

router.delete(
  "/profile/:id/delete-profile-pic",
  isAuthenticated,
  deleteProfilePic
);

export default router;
