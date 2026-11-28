import { env } from "../config/env.js";
import { HttpError } from "../lib/http.js";
import { analyse, fitBand } from "./analyst.js";
import { embed } from "./embeddings.js";
import { describeProviderError } from "./gemini.js";
import { matchRequirements } from "./matcher.js";
import { matchCandidates, segmentResume } from "./segment.js";

/**
 * One analysis, start to finish:
 *  1. split the resume into evidence units (local, deterministic)
 *  2. in parallel: the model reads both documents and writes the report and
 *     the job’s requirement list; the resume units are embedded
 *  3. the requirements are embedded and each is matched to its closest unit
 */
// Vercel stops a function at 60s; rate-limit waits must all finish well before.
const RETRY_BUDGET_MS = 25_000;

export async function runAnalysis({ resumeText, jobDescription }) {
  const started = Date.now();
  const deadline = started + RETRY_BUDGET_MS;
  const units = segmentResume(resumeText);
  if (units.length < 3) {
    throw new HttpError(422, "We couldn’t find enough content in that resume to compare. Check the extracted text.", {
      code: "resume_too_thin",
    });
  }

  try {
    const candidates = matchCandidates(units);
    const [report, unitVectors] = await Promise.all([
      analyse({ resumeText, jobDescription }, { deadline }),
      embed(candidates.map((candidate) => candidate.embedText), "document", { deadline }),
    ]);

    if (!report.looksLikeJobDescription) {
      throw new HttpError(422, "That doesn’t read like a job description. Paste the full posting.", { code: "not_a_jd" });
    }
    if (!report.looksLikeResume) {
      throw new HttpError(422, "That doesn’t read like a resume. Check the extracted text.", { code: "not_a_resume" });
    }

    const readMs = Date.now() - started;
    const thresholds = { strong: env.MATCH_STRONG, partial: env.MATCH_PARTIAL };
    const requirementVectors = await embed(report.requirements.map((item) => item.text), "query", { deadline });
    const matched = matchRequirements({
      requirements: report.requirements,
      requirementVectors,
      units: candidates,
      unitVectors,
      thresholds,
    });

    if (env.NODE_ENV !== "test") {
      console.info(`analysis: read+embed ${readMs}ms, requirements ${Date.now() - started - readMs}ms, total ${Date.now() - started}ms`);
    }

    return {
      role: report.role,
      fitScore: report.fitScore,
      fitBand: fitBand(report.fitScore),
      verdict: report.verdict,
      evidenceScore: matched.evidenceScore,
      coverage: matched.coverage,
      requirements: matched.requirements,
      strengths: report.strengths,
      gaps: report.gaps,
      resumeEdits: report.resumeEdits,
      interviewQuestions: report.interviewQuestions,
      thresholds,
      models: { analysis: report.model, embedding: env.GEMINI_EMBEDDING_MODEL },
      durationMs: Date.now() - started,
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error("Analysis pipeline failed:", error);
    const { status, message } = describeProviderError(error);
    throw new HttpError(status, message, { code: "analysis_failed" });
  }
}
