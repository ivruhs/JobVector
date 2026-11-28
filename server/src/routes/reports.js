import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Report } from "../models/Report.js";
import { requireAuth } from "../middleware/auth.js";
import { analysisLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { notFound } from "../lib/http.js";
import { normalizeText } from "../services/text.js";
import { runAnalysis } from "../services/pipeline.js";

export const RESUME_LIMIT = 20_000;
export const JD_LIMIT = 15_000;

const createSchema = z.object({
  resumeText: z
    .string()
    .transform(normalizeText)
    .pipe(
      z
        .string()
        .min(200, "The resume text is too short to analyse.")
        .max(RESUME_LIMIT, `Resume text is limited to ${RESUME_LIMIT.toLocaleString()} characters.`)
    ),
  jobDescription: z
    .string()
    .transform(normalizeText)
    .pipe(
      z
        .string()
        .min(150, "Paste the full job description. That’s too short to analyse.")
        .max(JD_LIMIT, `Job descriptions are limited to ${JD_LIMIT.toLocaleString()} characters.`)
    ),
  resumeName: z.string().trim().max(120).optional().default(""),
});

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  before: z.iso.datetime().optional(),
});

/** Only ever load a report through its owner, so ids can’t be used to read others' reports. */
async function ownedReport(req) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw notFound("That report doesn’t exist.");
  const report = await Report.findOne({ _id: id, user: req.user._id });
  if (!report) throw notFound("That report doesn’t exist.");
  return report;
}

const router = Router();
router.use(requireAuth);

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const { limit, before } = req.valid.query;
  const filter = { user: req.user._id, ...(before ? { createdAt: mongoose.trusted({ $lt: new Date(before) }) } : {}) };
  const reports = await Report.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .select("role resumeName fitScore fitBand evidenceScore coverage createdAt");
  const page = reports.slice(0, limit);
  res.json({
    reports: page.map((report) => report.toSummary()),
    nextCursor: reports.length > limit ? page.at(-1).createdAt.toISOString() : null,
  });
});

router.post("/", analysisLimiter, validate(createSchema), async (req, res) => {
  const { resumeText, jobDescription, resumeName } = req.body;
  const result = await runAnalysis({ resumeText, jobDescription });
  // The full resume text is not stored; only the short lines quoted as evidence.
  const report = await Report.create({ ...result, user: req.user._id, resumeName, jobDescription });
  res.status(201).json({ report: report.toDetail() });
});

router.get("/:id", async (req, res) => {
  const report = await ownedReport(req);
  res.json({ report: report.toDetail() });
});

router.delete("/:id", async (req, res) => {
  const report = await ownedReport(req);
  await report.deleteOne();
  res.status(204).end();
});

export default router;
