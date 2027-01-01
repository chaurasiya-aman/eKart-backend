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
  verifyEmailLimiter,
  reVerifyLimiter,
  loginLimiter,
  forgotPasswordLimiter,
  verifyOTPLimiter,
  changePasswordLimiter,
} from "../middleware/rateLimiter.js";

const router = express.Router();

router.post("/register", registerLimiter, register);

router.post("/verify/:token", verifyEmailLimiter, verify);

router.post("/reVerify", reVerifyLimiter, reVerify);

router.post("/login", loginLimiter, login);

router.post("/logout", logout);

router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);

router.post("/verify-otp/:email", verifyOTPLimiter, verifyOTP);

router.put("/change-password/:email", changePasswordLimiter, changePassword);

router.get("/get-all", isAuthenticated, isAdmin, getAllUser);

router.get(
  "/admin/:userId/details",
  isAuthenticated,
  isAdmin,
  getAdminUserDetails,
);

router.get("/get-user/:userId", isAuthenticated, getUserById);

// Update profile routes
router.put("/profile/:id", isAuthenticated, updateUserDetails);

router.put(
  "/profile/:id/update-profile",
  isAuthenticated,
  singleUpload,
  updateProfilePic,
);

router.delete(
  "/profile/:id/delete-profile-pic",
  isAuthenticated,
  deleteProfilePic,
);

export default router;
