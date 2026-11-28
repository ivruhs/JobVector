import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeText } from "../src/services/text.js";
import { detectSection, matchCandidates, segmentResume } from "../src/services/segment.js";
import { classify, credit, matchRequirements } from "../src/services/matcher.js";
import { normalize, request as embeddingRequest } from "../src/services/embeddings.js";
import { fitBand } from "../src/services/analyst.js";
import { isPdf } from "../src/services/pdf.js";
import { shouldFallBack, withRateLimitRetry } from "../src/services/gemini.js";
import { env } from "../src/config/env.js";

const RESUME = `Asha Rao
asha@example.com | +91 98765 43210 | github.com/asha

SUMMARY
Backend engineer with four years building payment systems in Node.js.

EXPERIENCE
Software Engineer, Ledgerly (2022 - Present)
\u2022 Built a reconciliation service in Node.js and PostgreSQL that settles 2M transactions a day.
\u2022 Cut p95 API latency from 900ms to 180ms by adding Redis caching and query indexes.
\u2022 Mentored three junior engineers through code review and pairing.

SKILLS
Node.js, TypeScript, PostgreSQL, Redis
Docker, AWS (ECS, S3), GitHub Actions

EDUCATION
B.Tech in Computer Science, NIT Trichy, 2021`;

test("normalizeText strips icon-font glyphs, mojibake and control characters", () => {
  const input = "Led \uE001team\u0007 \u00E2\u20AC\u201C shipped\u00A0fast\r\n\r\n\r\n\r\nNext";
  assert.equal(normalizeText(input), "Led team - shipped fast\n\nNext");
});

test("detectSection recognises common headings and ignores sentences", () => {
  assert.equal(detectSection("WORK EXPERIENCE"), "Experience");
  assert.equal(detectSection("Technical Skills:"), "Skills");
  assert.equal(detectSection("Projects"), "Projects");
  assert.equal(detectSection("Built a reconciliation service"), null);
});

test("segmentResume yields tagged evidence units and drops contact details", () => {
  const units = segmentResume(normalizeText(RESUME));
  const bySection = (name) => units.filter((unit) => unit.section === name);

  assert.ok(bySection("Experience").some((unit) => unit.text.startsWith("Built a reconciliation service")));
  assert.ok(bySection("Experience").every((unit) => !unit.text.startsWith("\u2022")));
  assert.ok(bySection("Skills").some((unit) => unit.text.includes("Redis")));
  assert.ok(units.every((unit) => !unit.text.includes("@example.com")));
});

test("matchCandidates adds each clause of a multi-fact unit, quoting the whole unit", () => {
  const unit = { text: "Deployed services to AWS ECS with Docker; wrote alarms and runbooks for on-call", section: "Experience" };
  const candidates = matchCandidates([unit, { text: "Mentored two junior engineers", section: "Experience" }]);
  assert.equal(candidates.length, 4);
  assert.deepEqual(
    candidates.map((c) => c.embedText),
    [unit.text, "Deployed services to AWS ECS with Docker", "wrote alarms and runbooks for on-call", "Mentored two junior engineers"]
  );
  assert.ok(candidates.slice(0, 3).every((c) => c.text === unit.text));
});

test("classify and credit follow the thresholds", () => {
  const thresholds = { strong: 0.72, partial: 0.58 };
  assert.equal(classify(0.8, thresholds), "strong");
  assert.equal(classify(0.6, thresholds), "partial");
  assert.equal(classify(0.3, thresholds), "missing");
  assert.equal(credit(0.9, thresholds), 1);
  assert.equal(credit(0.4, thresholds), 0);
  const mid = credit(0.65, thresholds);
  assert.ok(mid > 0 && mid < 1);
});

test("matchRequirements picks the closest unit and weights required items most", () => {
  const units = [
    { text: "Built APIs in Node.js", section: "Experience" },
    { text: "Led a design team", section: "Experience" },
  ];
  const unitVectors = [normalize([1, 0, 0]), normalize([0, 1, 0])];
  const requirements = [
    { text: "Node.js APIs", kind: "required" },
    { text: "Kubernetes", kind: "preferred" },
  ];
  const requirementVectors = [normalize([0.95, 0.05, 0]), normalize([0, 0, 1])];

  const result = matchRequirements({
    requirements,
    requirementVectors,
    units,
    unitVectors,
    thresholds: { strong: 0.72, partial: 0.58 },
  });

  assert.equal(result.requirements[0].match, "strong");
  assert.equal(result.requirements[0].evidence.text, "Built APIs in Node.js");
  assert.equal(result.requirements[1].match, "missing");
  assert.equal(result.requirements[1].evidence, undefined);
  assert.deepEqual(result.coverage, { strong: 1, partial: 0, missing: 1 });
  // required (weight 1) fully met, preferred (0.4) missing: 1 / 1.4
  assert.equal(result.evidenceScore, Math.round((1 / 1.4) * 100));
});

