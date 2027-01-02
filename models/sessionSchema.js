import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    refreshId: { type: String },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

sessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 20 * 24 * 60 * 60 });

export const Session = mongoose.model("Session", sessionSchema);
