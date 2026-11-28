import { z } from "zod";

// A comma-separated list. The default is applied to the raw string, before
// the split: zod skips transforms for values supplied by .default().
const csv = (fallback = "") =>
  z
    .string()
    .default(fallback)
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim().replace(/\/$/, ""))
        .filter(Boolean)
    );

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8000),

  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters (use `openssl rand -hex 32`)"),
  JWT_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),

  // Comma separated list of browser origins allowed to call the API directly.
  // Not needed when the client proxies /api through its own domain.
  CORS_ORIGINS: csv(),
  // "lax" works when the client proxies /api (same-origin). Use "none" only for
  // a cross-origin deployment, which also requires HTTPS.
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),

  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  // Tried in order when the main model's free daily allowance is used up or it
  // is overloaded. Each free model has its own quota, so the chain adds capacity.
  GEMINI_FALLBACK_MODELS: csv("gemini-3.6-flash,gemini-3.8-flash"),
  GEMINI_EMBEDDING_MODEL: z.string().default("gemini-embedding-001"),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().min(128).max(3072).default(768),

  // Cosine similarity calibration for the evidence map, measured on
  // gemini-embedding-001 in retrieval mode (see README, "Calibration").
  // A requirement whose closest resume line scores >= STRONG is "shown",
  // >= PARTIAL is "partly shown", anything lower is "not found".
  MATCH_STRONG: z.coerce.number().min(0).max(1).default(0.68),
  MATCH_PARTIAL: z.coerce.number().min(0).max(1).default(0.655),

  ANALYSES_PER_HOUR: z.coerce.number().int().min(1).default(10),
});

function load() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return Object.freeze(parsed.data);
}

export const env = load();
export const isProd = env.NODE_ENV === "production";
