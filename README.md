# INFRAINTEL

> **From incidents to intelligence.**

INFRAINTEL turns unstructured facility incident reports into deterministic asset matches, recurring-failure alerts, weighted asset risk scores, and statistical next-failure windows.

---

## Problem

Facilities and campus operations teams receive messy, free-text incident reports (_"water cooler on Block B second floor is lukewarm again"_). Without structured triage, teams miss repeat patterns on the same equipment until a critical breakdown happens, and maintenance stays reactive instead of predictive.

## Challenge Theme: Intelligence & Prediction

INFRAINTEL aligns with **Intelligence & Prediction** because it bridges the gap between raw human observations and forward-looking operational decisions:

- **Intelligence**: Extracts structured equipment, location, category, and severity signals from free text, links incidents deterministically to known assets, and surfaces hidden multi-incident recurrence clusters.
- **Prediction**: Computes Mean Time Between Failures (MTBF) and inter-failure variance to project a statistical next-failure window for every asset with sufficient history.

---

## How Incident Data Becomes Intelligence

1. **Gemini Structured Extraction**: On report submission (`POST /api/incidents`), the server calls the Gemini API (model ID read from `GEMINI_MODEL`) to extract `summary`, `building`, `floor`, `assetType`, `issueCategory`, and `severity`, validated strictly with Zod. If Gemini is unavailable or returns invalid output, the report still saves with `analysis_status = "not_analysed"` and a deterministic fallback parser runs.
2. **Deterministic Asset Matching**: Normalises building names, floor labels (e.g., `"second floor"`, `"2nd floor"`, `"floor 2"`, `"2"` -> `"Floor 2"`; `"ground floor"` / `"G"` -> `"Floor 1"` when the asset inventory uses `Floor 1` for ground level), and asset-type keywords to score candidate assets. Ambiguous, partial, or unmatched reports are flagged `needs_review`.
3. **Recurrence Detection**: Aggregates 90-day incident categories per asset and flags recurring failure clusters (e.g., 4 recurring `cooling` failures on `[DEMO] Water Cooler B2-01` in Block B, Floor 2).
4. **Weighted Risk Score (`0-100`)**: Pure functions in `src/lib/risk/` combine 90d/30d incident frequency (`0-30`), severity pressure (`0-25`), recurring failure patterns (`0-25`), and maintenance currency + asset criticality (`0-20`) into `low` (`0-24`), `medium` (`25-49`), `high` (`50-74`), and `critical` (`75-100`).
5. **MTBF Next-Failure Prediction**: Pure functions in `src/lib/prediction/` sort incident timestamps, compute inter-failure gaps, and project `last failure + MTBF +/- sample standard deviation`. Assets with fewer than 3 incidents explicitly return **`"Insufficient history"`**. All predictions are labelled as statistical estimates, not guarantees.
6. **Prediction Backtest (accuracy check)**: `src/lib/insights/reliability.ts` re-runs the predictor on each asset's own history, using only the failures _before_ each one (walk-forward, no future data). It reports the average error in days and how many real failures fell inside the predicted window, per asset and fleet-wide.
7. **Repair Effectiveness**: The same module checks whether each repair held, flagging any asset that failed again within 30 days of being fixed ("treat the root cause, not the symptom").
8. **Recommendations & Work-Order Drafts**: Pure functions in `src/lib/insights/` turn risk + recurrence + prediction timing into a priority (`P1` urgent to `P4` routine), a responsible team, a due date and a list of evidence-backed reasons. A work order can be drafted from that evidence, but it is always `draft_pending_approval` - a person must approve it.

## Product Tour

| Page               | What it shows                                                                                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/` Command Center | Assets needing attention this week (with reasons), weekly incident trend by severity, asset risk mix, top problem types, predicted failures, triage queue |
| `/assets`          | Searchable, filterable asset cards with score, priority, repeat-failure tag and next predicted failure                                                    |
| `/assets/[id]`     | Score gauge, recommendation and work-order draft, failure-history timeline with the predicted window, score breakdown, prediction details, activity log   |
| `/incidents`       | Every report with filters (type, severity, needs review, live only) and whether Gemini or the fallback read it                                            |
| `/report`          | Plain-language report form with examples; shows step by step how the report was understood, matched and scored                                            |
| `/how-it-works`    | The method, in plain language, for judges and users                                                                                                       |

---

## Architecture

```mermaid
flowchart LR
    U["Operator Browser (/report, /, /assets/id)"] --> API["Next.js Route Handler (/api/incidents)"]
    API --> V["Zod Input Validation (<= 5,000 chars)"]
    V --> G["Gemini API Server Extraction (GEMINI_MODEL)"]
    G -->|Valid JSON + Zod Pass| M["Deterministic Asset Matcher"]
    G -->|Missing Key / Error -> not_analysed| F["Fallback Keyword & Floor Parser"]
    F --> M
    M -->|matched or needs_review| DB["Supabase Postgres / Local DEMO Store"]
    DB --> R["Pure Risk Engine (src/lib/risk)"]
    DB --> P["Pure MTBF Predictor (src/lib/prediction)"]
    R --> UI["INFRAINTEL Command Center & Asset Detail"]
    P --> UI
