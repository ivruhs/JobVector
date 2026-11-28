<div align="center">

# JobVector

**Your resume, read against the posting.**

JobVector breaks a job posting into single requirements, finds the line in your resume that proves each one, and measures how close it comes. You get a fit score, an evidence map, the gaps that matter and honest edits to close them.

[**Live demo**](https://job-vector.vercel.app) · [Test samples](samples/README.md) · [How it works](#how-it-works) · [Run it locally](#run-it-locally)

[![CI](https://github.com/ivruhs/JobVector/actions/workflows/ci.yml/badge.svg)](https://github.com/ivruhs/JobVector/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React-19-20232a?logo=react)
![Express 5](https://img.shields.io/badge/Express-5-000000?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?logo=google&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?logo=vercel)

<img src="docs/screenshots/landing.jpg" alt="JobVector landing page: the headline 'Your resume, read against the posting' beside a sample report with fit score 74 and requirement-by-requirement similarity rulers" width="100%">

</div>

## Screenshots

| A finished report | The analysis running |
| --- | --- |
| <img src="docs/screenshots/report.jpg" alt="A report for a Senior Frontend Engineer role: fit score 90, evidence score 95, and each requirement beside the resume line that proves it, with a similarity ruler" width="100%"> | <img src="docs/screenshots/analysing.jpg" alt="The new-analysis screen at 50 percent, on the stage 'Splitting the posting into single requirements', with a five-step checklist" width="100%"> |
| Every requirement beside its closest resume line, the cosine similarity on a ruler, and a verdict. | A live progress panel walks through each stage while Gemini reads both documents. |

<img src="docs/screenshots/how-it-works.jpg" alt="Three printing plates: the posting's requirements as pink bars, the resume's lines in blue, and both overprinted, where matches print purple and an unmatched requirement is left as a pink gap" width="100%">

<p align="center"><sub>The landing page explains the method with risograph "plates": the posting prints in pink, the resume in blue, and the match prints purple where they cross.</sub></p>

## What a report contains

- **Fit score (0 to 100).** Gemini grades the match against a fixed rubric: 85 and up meets nearly every must-have with proof, under 25 is a different field.
- **Evidence score (0 to 100).** A separate, mechanical figure computed from embeddings: the weighted share of requirements with a close line in the resume (required 1.0, duties 0.6, nice-to-haves 0.4).
- **The evidence map.** Each requirement beside the closest resume line, its cosine similarity and a verdict of shown, partly shown or not found, filterable and printable.
- **Gaps** graded by severity, each with one concrete fix, plus **strengths** with where the resume shows them, **resume edits** that stay truthful, and **interview questions** that probe the gaps.

## Features

- **PDF in, text out.** Upload or drop a PDF anywhere on the page. The text is extracted in memory and shown to you to correct before anything is scored.
- **Saved history.** Reports are kept per account, with cursor-paged history, deletion and print-to-PDF.
- **One resume, many postings.** The last resume stays loaded in the browser tab, so comparing it against several postings takes one upload.
- **Clear states everywhere.** Skeleton loading, empty and error states, a staged progress panel, field-level validation, and plain-language errors for wrong passwords, rate limits and busy AI models.
- **Account controls.** Change name, email or password, sign out of every device, or delete the account and all its reports.
- **Accessible and responsive.** Keyboard reachable, visible focus, reduced-motion support, and layouts that restack for phones.
- **Free to run.** MongoDB Atlas M0, the Gemini API free tier and Vercel Hobby. No paid service anywhere.

## How it works

```
PDF ──► text (unpdf, in memory) ──► you check and edit the text
                                             │
                   ┌─────────────────────────┴──────────────────────────┐
                   ▼                                                    ▼
  resume split into evidence units                  Gemini reads both documents
  (bullets, sentences, skill lines,                 (structured JSON, validated with zod):
  tagged by section, contact lines dropped)         role, 6 to 16 atomic requirements,
                   │                                fit score, strengths, gaps, edits
                   ▼                                                    │
  units embedded as retrieval documents ◄── requirements embedded as queries
  (gemini-embedding-001; multi-fact bullets also matched clause by clause)
                   │
                   ▼
  cosine similarity, every requirement × every unit ──► closest line per requirement
                   │                                    shown ≥ 0.68, partly ≥ 0.655
                   ▼
      report saved to MongoDB (the full resume text is never stored)
```

- The model call and the resume embeddings run **in parallel**; a typical analysis takes about 5 seconds.
- Vectors are L2-normalised, so cosine similarity is a dot product computed in memory. There is **no vector database** to run.
- **Model fallback.** The report is written by `gemini-3.5-flash-lite`. If its free daily allowance runs out or it is overloaded, the request moves on to `gemini-3.6-flash`, then `gemini-3.8-flash`; each has its own quota. The report records which model wrote it.
- **Rate limits** are waited out and retried within one shared time budget, so a request always finishes inside the serverless limit, or explains that the free tier is busy.

### Calibration

Embedding similarities are not percentages: every model packs them into its own narrow band, so the thresholds were measured rather than guessed. One resume was run against three postings (a close match, a neighbouring field and an unrelated one), and each of the 30 extracted requirements was labelled by hand. Four setups were compared on how well the closest-line similarity separates "shown" from "not shown":

| Embedding setup | AUC |
| --- | --- |
| `gemini-embedding-2`, symmetric similarity | 0.953 |
| `gemini-embedding-2`, retrieval (query vs document) | 0.979 |
| `gemini-embedding-001`, symmetric similarity | 0.953 |
| **`gemini-embedding-001`, retrieval** | **1.000** |

Retrieval framing wins because the question really is asymmetric: which line of the resume answers this requirement. On that setup every shown requirement scored 0.661 or more and every unshown one 0.650 or less, which set the thresholds. Thirty items is a small sample, so verdicts near the line deserve a human look; the fit score, which reads both documents whole, is the better single number.

## Tech stack

| Layer | Choice |
| --- | --- |
| Client | React 19, React Router 7, Redux Toolkit Query, Vite, hand-written CSS on design tokens |
| Server | Node 20+, Express 5, Mongoose 9, zod, unpdf, multer, helmet, express-rate-limit |
| AI | Google Gemini API: `gemini-3.5-flash-lite` (with fallbacks) for analysis, `gemini-embedding-001` for vectors |
| Data | MongoDB Atlas, free M0 cluster |
| Hosting | Vercel Hobby: a static client and a serverless API, one domain |
| Quality | `node:test`, supertest and mongodb-memory-server (34 tests), ESLint, GitHub Actions CI |

## Security

- **Sessions** are a signed JWT (HS256, algorithm pinned) in an `httpOnly`, `SameSite=Lax`, `Secure` cookie. Nothing auth-related lives in `localStorage`.
- **Token versioning.** Changing the password or signing out everywhere invalidates every other session at once.
- **CSRF.** Every state-changing request must carry an `X-JobVector` header, which a cross-site form can't send and a cross-origin script can't send past the CORS allow-list.
- **First-party cookies.** The client proxies `/api` to the server through Vercel rewrites, so the session cookie is never third-party.
- **Validation.** Every route parses its input with zod, and Mongoose `sanitizeFilter` blocks query-operator injection: `{"$gt": ""}` in a login body is a 400, not a bypass.
- **Ownership.** Reports are only loaded by `{ _id, user }`, so guessing another report's id returns 404 (tested).
- **Passwords** are bcrypt with cost 12, at least 10 characters, capped at bcrypt's 72-byte limit. Sign-in takes the same time and returns the same message whether or not an email is registered.
- **Re-authentication** is required to change the email or password, or to delete the account.
- **Rate limits** on sign-in (per IP and account), uploads and analyses (per account).
- **Uploads** stay in memory, are capped at 5 MB and 6 pages, and must start with the PDF magic bytes whatever their declared type.
- **Prompt injection.** Both documents are passed as delimited, untrusted data, and the model's JSON is schema-validated and clamped before it is saved.
- **Headers.** Helmet on the API; a strict Content Security Policy, `X-Frame-Options: DENY` and a referrer policy on the client.
- **Privacy.** The PDF is never written to disk and the full resume text is never stored, only the short lines quoted as evidence.

> Gemini's free tier allows Google to use inputs to improve its products. The landing page says so; move to a paid key if that matters for your users.

## Run it locally

You need Node 20 or newer and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/ivruhs/JobVector.git
cd JobVector

# 1. Server
cd server
npm install
cp .env.example .env     # set JWT_SECRET (openssl rand -hex 32) and GEMINI_API_KEY
npm run dev:db           # optional: in-memory MongoDB, prints the MONGO_URI to use
npm run seed:demo        # optional: demo@example.com / "demo password 1" with a sample report
npm run dev              # http://localhost:8000

# 2. Client, in a second terminal
cd client
npm install
npm run dev              # http://localhost:5173, proxies /api to :8000
```

Four fictional resume PDFs and six job postings are in [`samples/`](samples/README.md), with the results to expect from each pair and edge cases to try.

### Tests

```bash
cd server && npm test                  # 34 tests: auth, CSRF, IDOR, validation, uploads, scoring, retries, fallback
cd client && npm run lint && npm run build
```

## Deploy (free)

1. **Database.** Create a MongoDB Atlas M0 cluster and a database user, and allow access from anywhere (`0.0.0.0/0`), since Vercel has no fixed IPs.
2. **Server.** Import the repo on Vercel with root directory `server`. Set `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY` and `NODE_ENV=production`.
3. **Client.** Import the repo again with root directory `client`, and point the `/api/:path*` rewrite in `client/vercel.json` at the server's URL.

No CORS or cookie settings are needed with the proxy. For a cross-origin setup instead, set `CORS_ORIGINS` and `COOKIE_SAMESITE=none` on the server and `VITE_API_URL` on the client.

<details>
<summary><b>Configuration</b></summary>

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGO_URI` | | MongoDB connection string |
| `JWT_SECRET` | | At least 32 characters |
| `GEMINI_API_KEY` | | Google AI Studio key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Model that writes the report |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.6-flash,gemini-3.8-flash` | Tried in order when the main model's quota runs out or it is overloaded |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-001` | Embedding model; recalibrate the thresholds if you switch |
| `EMBEDDING_DIMENSIONS` | `768` | Vector size |
| `MATCH_STRONG` / `MATCH_PARTIAL` | `0.68` / `0.655` | Similarity thresholds for the verdicts |
| `ANALYSES_PER_HOUR` | `10` | Per-account limit |
| `JWT_TTL_DAYS` | `7` | Session length |

</details>

<details>
<summary><b>API</b></summary>

All routes are under `/api`. State-changing requests need the header `X-JobVector: 1`.

| Method | Path | |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Session |
| GET | `/auth/me` | Current user |
| PATCH | `/account` | Name, or email with the current password |
| PUT | `/account/password` | Change password and end other sessions |
| POST | `/account/sign-out-everywhere` | End every session |
| DELETE | `/account` | Delete the account and its reports |
| POST | `/resumes/parse` | PDF to text (multipart field `resume`); nothing is stored |
| GET | `/reports?limit=&before=` | Your reports, newest first, cursor-paged |
| POST | `/reports` | Run an analysis |
| GET, DELETE | `/reports/:id` | One report |

</details>

<details>
<summary><b>Project layout</b></summary>

```
server/
  api/index.js          Vercel serverless entry
  src/
    app.js              Express app: helmet, CORS, CSRF guard, routes, errors
    config/             env validation (zod), cached Mongo connection
    middleware/         auth, validation, rate limits, errors
    models/             User, Report
    routes/             auth, account, resumes, reports
    services/           pdf, text, segment, embeddings, matcher, analyst, pipeline
  scripts/              in-memory dev database, demo seed
  test/                 node:test suites
client/
  src/
    api/api.js          RTK Query endpoints and error helpers
    components/         EvidenceMap, Overprint, AnalysisProgress, AppBar, fields, states
    pages/              Landing, Auth, Reports, NewAnalysis, ReportView, Settings
    styles/             tokens.css, base.css, index.css
samples/                test resumes and postings
docs/screenshots/       images used in this README
```

</details>

## Author

Built by **Shubham Prasad** ([@ivruhs](https://github.com/ivruhs)).
