import mongoose from "mongoose";

const { Schema } = mongoose;

const requirementSchema = new Schema(
  {
    text: { type: String, required: true },
    kind: { type: String, enum: ["required", "preferred", "responsibility"], required: true },
    match: { type: String, enum: ["strong", "partial", "missing"], required: true },
    similarity: { type: Number, required: true },
    evidence: {
      text: String,
      section: String,
    },
  },
  { _id: false }
);

const reportSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },

    role: {
      title: { type: String, default: "Untitled role" },
      company: { type: String, default: "" },
      seniority: { type: String, default: "" },
    },
    resumeName: { type: String, default: "" },
    jobDescription: { type: String, required: true },

    fitScore: { type: Number, min: 0, max: 100, required: true },
    fitBand: { type: String, required: true },
    verdict: { type: String, required: true },
    evidenceScore: { type: Number, min: 0, max: 100, required: true },
    coverage: {
      strong: { type: Number, default: 0 },
      partial: { type: Number, default: 0 },
      missing: { type: Number, default: 0 },
    },

    requirements: [requirementSchema],
    strengths: [{ _id: false, point: String, proof: String }],
    gaps: [{ _id: false, point: String, severity: { type: String, enum: ["critical", "moderate", "minor"] }, fix: String }],
    resumeEdits: [String],
    interviewQuestions: [String],

    thresholds: { strong: Number, partial: Number },
    models: { analysis: String, embedding: String },
    durationMs: Number,
  },
  { timestamps: true }
);

reportSchema.index({ user: 1, createdAt: -1 });

reportSchema.methods.toSummary = function toSummary() {
  return {
    id: this._id.toString(),
    role: this.role,
    resumeName: this.resumeName,
    fitScore: this.fitScore,
    fitBand: this.fitBand,
    evidenceScore: this.evidenceScore,
    coverage: this.coverage,
    createdAt: this.createdAt,
  };
};

reportSchema.methods.toDetail = function toDetail() {
  const doc = this.toObject({ versionKey: false });
  return {
    id: this._id.toString(),
    role: doc.role,
    resumeName: doc.resumeName,
    jobDescription: doc.jobDescription,
    fitScore: doc.fitScore,
    fitBand: doc.fitBand,
    verdict: doc.verdict,
    evidenceScore: doc.evidenceScore,
    coverage: doc.coverage,
    requirements: doc.requirements,
    strengths: doc.strengths,
    gaps: doc.gaps,
    resumeEdits: doc.resumeEdits,
    interviewQuestions: doc.interviewQuestions,
    thresholds: doc.thresholds,
    models: doc.models,
    durationMs: doc.durationMs,
    createdAt: doc.createdAt,
  };
};

export const Report = mongoose.models.Report || mongoose.model("Report", reportSchema);
