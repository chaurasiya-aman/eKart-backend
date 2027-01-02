import express from "express";
import "dotenv/config";
import cors from "cors";
import { mongoDB } from "./database/db.js";
import userRoute from "./routes/user.js";
import productRoute from "./routes/product.js";
import cartRoute from "./routes/cart.js";
import orderRoute from "./routes/order.js";
import chatRoute from "./routes/chat.js";
import cookieParser from "cookie-parser";

const app = express();
// app.set("trust proxy", 1);
// app.use((req, res, next) => {
//   console.log("Socket IP:", req.socket.remoteAddress);
//   console.log("Express IP:", req.ip);
//   console.log("Forwarded For:", req.headers["x-forwarded-for"]);
//   console.log("CF Connecting IP:", req.headers["cf-connecting-ip"]);

//   next();
// });
const PORT = process.env.PORT || 8080;

app.use(express.json({ limit: "1mb" }));
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(cookieParser());

// Routes
app.use("/api/v1/chat", chatRoute);
app.use("/api/v1/user", userRoute);
app.use("/api/v1/product", productRoute);
app.use("/api/v1/cart", cartRoute);
app.use("/api/v1/orders", orderRoute); 

const startServer = async () => {
  try {
    await mongoDB();
    app.listen(PORT, () => {
      console.log(`Server listening at port ${PORT}`);
    });
  } catch (err) {
    console.error("Server failed to start:", err);
  }
};

startServer();
