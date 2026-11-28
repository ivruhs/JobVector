import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { env } from "../config/env.js";
import { forbidden } from "../lib/http.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF guard. Every state-changing request must carry the X-JobVector header.
 * Browsers will not let another site attach a custom header without a CORS
 * preflight, and the preflight only succeeds for allow-listed origins.
 */
export function requireClientHeader(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.get("x-jobvector") !== "1") return next(forbidden("Missing client header."));
  next();
}

const skip = () => env.NODE_ENV === "test";

const limitMessage = (message) => ({ error: { code: "rate_limited", message } });

/**
 * Credential endpoints: keyed on IP *and* the account being tried, so a
 * proxy that funnels many users through one IP can’t lock them all out,
 * while brute force against one account is still capped.
 * Note: in-memory, so the window is per serverless instance.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => {
    const target = req.user?.id ?? String(req.body?.email ?? "").trim().toLowerCase().slice(0, 254);
    return `${ipKeyGenerator(req.ip)}|${target}`;
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip,
  message: limitMessage("Too many attempts. Wait a few minutes and try again."),
});

/** Each analysis spends the shared Gemini free-tier quota, so it is limited per account. */
export const analysisLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.ANALYSES_PER_HOUR,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
  message: limitMessage(`You can run ${env.ANALYSES_PER_HOUR} analyses an hour. Try again later.`),
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
  message: limitMessage("Too many uploads this hour. Try again later."),
});
