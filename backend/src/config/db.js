import mongoose from "mongoose";

export const USE_MONGO = Boolean(process.env.MONGO_URI);

export async function connectDB() {
  if (!USE_MONGO) {
    console.log("[db] MONGO_URI not set — running on the in-memory store (dev/demo mode).");
    return null;
  }
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("[db] Connected to MongoDB Atlas.");
    return mongoose.connection;
  } catch (err) {
    console.error("[db] Mongo connection failed, falling back to in-memory store:", err.message);
    return null;
  }
}
