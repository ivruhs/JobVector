import { env } from "../config/env.js";
import { gemini, withRateLimitRetry } from "./gemini.js";

const BATCH = 100;

/**
 * Requirements are embedded as search queries and resume lines as the
 * documents that might answer them. This asymmetric "retrieval" framing
 * separated real evidence from look-alikes far better than symmetric
 * similarity in calibration (see README, "Calibration").
 *
 * gemini-embedding-001 takes the task as `taskType`; gemini-embedding-2 takes
 * it as a text prefix. Each text must be its own Content object: the
 * multimodal gemini-embedding-2 folds a plain array of strings into ONE input.
 *
 * @param {string[]} texts
 * @param {"query" | "document"} role
 */
export function request(texts, role) {
  const legacy = env.GEMINI_EMBEDDING_MODEL.includes("embedding-001");
  const prefix = legacy ? "" : role === "query" ? "task: search result | query: " : "title: none | text: ";
  return {
    model: env.GEMINI_EMBEDDING_MODEL,
    contents: texts.map((text) => ({ parts: [{ text: prefix + text }] })),
    config: {
      outputDimensionality: env.EMBEDDING_DIMENSIONS,
      ...(legacy ? { taskType: role === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT" } : {}),
    },
  };
}

export function normalize(vector) {
  let sum = 0;
  for (const value of vector) sum += value * value;
  const magnitude = Math.sqrt(sum);
  return magnitude === 0 ? vector.map(() => 0) : vector.map((value) => value / magnitude);
}

/**
 * @param {string[]} texts
 * @param {"query" | "document"} role
 * @param {{ deadline?: number }} [options] shared retry deadline for the analysis
 */
export async function embed(texts, role, { deadline } = {}) {
  const vectors = [];
  for (let start = 0; start < texts.length; start += BATCH) {
    const batch = texts.slice(start, start + BATCH);
    const response = await withRateLimitRetry(() => gemini().models.embedContent(request(batch, role)), { deadline });
    const values = response.embeddings?.map((item) => item.values ?? []) ?? [];
    if (values.length !== batch.length || values.some((v) => v.length === 0)) {
      throw Object.assign(new Error("Embedding response was incomplete"), { status: 502 });
    }
    vectors.push(...values.map(normalize));
  }
  return vectors;
}
