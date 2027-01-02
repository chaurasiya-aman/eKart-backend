import express from "express";
import {
  addProduct,
  deleteProduct,
  getAllProduct,
  getSingleProduct,
  updateProduct,
} from "../controllers/product.js";
import { isAdmin, isAuthenticated } from "../middleware/isAuthenticate.js";
import { multiUpload } from "../middleware/multer.js";
import { restrictDemoAdmin } from "../middleware/restrictDemoAdmin.js";
import {
  publicLimiter,
  userLimiter,
  uploadLimiter,
} from "../middleware/rateLimiter.js";

const router = express.Router();

// Admin
router.post("/add", isAuthenticated, isAdmin, restrictDemoAdmin, uploadLimiter, multiUpload, addProduct);
router.put("/edit/:productId", isAuthenticated, isAdmin, restrictDemoAdmin, uploadLimiter, multiUpload, updateProduct);
router.delete("/delete/:productId", isAuthenticated, isAdmin, restrictDemoAdmin, userLimiter, deleteProduct);

// Public
router.get("/all-products", publicLimiter, getAllProduct);
router.get("/:id", publicLimiter, getSingleProduct);

export default router;