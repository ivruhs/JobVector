import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";

let client = null;

export function gemini() {
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
}

const isRateLimited = (error) =>
  (error?.status ?? error?.code) === 429 || /RESOURCE_EXHAUSTED/i.test(String(error?.message ?? ""));

/** Seconds the API asked us to wait ("retryDelay": "23s"), if it said. */
function retryDelaySeconds(error) {
  const match = String(error?.message ?? "").match(/retryDelay"?\s*:\s*"?(\d+(?:\.\d+)?)s/);
  return match ? Number(match[1]) : null;
}

/**
 * The free tier is limited per minute. Wait out a 429 and try again, but only
 * while the whole request still fits inside the serverless time limit.
 * `deadline` (epoch ms) is shared by every call in one analysis, so their
 * waits add up to one budget rather than one each.
 */
export async function withRateLimitRetry(
  task,
  { deadline, budgetMs = 35_000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}
) {
  deadline ??= Date.now() + budgetMs;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (!isRateLimited(error) || attempt >= 3) throw error;
      const waitMs = Math.max(1000, (retryDelaySeconds(error) ?? 8 * (attempt + 1)) * 1000 + 250);
      if (Date.now() + waitMs > deadline) throw error;
      if (process.env.NODE_ENV !== "test") console.warn(`Gemini rate limit hit; retrying in ${Math.round(waitMs / 1000)}s`);
      await sleep(waitMs);
    }
  }
}

/**
 * True when waiting won't help soon: the model's daily free allowance is spent
 * (quota ids say PerDay, or the API asks for a wait of minutes), it is
 * overloaded (503), or it is closed to this key (404). The caller should move
 * on to the next model rather than retry this one.
 */
export function shouldFallBack(error) {
  const status = error?.status ?? error?.code;
  const text = String(error?.message ?? "");
  if (status === 503 || status === 404) return true;
  if (!isRateLimited(error)) return false;
  const delay = retryDelaySeconds(error);
  return /PerDay/i.test(text) || (delay !== null && delay > 60);
}

/** Map provider failures to messages a user can act on. */
export function describeProviderError(error) {
  const status = error?.status ?? error?.code;
  const text = String(error?.message ?? "");
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(text)) {
    return { status: 503, message: "The AI service is at its free-tier limit right now. Try again in a minute." };
  }
  if (status === 401 || status === 403 || /API key/i.test(text)) {
    return { status: 502, message: "The server’s AI key was rejected. The site owner needs to check GEMINI_API_KEY." };
  }
  if (status === 404 || /not found|is not supported/i.test(text)) {
    return { status: 502, message: "The configured AI model isn’t available. The site owner needs to update GEMINI_MODEL." };
  }
  return { status: 502, message: "The AI service didn’t answer. Try again in a moment." };
}
