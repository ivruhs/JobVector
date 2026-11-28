import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requireClientHeader } from "./middleware/security.js";
import authRoutes from "./routes/auth.js";
import accountRoutes from "./routes/account.js";
import resumeRoutes from "./routes/resumes.js";
import reportRoutes from "./routes/reports.js";

export function createApp({ connect = connectDB } = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Vercel / Render sit behind one proxy hop
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => callback(null, !origin || env.CORS_ORIGINS.includes(origin)),
      credentials: true,
      allowedHeaders: ["Content-Type", "X-JobVector"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      maxAge: 600,
    })
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => res.json({ ok: true }));

  app.use("/api", requireClientHeader, async (_req, _res, next) => {
    await connect();
    next();
  });
  app.use("/api/auth", authRoutes);
  app.use("/api/account", accountRoutes);
  app.use("/api/resumes", resumeRoutes);
  app.use("/api/reports", reportRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
