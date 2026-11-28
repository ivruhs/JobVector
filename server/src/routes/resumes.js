import { Router } from "express";
import multer from "multer";
import { requireAuth } from "../middleware/auth.js";
import { uploadLimiter } from "../middleware/security.js";
import { badRequest } from "../lib/http.js";
import { pdfToText } from "../services/pdf.js";

const upload = multer({
  storage: multer.memoryStorage(), // never written to disk
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== "application/pdf") return cb(badRequest("Upload your resume as a PDF."));
    cb(null, true);
  },
});

const router = Router();

// Extract text for the user to check before analysis. Nothing is stored here.
router.post("/parse", requireAuth, uploadLimiter, upload.single("resume"), async (req, res) => {
  if (!req.file) throw badRequest("Attach a PDF resume.");
  const { text, pages } = await pdfToText(req.file.buffer);
  res.json({
    text,
    pages,
    fileName: req.file.originalname.slice(0, 120),
  });
});

export default router;
