import express from "express";
import "dotenv/config";
import cors from "cors";
import cookieParser from "cookie-parser";
import { mongoDB } from "./database/db.js";
import userRoute from "./routes/user.js";
import productRoute from "./routes/product.js";
import cartRoute from "./routes/cart.js";
import orderRoute from "./routes/order.js";
import chatRoute from "./routes/chat.js";

const app = express();
const PORT = process.env.PORT || 8080;

app.set("trust proxy", 3); 

// warns if Render's proxy chain ever changes
app.use((req, res, next) => {
  const cfIp = req.get("cf-connecting-ip");
  if (cfIp && req.ip !== cfIp) {
    console.warn("Proxy chain mismatch: check trust proxy");
  }
  next();
});

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Routes
app.use("/api/v1/chat", chatRoute);

app.use("/api/v1/user", userRoute);
app.use("/api/v1/product", productRoute);
app.use("/api/v1/cart", cartRoute);
app.use("/api/v1/orders", orderRoute);

app.use((err, req, res, next) => {
  const status = err.name === "MulterError" ? 400 : err.status || 500;
  if (status === 500) console.error(err);

  res.status(status).json({
    success: false,
    message: status === 500 ? "Something went wrong" : err.message,
  });
});
const startServer = async () => {
  try {
    await mongoDB();
    app.listen(PORT, () => {
      console.log(`Server listening at port ${PORT}`);
    });
  } catch (err) {
    console.error("Server failed to start:", err);
    process.exit(1);
  }
};

startServer();