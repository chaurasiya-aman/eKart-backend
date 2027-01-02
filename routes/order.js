import express from "express";
import {
  createDemoOrder,
  getAdminOrders,
  getMyOrders,
  updateOrderStatus,
} from "../controllers/order.js";
import { isAdmin, isAuthenticated } from "../middleware/isAuthenticate.js";
import { restrictDemoAdmin } from "../middleware/restrictDemoAdmin.js";
import { maskForDemoAdmin } from "../middleware/maskForDemoAdmin.js";
import { userLimiter, orderLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

// User
router.post("/demo", isAuthenticated, orderLimiter, createDemoOrder);
router.get("/mine", isAuthenticated, userLimiter, getMyOrders);

// Admin
router.get("/admin", isAuthenticated, isAdmin, userLimiter, maskForDemoAdmin, getAdminOrders);
router.patch("/admin/:orderId/status", isAuthenticated, isAdmin, restrictDemoAdmin, userLimiter, updateOrderStatus);

export default router;