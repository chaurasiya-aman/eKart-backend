import express from "express";
import { isAuthenticated } from "../middleware/isAuthenticate.js";
import {
  addToCart,
  clearCart,
  getCartProducts,
  removeCartItem,
  updateCartQuantity,
} from "../controllers/cart.js";
import { userLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

router.get("/", isAuthenticated, getCartProducts);
router.delete("/", isAuthenticated, userLimiter, clearCart);
router.post("/add", isAuthenticated, userLimiter, addToCart);
router.put("/update-qty", isAuthenticated, userLimiter, updateCartQuantity);
router.delete("/:productId", isAuthenticated, userLimiter, removeCartItem);

export default router;