import express from "express";
import { isAdmin, isAuthenticated } from "../middleware/isAuthenticate.js";
import { singleUpload } from "../middleware/multer.js";
import { restrictDemoAdmin } from "../middleware/restrictDemoAdmin.js";
import { maskForDemoAdmin } from "../middleware/maskForDemoAdmin.js";
import {
  changePassword,
  deleteProfilePic,
  forgotPassword,
  getAllUser,
  getAdminUserDetails,
  getUserById,
  login,
  logout,
  refreshAccessToken, 
  register,
  reVerify,
  updateProfilePic,
  updateUserDetails,
  verify,
  verifyOTP,
} from "../controllers/user.js";
import {
  registerLimiter,
  verifyEmailLimiter,
  reVerifyLimiter,
  loginLimiter,
  forgotPasswordLimiter,
  verifyOTPLimiter,
  changePasswordLimiter,
  userLimiter,
  uploadLimiter,
  publicLimiter, 
} from "../middleware/rateLimiter.js";

const router = express.Router();

// Authentication
router.post("/register", registerLimiter, register);
router.post("/verify/:token", verifyEmailLimiter, verify);
router.post("/reVerify", reVerifyLimiter, reVerify);
router.post("/login", loginLimiter, login);
router.post("/refresh", publicLimiter, refreshAccessToken); 
router.post("/logout", isAuthenticated, logout);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/verify-otp/:email", verifyOTPLimiter, verifyOTP);
router.put("/change-password/:email", changePasswordLimiter, changePassword);

// Admin (personal data is hidden from the demo admin)
router.get("/get-all", isAuthenticated, isAdmin, userLimiter, maskForDemoAdmin, getAllUser);
router.get("/admin/:userId/details", isAuthenticated, isAdmin, userLimiter, maskForDemoAdmin, getAdminUserDetails);

// Profile (demo admin cannot change anything)
router.get("/get-user/:userId", isAuthenticated, userLimiter, maskForDemoAdmin, getUserById);
router.put("/profile/:id", isAuthenticated, restrictDemoAdmin, userLimiter, updateUserDetails);
router.put("/profile/:id/update-profile", isAuthenticated, restrictDemoAdmin, uploadLimiter, singleUpload, updateProfilePic);
router.delete("/profile/:id/delete-profile-pic", isAuthenticated, restrictDemoAdmin, uploadLimiter, deleteProfilePic);

export default router;