```

---

## What Is AI vs. Deterministic Code

| Stage                                                                                                | Mechanism                                      | Why                                                                                |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| Incident field extraction (`summary`, `building`, `floor`, `assetType`, `issueCategory`, `severity`) | **AI (Gemini API)**                            | Understands noisy, unstructured human language                                     |
| Schema enforcement & graceful fallback                                                               | **Deterministic (Zod + keyword/floor parser)** | Untrusted AI output must never crash or drop a user report                         |
| Asset matching & `"needs review"` flagging                                                           | **Deterministic (`src/lib/matching/`)**        | Auditable, repeatable scoring across building, floor, and type signals             |
| Risk scoring (`0-100`) & recurrence detection                                                        | **Deterministic (`src/lib/risk/`)**            | Explainable factor breakdown with zero black-box drift                             |
| Priority, team, due date & work-order draft                                                          | **Deterministic (`src/lib/insights/`)**        | Every reason shown is traceable to computed data; humans approve work orders       |
| MTBF & `+/-` std-dev next-failure window                                                             | **Deterministic (`src/lib/prediction/`)**      | Transparent statistical math with `"Insufficient history"` guard (`< 3` incidents) |

---

## Google Technology Used

- **Gemini API**: Server-side structured extraction via `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent` (model ID configured via the `GEMINI_MODEL` environment variable).
- **Google Antigravity**: Used as the agentic AI build and verification environment.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4
- **Validation**: Zod
- **Database**: Supabase Postgres (`@supabase/supabase-js`) with an automatic in-memory DEMO store fallback when Supabase env vars are omitted
- **Testing**: Vitest

---

## Setup & Environment Variables

1. Install dependencies:
   ```powershell
   npm.cmd install
   ```
2. Optional: create `.env.local` with the following environment variable names (leave blank to run in zero-config local DEMO Store + `not_analysed` fallback mode):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL`
3. If using Supabase Postgres, apply [`supabase/schema.sql`](supabase/schema.sql) and [`supabase/seed.sql`](supabase/seed.sql) in your Supabase SQL editor.
4. Start the development server:
   ```powershell
   npm.cmd run dev
   ```

---

## Running Tests & Checks

```bash
npm run check          # lint + type-check + format check + tests with coverage thresholds
npm test               # 79 tests across 16 files
npm run test:coverage  # coverage report (fails below 85% lines / 75% branches)
npm run build          # production build
```

Run `npm run check` before every push; it fails if linting, types, formatting, tests or coverage thresholds fail.

| Layer                      | What is tested                                                                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Analytics (pure functions) | Risk factors and levels, MTBF prediction, prediction backtest, repair effectiveness, priority / team / due date, work-order drafts, trends, distributions |
| Matching & AI boundary     | Asset matching and floor normalisation, Gemini output validation, Gemini timeout, key sent only in a header                                               |
| API                        | 400 on invalid or oversized input, 413 on large bodies, 429 rate limiting, generic 500 without internals                                                  |
| Data layer                 | Demo store, per-asset bundles, cache invalidation after writes                                                                                            |
| UI components              | Search and filters, work-order draft and clipboard copy, report form validation / success / server error / network error, navigation `aria-current`       |
| Pages (integration)        | Real demo data rendered through the Command Center, Assets, Asset detail (incl. 404), Incidents, How it works                                             |

Current coverage: about 92% of lines and 82% of branches.

---

## Security Notes

- **Server-only secrets**: `GEMINI_API_KEY`, `GEMINI_MODEL`, and `SUPABASE_SERVICE_ROLE_KEY` are read exclusively on the server and never exposed to client components.
- **Supabase RLS posture**: Public/anon access is intended for read-only policies (`NEXT_PUBLIC_SUPABASE_ANON_KEY`), while writes are performed server-side.
- **Input & AI output validation**: Request payloads are validated with Zod (`rawDescription` capped at 5,000 characters at the API boundary), and all Gemini responses are treated as untrusted input validated against `geminiExtractionSchema` before persistence.
- **Generic error handling**: Unexpected server exceptions are logged server-side and return a generic HTTP `500` message without stack traces or internal details.
- **HTTP security headers**: Configured in `next.config.ts`: a Content-Security-Policy (same-origin only, `frame-ancestors 'none'`, `object-src 'none'`), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, and no `X-Powered-By` header.
- **Abuse protection**: `POST /api/incidents` is rate-limited to 10 reports per client per minute (`429` + `Retry-After`) and rejects bodies over 16 KB (`413`) before parsing.
- **Key handling for Gemini**: The API key is sent in the `x-goog-api-key` header, never in the URL, and each call is aborted after 8 seconds so a slow model cannot hang a request.

## Performance Notes

- Database reads are cached for 30 seconds with a shared in-flight promise, so a burst of page views triggers one query; every write invalidates the cache immediately.
- Asset pages are served from the same cached snapshot, so they need no extra database round trips.
- Gemini is called only when a report is submitted, never on page views; risk, prediction and recommendations are pure, in-memory calculations.
- Fonts are self-hosted (no third-party font requests); charts are plain SVG with no charting library.

---

## Demo-Data Notice

- All `[DEMO]` assets (5 assets), pre-seeded historical incidents (25 incidents over 90 days, including `[DEMO] Water Cooler B2-01` with 4 recurring cooling failures), and maintenance records (`is_demo = true`) are **synthetic demonstration data**.
- Live incidents submitted through the `/report` form or `POST /api/incidents` are saved with `is_demo = false` and displayed with a **`Live report`** badge.

---

## Honest Limitations

- **Heuristic risk weights**: The `0-100` risk scoring weights (frequency, severity, recurrence, maintenance currency/criticality) are domain heuristics and have **not** been statistically calibrated or validated against historical failure outcomes.
- **No real authentication yet**: Access control is intentionally deferred in v1; the sidebar shows a demo role only. Work orders are drafted, not saved or assigned.
- **Statistical estimation bounds**: MTBF prediction assumes roughly stationary failure intervals and requires at least 3 incidents (`>= 2` intervals); it is a statistical summary, not a physical wear model or guarantee.
