// Creates demo@example.com (password "demo password 1") with one sample report,
// so the interface can be explored without spending any Gemini quota.
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/config/db.js";
import { User } from "../src/models/User.js";
import { Report } from "../src/models/Report.js";

await connectDB();

const email = "demo@example.com";
await Report.deleteMany({ user: (await User.findOne({ email }))?._id });
await User.deleteOne({ email });
const user = await User.create({ name: "Demo User", email, passwordHash: await bcrypt.hash("demo password 1", 12) });

await Report.create({
  user: user._id,
  role: { title: "Backend Engineer", company: "Example Payments", seniority: "Mid" },
  resumeName: "example-resume.pdf",
  jobDescription:
    "Example Payments is hiring a Backend Engineer.\n\nYou will:\n- Build and run Node.js services that move money between banks\n- Design PostgreSQL schemas and tune slow queries\n- Mentor engineers through code review and pairing\n\nYou have:\n- 3+ years building Node.js services in production\n- Experience running services on AWS with infrastructure as code\n- A degree in computer science or equivalent experience\n\nNice to have:\n- Kafka or another event streaming platform\n- Experience in payments or fintech",
  fitScore: 74,
  fitBand: "Good fit",
  verdict:
    "You match the core of this role: Node.js services, PostgreSQL tuning and mentoring are all shown with numbers. The gaps are infrastructure as code and event streaming, which the posting treats as secondary.",
  evidenceScore: 68,
  coverage: { strong: 4, partial: 2, missing: 2 },
  thresholds: { strong: 0.68, partial: 0.655 },
  requirements: [
    { text: "Three or more years building Node.js services in production", kind: "required", match: "strong", similarity: 0.71, evidence: { text: "Built a reconciliation service in Node.js that settles card payments overnight", section: "Experience" } },
    { text: "Designs PostgreSQL schemas and tunes slow queries", kind: "required", match: "strong", similarity: 0.73, evidence: { text: "Cut p95 latency on the ledger API from 900ms to 180ms with indexes and caching", section: "Experience" } },
    { text: "Runs services on AWS with infrastructure as code", kind: "required", match: "partial", similarity: 0.667, evidence: { text: "Docker, AWS (ECS, S3), GitHub Actions", section: "Skills" } },
    { text: "Degree in computer science or equivalent experience", kind: "required", match: "strong", similarity: 0.76, evidence: { text: "B.Tech in Computer Science, 2021", section: "Education" } },
    { text: "Builds services that move money between banks", kind: "responsibility", match: "partial", similarity: 0.662, evidence: { text: "Built a reconciliation service in Node.js that settles card payments overnight", section: "Experience" } },
    { text: "Mentors engineers through code review and pairing", kind: "responsibility", match: "strong", similarity: 0.79, evidence: { text: "Mentored two junior engineers through code review", section: "Experience" } },
    { text: "Kafka or another event streaming platform", kind: "preferred", match: "missing", similarity: 0.62 },
    { text: "Experience in payments or fintech", kind: "preferred", match: "missing", similarity: 0.64 },
  ],
  strengths: [
    { point: "Production Node.js", proof: "A reconciliation service that settles card payments overnight." },
    { point: "Query performance", proof: "Latency on the ledger API cut from 900ms to 180ms." },
    { point: "Mentoring", proof: "Two junior engineers mentored through review." },
  ],
  gaps: [
    { point: "Infrastructure as code", severity: "moderate", fix: "Name the tool you used to define the ECS setup, if you wrote it." },
    { point: "Event streaming", severity: "minor", fix: "If you've used queues, say which and the volume they carried." },
  ],
  resumeEdits: [
    "Open the reconciliation bullet with the volume it settles each night.",
    "Move AWS from the skills list into the bullet where you deployed to it.",
  ],
  interviewQuestions: [
    "Walk through how the reconciliation service recovers from a failed settlement run.",
    "How would you introduce an event stream into the ledger without losing ordering?",
  ],
  models: { analysis: "gemini-3.6-flash", embedding: "gemini-embedding-001" },
  durationMs: 18400,
});

console.log(`Seeded ${email} / "demo password 1" with one report.`);
await mongoose.disconnect();
