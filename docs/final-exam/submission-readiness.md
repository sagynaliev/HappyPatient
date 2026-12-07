# HappyPatient — Submission Readiness

**Report date:** 2026-12-07 (Asia/Almaty)  
**Branch:** `sprint4-6-and-cleanup` | **HEAD:** `1027739402ceb9d98d85d2c0a23445e6a52f7899`

This document distinguishes tasks that must be completed before exam submission from longer-term maintenance proposals. It does not certify any deployed state; it summarises what the final-exam materials cover and what they do not.

---

## 1. Completed materials

| Deliverable | File | Status |
|---|---|---|
| Requirements specification (US01–US30, FR groups, NFR, transition) | `requirements/01-requirements.md` | Complete from designated Sheet; independent approval and numeric NFR targets remain open |
| Main features task map | `requirements/02-main-features.md` | Complete from designated Sheet; implementation references separate |
| System architecture (container diagram, component layer, booking/check-in sequence, search/pricing) | `architecture/03-system-architecture.md` | Complete |
| Data model (ER diagram, 19 models, 7 enums, 25 migration.sql files, relationship inventory, database rules) | `architecture/04-data-model.md` | Complete |
| Architecture source review | `architecture/03-04-review.md` | Complete |
| UI inventory and representative screen inspection (5 screen groups, 5 UI defects) | `ui-evidence/05-ui-inventory.md` | Complete (synthetic data) |
| Browser acceptance evidence (9 scenarios, 15 result rows: 13 passed, 2 failed) | `ui-evidence/07-browser-acceptance.md` | Complete (synthetic data) |
| Development section (stack, setup, env vars, implementation patterns) | `development-maintenance/06-development.md` | Complete |
| Maintenance proposals (3 activities) | `development-maintenance/08-maintenance.md` | Complete |
| Current validation baseline (HEAD `1027739`, frontend 151 passed, backend 268 passed, 20 PostgreSQL acceptance cases, all 25 migrations applied) | `testing/07-current-validation.md` | Complete |
| Evidence baseline and open questions | `evidence/00-project-facts.md`, `evidence/00-open-questions.md` | Complete |
| Story traceability | `evidence/00-story-traceability.csv` | Complete with Sheet sprints/roles; implementation and verification gaps recorded independently |
| Assembled final report | `final-exam/final-report.md` | Complete (this assembly) |

---

## 2. Pre-submission tasks — required before submitting the final report

These are **not maintenance proposals**. They are gaps in evidence or decisions that the exam brief requires and that the current materials do not satisfy.

### R1 — Current-commit test baseline ✓ COMPLETE

**Evidence recorded.** The validation run in [`testing/07-current-validation.md`](testing/07-current-validation.md) covers HEAD `1027739402ceb9d98d85d2c0a23445e6a52f7899` on 2026-12-07:

- Frontend: 33 files; **151 passed**, 0 failed, 0 skipped.
- Backend: 18 files; **268 passed**, 0 failed, 0 skipped (including 20 PostgreSQL acceptance cases: 15 from `completion.integration.test.ts`, 5 from `sprint4.integration.test.ts`).
- Frontend and backend typechecks: passed.
- Frontend and backend production builds: passed.
- All 25 migrations applied to a fresh disposable local PostgreSQL 18.6 database; cluster removed after the run. See [`testing/logs/01-database.log`](testing/logs/01-database.log) and [`testing/logs/02-test-results.log`](testing/logs/02-test-results.log).

**Remaining limitations for R1.** The disposable cluster used PostgreSQL 18.6, not the Docker Compose target version (16). The run does not verify PostgreSQL 16 compatibility, hosted deployment, independent per-story acceptance coverage for all 30 stories, or human usability.

---

### R2 — Human usability study and prototype evidence (HIGH PRIORITY)

**What is missing.** The exam brief requires a human usability study with real participants **and** a publicly accessible prototype. These are separate requirements; satisfying one does not substitute for the other. Neither has been demonstrated. The browser acceptance evidence uses Playwright with synthetic API responses; that is not a human usability study. No prototype URL was found in the repository.

**Required action — usability study.** Conduct a moderated usability study using the protocol proposed in `final-report.md §5.4`, or an equivalent method agreed with the supervisor. Document participant consent, tasks presented, task completion outcomes, observed errors, and overall usability measure. The number of participants and recruitment criteria should be agreed before recruitment begins.

**Required action — prototype.** Provide a publicly accessible prototype URL (Figma or equivalent) and confirm it reflects the current interface design. If a prototype was created outside the repository, supply the link for inclusion in the final report.

**Completion test.** Final report §5 references: (a) a dated usability study with participant records, task outcomes, and a usability measure; and (b) a reachable prototype URL.

---

### R3 — Backlog source final; narrow owner decisions remain (MEDIUM PRIORITY)

**Status update.** The project-owner-designated Google Sheet was inspected on 2026-12-07. US01–US30, sprints, features, roles, wording and acceptance scope are now represented in requirements, main features and traceability. This does not claim independent instructor approval.

**Remaining decisions.** Confirm whether the old 34-ID TSV/XLSX is superseded, whether EX01 should expand beyond current Patient-only implementation, and whether legacy `ADMIN` terminology is retained or migrated.

---

### R4 — Parking scope finalized; legacy cleanup remains (LOW PRIORITY)

**Status update.** The designated Sheet excludes Parking from US22 and US24. Current Manager pricing and Patient cost flows follow that scope. This resolves requirement scope; it does not authorize a code cleanup.

