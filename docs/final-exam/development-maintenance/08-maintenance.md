# 08 — Maintenance

> **Note on estimates and proposals.** The activities below are proposals based on observed project characteristics. Effort figures are rough estimates for a small team (1–2 developers), not commitments. Completion criteria are measurable outcomes, not additional analysis steps.

---

## Activity 1 — External scheduler for background jobs on the hosted deployment

### Problem

The backend runs no-show release, appointment reminders (24-hour and 2-hour windows), and email retry via in-process `setInterval` timers (`backend/src/appointmentLifecycle.ts`, `backend/src/emailDelivery.ts`). The README and the 2026-12-05 completion report explicitly state that a free-tier Render service sleeps after inactivity, so these timers stop running during sleep periods. The existing authenticated endpoint `POST /api/internal/jobs` (`backend/src/routes.ts`, around line 1128) is specifically designed for an external caller, and `JOBS_SECRET` is already declared in the configuration schema (`backend/src/config.ts`). No evidence of a configured external scheduler was found in the inspected project materials.

Without a scheduler, patients who do not check in within the 10-minute grace window may not receive a missed-visit notification until the service next wakes, and 24-hour/2-hour reminders may fire late or not at all during sleep periods.

### Proposed work

1. Choose an external scheduler service and verify that it can call an HTTPS endpoint on a configurable interval. The specific service, its cost, and minimum supported interval must be validated before selection; some free-tier cron services support one-minute intervals, others do not.
2. Configure the chosen scheduler to call `POST https://happypatient.onrender.com/api/internal/jobs` with the `Authorization: Bearer <JOBS_SECRET>` header. The target interval should be 60 seconds or the shortest interval the service reliably supports.
3. Set `JOBS_SECRET` to a random secret of at least 24 characters in the Render environment variables. Confirm the secret is not present in any `VITE_*` variable or publicly accessible URL.
4. Verify the endpoint accepts the configured secret and returns `{ released, reminders, emails }` with numeric fields.
5. Document the scheduler service, the calling URL (without the secret), and the configured interval in an operational runbook.

No application code change is needed. The endpoint, secret validation with timing-safe comparison, and worker functions already exist.

**Priority:** High — directly affects booking and reminder correctness for active patients.

**Estimated effort:** 2–4 hours (scheduler registration, secret configuration, verification).

### Completion criteria

- A scheduler service has been selected and its minimum supported calling interval documented.
- The external scheduler is configured and active, calling the jobs endpoint at the documented interval (target: 60 seconds or the shortest the service reliably supports).
- A test call to `POST /api/internal/jobs` with the correct secret returns HTTP 200 with numeric `released`, `reminders`, and `emails` fields.
- A test call with an incorrect secret returns HTTP 401.
- The scheduler's execution history shows successful calls across a continuous 24-hour window including periods when the Render service would otherwise have been sleeping.

---

## Activity 2 — Resolve the Parking scope discrepancy and clean up legacy code

### Problem

The codebase contains a `PricingKind.parking` enum value in `backend/prisma/schema.prisma`, a `calculateParkingCost` function in `backend/src/pricing.ts`, and a legacy parking CSS selector referenced in the front-end patient appointments stylesheet (`frontend/src/styles/patientAppointments.css`). The README and the 2026-12-05 completion report state that Parking is excluded from the current product scope, and the Manager pricing input at `backend/src/routes.ts` restricts `kind` to `'visit'` and `'treatment'` only. However:

- The staged `submissions/user-stories.tsv` and `.xlsx` include Parking as story #29 and use different terminology from the README.
- The older `docs/sprint56-status.md` describes a parking estimate feature.
- No owner-approved decision on whether legacy parking schema should be removed or preserved has been recorded in the inspected documents.

This discrepancy is a live maintenance hazard: a future developer could accidentally re-enable parking input or misread the schema as evidence of active scope. It also makes the traceability matrix harder to audit.

### Proposed work

**Before any code change, obtain a written owner decision on the parking scope.** The decision should answer: (a) is Parking definitely excluded from all current and planned product scope? (b) should legacy parking database rows (if any exist in production) be migrated or preserved?

Depending on the decision:

- If Parking is confirmed excluded and no production rows exist: remove `PricingKind.parking` and `calculateParkingCost` in a new additive/destructive migration, update the pricing input schema, and remove the legacy parking CSS. Write a migration comment explaining the removal for future auditors.
- If Parking is confirmed excluded but production rows exist: add a migration that deactivates or archives existing parking rules rather than deleting them, then remove the input path.
- If Parking remains in future scope: document the decision, retain the existing code, and add it explicitly to the backlog with canonical story text.