test("embedding requests send one Content per text, so the model returns one vector each", () => {
  const body = embeddingRequest(["Built APIs in Node.js", "Led a design team"], "document");
  assert.equal(body.contents.length, 2);
  assert.ok(body.contents.every((content) => Array.isArray(content.parts) && content.parts.length === 1));
  assert.match(body.contents[0].parts[0].text, /Built APIs in Node\.js$/);
});

test("requirements embed as retrieval queries, resume lines as documents", () => {
  assert.equal(embeddingRequest(["x"], "query").config.taskType, "RETRIEVAL_QUERY");
  assert.equal(embeddingRequest(["x"], "document").config.taskType, "RETRIEVAL_DOCUMENT");
});

test("a 429 is waited out and retried, other errors are not", async () => {
  const waits = [];
  const sleep = async (ms) => waits.push(ms);
  let calls = 0;
  const flaky = async () => {
    calls += 1;
    if (calls < 3) throw Object.assign(new Error('quota "retryDelay": "2s"'), { status: 429 });
    return "ok";
  };
  assert.equal(await withRateLimitRetry(flaky, { sleep }), "ok");
  assert.equal(calls, 3);
  assert.deepEqual(waits, [2250, 2250]);

  let failures = 0;
  const broken = async () => {
    failures += 1;
    throw Object.assign(new Error("bad key"), { status: 401 });
  };
  await assert.rejects(withRateLimitRetry(broken, { sleep }), /bad key/);
  assert.equal(failures, 1);
});

test("a retry that would overrun the time budget gives up instead", async () => {
  const limited = async () => {
    throw Object.assign(new Error('quota "retryDelay": "50s"'), { status: 429 });
  };
  await assert.rejects(withRateLimitRetry(limited, { sleep: async () => {}, budgetMs: 35_000 }), /quota/);
});

test("calls in one analysis share a single retry deadline", async () => {
  const limited = async () => {
    throw Object.assign(new Error('quota "retryDelay": "5s"'), { status: 429 });
  };
  // Only 3s of the shared budget is left, so a 5s wait is refused at once.
  const started = Date.now();
  await assert.rejects(withRateLimitRetry(limited, { deadline: Date.now() + 3000, sleep: async () => {} }), /quota/);
  assert.ok(Date.now() - started < 1000);
});

test("a spent daily quota or an overloaded model falls back; a per-minute limit does not", () => {
  const perDay = Object.assign(new Error('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier","retryDelay":"1200s"}'), { status: 429 });
  const perMinute = Object.assign(new Error('{"quotaId":"GenerateRequestsPerMinute","retryDelay":"8s"}'), { status: 429 });
  assert.equal(shouldFallBack(perDay), true);
  assert.equal(shouldFallBack(Object.assign(new Error("high demand"), { status: 503 })), true);
  assert.equal(shouldFallBack(Object.assign(new Error("no longer available"), { status: 404 })), true);
  assert.equal(shouldFallBack(perMinute), false);
  assert.equal(shouldFallBack(Object.assign(new Error("bad key"), { status: 401 })), false);
});

test("list settings parse to arrays, defaults included", () => {
  assert.deepEqual(env.GEMINI_FALLBACK_MODELS, ["gemini-3.6-flash", "gemini-3.8-flash"]);
  assert.ok(Array.isArray(env.CORS_ORIGINS));
});

test("fitBand maps scores to bands", () => {
  assert.equal(fitBand(92), "Strong fit");
  assert.equal(fitBand(70), "Good fit");
  assert.equal(fitBand(55), "Partial fit");
  assert.equal(fitBand(30), "Weak fit");
  assert.equal(fitBand(5), "Poor fit");
});

test("isPdf checks magic bytes, not the claimed mimetype", () => {
  assert.equal(isPdf(Buffer.from("%PDF-1.7\n...")), true);
  assert.equal(isPdf(Buffer.from("<html>not a pdf</html>")), false);
});
