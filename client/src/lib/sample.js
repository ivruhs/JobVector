// A worked example for the landing page, rendered by the same components as a
// real report. Every value is illustrative and labelled as a sample on screen.
export const sampleReport = {
  role: { title: "Backend Engineer", company: "Example Payments", seniority: "Mid" },
  fitScore: 74,
  fitBand: "Good fit",
  evidenceScore: 68,
  coverage: { strong: 3, partial: 1, missing: 1 },
  thresholds: { strong: 0.68, partial: 0.655 },
  requirements: [
    {
      text: "Three or more years building Node.js services",
      kind: "required",
      match: "strong",
      similarity: 0.76,
      evidence: { text: "Built a reconciliation service in Node.js that settles card payments overnight", section: "Experience" },
    },
    {
      text: "Designs PostgreSQL schemas and tunes slow queries",
      kind: "required",
      match: "strong",
      similarity: 0.73,
      evidence: { text: "Cut p95 latency on the ledger API by adding indexes and caching", section: "Experience" },
    },
    {
      text: "Runs services on AWS with infrastructure as code",
      kind: "required",
      match: "partial",
      similarity: 0.667,
      evidence: { text: "Docker, AWS (ECS, S3), GitHub Actions", section: "Skills" },
    },
    {
      text: "Mentors engineers through review and pairing",
      kind: "responsibility",
      match: "strong",
      similarity: 0.79,
      evidence: { text: "Mentored two junior engineers through code review", section: "Experience" },
    },
    { text: "Experience with Kafka or another event stream", kind: "preferred", match: "missing", similarity: 0.62 },
  ],
};

export const sampleExtract = `EXPERIENCE
Software Engineer, Example Fintech
• Built a reconciliation service in Node.js that settles card payments overnight
• Cut p95 latency on the ledger API by adding indexes and caching
SKILLS
Node.js, TypeScript, PostgreSQL, Redis`;

export const sampleGaps = [
  { point: "No event streaming", severity: "moderate", fix: "If you’ve used queues, name them and the volume they carried." },
  { point: "Infrastructure as code not shown", severity: "minor", fix: "Say which ECS setup you wrote, and in what tool." },
];

// The separation plates on the landing page: resume lines (blue drum) and the
// requirements that land on them (pink drum). `on` is the line a requirement
// matched; a requirement with no line prints its pink on an empty row.
export const sampleSheet = {
  lines: [
    "Backend engineer, four years on payment systems",
    "Built a reconciliation service in Node.js",
    "Cut ledger API latency with indexes and caching",
    "Deployed services to AWS ECS with Docker",
    "Mentored two junior engineers through review",
    "",
    "B.Tech in Computer Science, 2021",
  ],
  requirements: [
    { text: "Node.js services", on: 1, width: 0.72 },
    { text: "PostgreSQL tuning", on: 2, width: 0.88 },
    { text: "Runs on AWS", on: 3, width: 0.6 },
    { text: "Mentors engineers", on: 4, width: 0.8 },
    { text: "Kafka streaming", on: 5, width: 0.55, missing: true },
  ],
};