In all cases, update the README and the evidence CSV to reflect the final decision so the discrepancy does not persist into future exam or audit cycles.

**Priority:** Medium — the ambiguity is a documentation and audit risk, not an immediate runtime failure.

**Estimated effort:** 1–2 hours for the owner decision and documentation update; 4–8 hours for the code/migration change if removal is approved.

### Completion criteria

- A written, project-owner-approved decision on Parking scope exists and is referenced from the README or a designated decision log.
- Depending on the chosen outcome, one of the following applies:
  - **Removal with no production parking rows:** `PricingKind.parking` and `calculateParkingCost` are removed in a committed migration that includes an explanatory comment, the pricing input schema accepts only `visit` and `treatment`, and the legacy parking CSS selector is removed.
  - **Removal with existing production rows:** existing parking pricing rules are archived or deactivated by a migration (not deleted); the `kind` input restriction to `visit`/`treatment` is applied and the customer-facing UI and booking flow continue to exclude parking. Historical rows are preserved for audit.
  - **Retained for future scope:** `PricingKind.parking` and `calculateParkingCost` remain, the scope decision is documented with canonical story text, and the README no longer describes parking as excluded.
- In all outcomes: the story traceability matrix (`docs/final-exam/evidence/00-story-traceability.csv`) reflects the confirmed scope without the current scope-conflict gap entry for US22/US24, and the candidate backlog (`submissions/user-stories.tsv`) is either reconciled with `US01`–`US30` or documented as an older/parallel source that does not affect the final 30-story scope.

---

## Activity 3 — Establish a reproducible current-commit test baseline

### Problem

The repository's test counts differ across four historical reports at different commits:

| Source | Backend | Frontend | Notes |
|---|---|---|---|
| `docs/sprint4.md` | 137 | 68 | Older baseline |
| `docs/sprint56-status.md` | 167 | 68 | Earlier sprint |
| README (undated) | 268 | 108 | Conflicts with completion report |
| `docs/2026-12-05-completion.md` (commit `29dfc88`) | 268 | 114 | Includes 20 PostgreSQL acceptance tests |
| `docs/ui-ux-completion-2026-12-06.md` (2026-12-07 section) | — | 143 | Latest frontend count; no backend rerun |

No test run has been recorded against the current HEAD (`1027739`). The PostgreSQL acceptance tests (`completion.integration.test.ts`, `sprint4.integration.test.ts`) skip unless `SPRINT4_DATABASE_URL` points to a disposable migrated database; the latest UI report notes that no such database was available for the final Profile address changes, leaving the reload-persistence behavior of saved practice addresses without a real-database verification at the current commit.

Without a current-commit baseline, it is not possible to claim that all 268 backend or 143 frontend tests pass at the submitted HEAD, or that the 20 PostgreSQL acceptance tests still pass with the current schema.

### Proposed work

1. Provision a disposable PostgreSQL 16 database (for example, a local Docker container or a Render ephemeral database) separate from any application database.
2. Run the full test suite at the current HEAD against that database:
   ```sh
   DATABASE_URL="$QA_DATABASE_URL" \
   SPRINT4_DATABASE_URL="$QA_DATABASE_URL" \
   RESEND_API_KEY= GROQ_API_KEY= \
   npm test
   ```
3. Record the exact backend and frontend test counts, the number of skipped tests, and the commit SHA in a dated test report.
4. Run `npm run typecheck` and `npm run build` and record pass/fail.
5. If any test fails at the current HEAD, triage and fix before the final exam submission. Pay particular attention to the profile-address reload persistence that was flagged as unverified in the 2026-12-07 UI report.
6. Store the test report output (or a summary with counts) in the project documentation.

**Priority:** High for final exam submission — without this, all test-count claims in the documentation are based on a different commit.

**Estimated effort:** 2–4 hours (database provisioning + test run + report writing); longer if failing tests require fixes.

### Completion criteria

- A test run exists against commit `1027739` (or the final release commit) with `SPRINT4_DATABASE_URL` set.
- The report records exact backend and frontend test counts, skip count (target: 0 when `SPRINT4_DATABASE_URL` is set), and commit SHA.
- `npm run typecheck` and `npm run build` both pass at the same commit.
- The test count conflict between the README (108 frontend) and later reports (114, 143) is resolved: either the README is updated to match the current run, or the discrepancy is explained (e.g., the 143 count includes additional tests added after `29dfc88`).
- Profile address save-and-reload is exercised against the real PostgreSQL database, not a mocked API, and the result is documented.
