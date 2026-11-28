import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Report } from "../src/models/Report.js";

let mongo;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp({ connect: async () => {} });
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Report.deleteMany({});
});

/** An agent that keeps cookies and sends the client header, like the real web app. */
function client() {
  const agent = request.agent(app);
  const withHeader = (method) => (url) => agent[method](url).set("X-JobVector", "1");
  return { get: withHeader("get"), post: withHeader("post"), put: withHeader("put"), patch: withHeader("patch"), delete: withHeader("delete") };
}

const account = { name: "Asha Rao", email: "Asha@Example.com", password: "correct horse battery" };

async function registered(details = account) {
  const c = client();
  const res = await c.post("/api/auth/register").send(details);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { c, user: res.body.user };
}

function seedReport(userId, overrides = {}) {
  return Report.create({
    user: userId,
    role: { title: "Backend Engineer", company: "Ledgerly", seniority: "Mid" },
    jobDescription: "x".repeat(200),
    fitScore: 72,
    fitBand: "Good fit",
    verdict: "You match most of it.",
    evidenceScore: 64,
    coverage: { strong: 3, partial: 1, missing: 1 },
    requirements: [{ text: "Node.js", kind: "required", match: "strong", similarity: 0.8, evidence: { text: "Built APIs", section: "Experience" } }],
    ...overrides,
  });
}

describe("platform", () => {
  test("health is public and sends security headers", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.headers["x-powered-by"], undefined);
    assert.equal(res.headers["x-content-type-options"], "nosniff");
  });

  test("state-changing requests without the client header are refused (CSRF)", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "a@b.co", password: "x" });
    assert.equal(res.status, 403);
  });

  test("unknown endpoints return JSON 404", async () => {
    const res = await request(app).get("/api/nope");
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, "not_found");
  });
});

describe("auth", () => {
  test("register sets an httpOnly cookie, never returns the hash, and normalises email", async () => {
    const c = client();
    const res = await c.post("/api/auth/register").send(account);
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, "asha@example.com");
    assert.equal(res.body.user.passwordHash, undefined);
    assert.match(res.headers["set-cookie"][0], /jv_session=.+; .*HttpOnly/i);

    const me = await c.get("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.user.name, "Asha Rao");
  });

  test("register validates input with a 400, not a 500", async () => {
    const res = await client().post("/api/auth/register").send({ name: "", email: "nope", password: "short" });
    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.fields.email);
  });

  test("duplicate email is a 409", async () => {
    await registered();
    const res = await client().post("/api/auth/register").send(account);
    assert.equal(res.status, 409);
  });

  test("login rejects NoSQL operator injection", async () => {
    await registered();
    const res = await client().post("/api/auth/login").send({ email: { $gt: "" }, password: { $gt: "" } });
    assert.equal(res.status, 400);
  });

  test("wrong password is a 401 with the same message as an unknown email", async () => {
    await registered();
    const wrong = await client().post("/api/auth/login").send({ email: account.email, password: "not the password" });
    const unknown = await client().post("/api/auth/login").send({ email: "ghost@example.com", password: "whatever123" });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.error.message, unknown.body.error.message);
  });

  test("a forged or tampered cookie is rejected", async () => {
    const res = await request(app).get("/api/auth/me").set("Cookie", "jv_session=eyJhbGciOiJub25lIn0.e30.");
    assert.equal(res.status, 401);
  });

  test("logout ends the session", async () => {
    const { c } = await registered();
    assert.equal((await c.post("/api/auth/logout")).status, 204);
    assert.equal((await c.get("/api/auth/me")).status, 401);
  });
});

describe("account", () => {
  test("changing email requires the current password", async () => {
    const { c } = await registered();
    const without = await c.patch("/api/account").send({ email: "new@example.com" });
    assert.equal(without.status, 400);
    const withIt = await c.patch("/api/account").send({ email: "new@example.com", currentPassword: account.password });
    assert.equal(withIt.status, 200);
    assert.equal(withIt.body.user.email, "new@example.com");
  });

  test("changing password ends other sessions but keeps this one", async () => {
    const { c } = await registered();
    const other = client();
    await other.post("/api/auth/login").send({ email: account.email, password: account.password });

    const res = await c.put("/api/account/password").send({ currentPassword: account.password, newPassword: "a brand new passphrase" });
    assert.equal(res.status, 204);
    assert.equal((await c.get("/api/auth/me")).status, 200);
    assert.equal((await other.get("/api/auth/me")).status, 401);
  });

  test("deleting the account removes its reports", async () => {
    const { c, user } = await registered();
    await seedReport(user.id);
    const res = await c.delete("/api/account").send({ currentPassword: account.password });
    assert.equal(res.status, 204);
    assert.equal(await User.countDocuments(), 0);
    assert.equal(await Report.countDocuments(), 0);
  });
});

describe("reports", () => {
  test("requires a session", async () => {
    assert.equal((await request(app).get("/api/reports")).status, 401);
  });

  test("lists only the caller’s reports, newest first, with cursor paging", async () => {
    const { c, user } = await registered();
    const { user: other } = await registered({ ...account, email: "other@example.com" });
    await seedReport(user.id, { createdAt: new Date("2026-01-01") });
    await seedReport(user.id, { createdAt: new Date("2026-02-01"), role: { title: "Newer" } });
    await seedReport(other.id);

    const first = await c.get("/api/reports?limit=1");
    assert.equal(first.status, 200);
    assert.equal(first.body.reports.length, 1);
    assert.equal(first.body.reports[0].role.title, "Newer");
    assert.ok(first.body.nextCursor);

    const second = await c.get(`/api/reports?limit=1&before=${encodeURIComponent(first.body.nextCursor)}`);
    assert.equal(second.body.reports.length, 1);
    assert.equal(second.body.nextCursor, null);
  });

  test("another user’s report can’t be read or deleted (IDOR)", async () => {
    const { user: owner } = await registered();
    const report = await seedReport(owner.id);
    const { c: intruder } = await registered({ ...account, email: "intruder@example.com" });

    assert.equal((await intruder.get(`/api/reports/${report.id}`)).status, 404);
    assert.equal((await intruder.delete(`/api/reports/${report.id}`)).status, 404);
    assert.equal(await Report.countDocuments(), 1);
  });

  test("malformed ids are a 404, not a crash", async () => {
    const { c } = await registered();
    assert.equal((await c.get("/api/reports/not-an-id")).status, 404);
  });

  test("create validates input lengths before calling the model", async () => {
    const { c } = await registered();
    const res = await c.post("/api/reports").send({ resumeText: "too short", jobDescription: "also short" });
    assert.equal(res.status, 400);
  });

  test("resume upload refuses a non-PDF that claims to be one", async () => {
    const { c } = await registered();
    const res = await c
      .post("/api/resumes/parse")
      .attach("resume", Buffer.from("<script>alert(1)</script>"), { filename: "cv.pdf", contentType: "application/pdf" });
    assert.equal(res.status, 400);
    assert.match(res.body.error.message, /isn’t a PDF/);
  });
});