**Remaining decision.** Confirm whether legacy `PricingKind.parking`, `calculateParkingCost` and parking-related tests/styles should be retained or removed as maintenance work. Do not let the old 34-ID backlog or legacy code change US22/US24.

---

### R5 — Hosted deployment and scheduler verification (MEDIUM PRIORITY)

**What is missing.** Neither the frontend (`https://happypatient-f.onrender.com`) nor the API (`https://happypatient.onrender.com/api`) was contacted during this inspection. The 300-versus-3 doctor count discrepancy is unresolved. No external scheduler configuration was demonstrated. Email delivery was last tested with mocked providers.

**Required action.** Using an authorized non-patient account and synthetic data:
- Verify the deployed build (commit, frontend bundle API URL, and at least one authenticated API response).
- Confirm or explain the hosted doctor-count discrepancy.
- Demonstrate the external scheduler calling `/api/internal/jobs` and returning `{ released, reminders, emails }`.
- Send a test email to a controlled address and confirm provider acceptance.

**Completion test.** Final report §6.5 "Deployment URLs and availability" is updated with a dated verification result for each of the above, or the examiner has confirmed hosted verification is out of scope.

---

### R6 — Profile address save-and-reload persistence (LOW PRIORITY — PARTIAL)

**What is established.** The validated test run confirmed two related cases (see `final-report.md §7.5`):

- Search readback: practice address saved, then read through the public doctor-search endpoint. ✓ Passed.
- Historical snapshot: practice address changed after booking; booked appointment retains recorded office and charge. ✓ Passed.

**What remains unverified.** The integration suite does not reload the doctor's profile through the profile endpoint after saving a practice address and assert the returned data matches. Frontend tests in `DoctorPracticePage.test.tsx` mock the API calls. A direct profile save-and-reload workflow against a real database is not established.

**Required action.** Add an integration test case that saves via the practice-update endpoint and reads back through the doctor-profile endpoint. Run with `SPRINT4_DATABASE_URL` set.

**Completion test.** New integration case passes at HEAD with a real database; result recorded with commit SHA and database environment.

---

## 3. Longer-term maintenance proposals

These are addressed fully in `development-maintenance/08-maintenance.md` and summarised in `final-report.md §8`. They are **not required before exam submission** but are relevant to the operational health of the platform after submission.

| Activity | Priority | Description |
|---|---|---|
| M1 — Configure external scheduler | High | Register a scheduler service to call `POST /api/internal/jobs` on the sleeping Render host so that reminders, no-show release, and email retry run on time. No application code change is needed. |
| M2 — Resolve Parking scope and clean up legacy code | Medium | Covered by R4 above; code cleanup follows the owner decision. |
| M3 — Complete profile save-and-reload persistence coverage | Low | Covered by R6 above; add one integration test case. |

---

## 4. Mermaid diagram rendering

The architecture and data-model diagrams are embedded as Mermaid code blocks in `final-report.md` and in the source `.md` files. No Mermaid CLI parser was available during inspection. **Rendering is unverified.** Before final submission, verify that the Mermaid code blocks render correctly in the target environment (GitHub, PDF export, or the exam portal). The standalone `.mmd` files (`architecture/03-system-architecture.mmd`, `architecture/03-booking-flow.mmd`, `architecture/04-data-model.mmd`) contain only Mermaid source and can be validated with `mmdc` or the Mermaid live editor.

---

## 5. Decisions needed before submission

| # | Decision | Owner | Needed for |
|---|---|---|---|
| D1 | Approve or supply the authoritative backlog for `US01`–`US30` with story wording, roles, ACs, and sprint mapping | Project owner | R3 |
| D2 | Confirm whether the 34-ID TSV/XLSX supersedes or maps onto the 30-story scope | Project owner | R3 |
| D3 | Confirm Front Desk's status as an exam role and confirm legacy `ADMIN`→`MANAGER` mapping | Project owner | R3 |
| D4 | Decide whether legacy Parking code is retained or removed; designated scope is already excluded | Project owner/maintainer | R4 |
| D5 | Confirm that a human usability study has been or will be conducted, and confirm prototype availability | Project owner | R2 |
| D6 | Confirm production scheduler, email provider, and hosted verification are in scope for the final submission | Project owner | R5 |

---

## 6. Quick-reference checklist

| Task | Required before submission? | Status |
|---|---|---|
| Test run at HEAD with `SPRINT4_DATABASE_URL` | Yes | **Done** — 268 backend / 151 frontend passed, 0 skips, 20 PostgreSQL acceptance cases, all 25 migrations; PostgreSQL 18.6 (see `testing/07-current-validation.md`) |
| typecheck and build at HEAD | Yes | **Done** — both typechecks and both builds passed |
| Backlog approval (US01–US30 wording/ACs/sprints) | Yes | **Not done (R3)** |
| Human usability study with real participants | Yes (per exam brief) | **Not done (R2)** |
| Publicly accessible prototype | Yes (per exam brief, separate requirement) | **Not found (R2)** |
| Parking scope owner decision | Yes (story traceability) | **Resolved in designated US22/US24; legacy cleanup remains R4** |
| Hosted deployment / scheduler verification | Yes (R5) | **Not done** |
| Profile address save-and-reload (profile endpoint) | Partial (R6) | **Partial — search readback and snapshot passed; profile read-back not covered** |
| README frontend test count updated (108 → 151) | Recommended | **Not done** |
| Mermaid rendering verified | Before PDF/portal submission | **Not done** |
| Final report PDF export | Before submission portal | **Not yet created** |
