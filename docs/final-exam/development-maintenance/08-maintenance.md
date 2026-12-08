# 8. Maintenance

> Proposals based on observed project needs. Effort figures are rough estimates for a small team. Completion criteria are measurable outcomes, not further analysis.

### Activity M1 — External scheduler for background jobs on the hosted deployment

**Problem.** The three in-process workers (`releaseUnattendedSlots`, `sendUpcomingReminders`, `retryPendingEmails`) stop running when the free-tier Render service sleeps. The authenticated `POST /api/internal/jobs` endpoint already exists for an external caller; `JOBS_SECRET` is declared in `config.ts`. No production scheduler configuration was found.

**Proposed work.** Select and validate an external scheduler service (note: the specific service, its cost, and minimum supported interval must be confirmed). Configure it to call `POST https://happypatient.onrender.com/api/internal/jobs` with an `Authorization: Bearer <JOBS_SECRET>` header at the target interval (60 seconds, or the shortest the service reliably supports). Set `JOBS_SECRET` in Render environment variables; confirm it is absent from any `VITE_*` variable or public URL. Document the scheduler, calling URL (without the secret), and interval in an operational runbook.

**Priority:** High. **Estimated effort:** 2–4 hours.

**Completion criteria:**
- Scheduler service selected and its minimum supported interval documented.
- Scheduler active and calling the jobs endpoint at the documented interval.
- Test call with correct secret returns HTTP 200 with numeric `released`, `reminders`, `emails`.
- Test call with incorrect secret returns HTTP 401.
- Execution history shows successful calls across a continuous 24-hour window including sleep periods.

### Activity M2 — Remove or archive legacy Parking code

**Problem.** The designated US22/US24 scope excludes Parking, while the historical 34-ID backlog, enum and calculator retain it. This can confuse future maintenance and must not silently re-enable parking charges.

**Proposed work.** Inspect whether historical parking rows exist. If none exist, remove unused calculator/styles and migrate the obsolete enum safely. If historical rows exist, archive/deactivate them and preserve audit history before removing active code paths. Keep current pricing input restricted to visit/treatment. Retain the old backlog as historical; do not invent a numeric crosswalk.

**Priority:** Medium. **Estimated effort:** 4–8 hours after inspecting historical data and reviewing a migration.

**Completion criteria:**
- Current US22/US24 scope remains unchanged and excludes Parking.
- Unused code is removed or archived through a reviewed change; historical rows remain readable where necessary.
- Pricing/visit-cost tests pass and the maintenance decision is documented.

### Activity M3 — Complete profile save-and-reload persistence coverage

**Problem.** The validated test run (§7.2) confirmed search readback and historical booking snapshots after a practice-address save. However, the integration suite does not reload the doctor's profile through the profile endpoint after saving and assert the returned address. Frontend tests mock the API calls. A direct profile save-and-reload workflow is not established by the current suite.

**Proposed work.** Add one integration test to `completion.integration.test.ts` that saves a practice address via the practice update endpoint, then reads it back through the doctor profile endpoint, and asserts the returned address matches. Run the suite with `SPRINT4_DATABASE_URL` set to confirm the new case passes.

**Priority:** Low (the two related cases already pass; this closes a narrow gap). **Estimated effort:** 1–2 hours.

**Completion criteria:**
- A new integration test case covers the profile-read-after-save workflow.
- The backend suite passes with 0 skips at HEAD with `SPRINT4_DATABASE_URL` set.
- The test report references the commit and database environment.

---
