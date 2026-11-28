import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);
// Reject query operators smuggled in through user input ({ $gt: "" } etc.).
mongoose.set("sanitizeFilter", true);

// Serverless functions are reused between invocations, so the connection
// promise is cached on the module instead of reconnecting per request.
let pending = null;

export function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose);
  if (!pending) {
    pending = mongoose
      .connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 })
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}
