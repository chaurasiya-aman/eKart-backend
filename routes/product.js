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

const router = express.Router();

router.post(
  "/add",
  isAuthenticated,
  isAdmin,
  restrictDemoAdmin,
  multiUpload,
  addProduct
);

router.get("/all-products", getAllProduct);

router.delete(
  "/delete/:productId",
  isAuthenticated,
  isAdmin,
  restrictDemoAdmin,
  deleteProduct
);

router.put(
  "/edit/:productId",
  isAuthenticated,
  isAdmin,
  restrictDemoAdmin,
  multiUpload,
  updateProduct
);

router.get("/:id", getSingleProduct);

export default router;
