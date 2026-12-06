# 30-story completion and release report

Date: 5 December 2026 (Asia/Almaty). Source: the working changes based on `29dfc88` on `sprint4-6-and-cleanup`.

## Acceptance result

All 30 core stories have implementation evidence and passing local acceptance checks. This is **code acceptance**, not a statement that the current public deployment has been upgraded. AI Assistant remains an optional extra and was not newly accepted against a live provider.

- TypeScript checks and production builds pass.
- Backend: 268 tests passed; frontend: 114 tests passed; no skips in the full run.
- The backend count includes 20 acceptance tests against an isolated PostgreSQL 18 database with all 25 migrations applied. No application database or real email recipient was used.
- A headless Chrome session completed doctor registration, PDF upload, private document preview, persisted Manager approval and custom practice setup. Manager pricing/review/appointments and onboarding were inspected at 1440 px desktop and 390 px mobile. No page errors or horizontal page overflow remained. Pricing uses readable cards on mobile; dialogs trap/restore keyboard focus.

## Scoped UI/UX review

The follow-up UI review preserves the existing Onest font, brand tokens, global styles and core navigation order. Changes are limited to the doctor application/practice and Manager workflows. No dependency was added. New styles are scoped to these screens and loaded in a stable order.

- Doctor registration reports errors beside their fields, focuses the relevant input and preserves entered details and the qualification file after server validation. Specialty loading, empty results and retry are explicit.
- Pricing uses readable cards on tablet/mobile. Loading, empty results and failed loading have distinct messages; unavailable data is not described as an empty catalog. Dialog keyboard focus stays inside and returns to its opener.
- Chrome checks cover 1440 px desktop, 768 px tablet and 390 px mobile, including validation, review, pricing and saved practice address. Home, doctor search, sign-in and doctor dashboard screenshots are identical with the new story stylesheet enabled or disabled.
- Frontend verification: 114 tests pass, TypeScript and production build pass. Backend was unchanged by this UI follow-up; its preceding 268-test acceptance result is retained.

## Story evidence

| Story | Verified behavior |
| --- | --- |
| US01 | Patient registration, unique identifiers, validation and confirmation behavior verified. |
| US02 | Manager workspace and legacy staff sessions supported; pending/rejected doctors restricted to application/profile; existing sign-in/reset/sign-out tests pass. |
| US03 | Own-profile permissions, contact updates and protected account fields verified. |
| US04 | Doctor registration, bounded private qualification upload, Pending status, rejected resubmission and document access verified in PostgreSQL and browser. |
| US05 | Versioned Manager review persists approval/rejection, required feedback, concurrent decision protection and one decision notice verified. |
| US06 | Approved-doctor search, active supported locations, specialty/name filters and empty states verified. |
| US07 | Existing-office and custom supported-city practice selection verified in component tests, database acceptance and browser. |
| US08 | Approved-doctor scheduling, 30-minute generation, overlap protection and guarded deletion of unused free future availability verified. |
| US09 | Role-specific schedule states and privacy of patient identities verified. |
| US10 | Atomic future-slot booking and competing requests verified with real database transactions. |
| US11 | Real-database failed reschedule rollback, successful move, preserved charges and cancellation history verified. |
| US12 | Check-in ownership, single receipt and shared 10-minute cutoff verified. |
| US13 | Walk-in identity reuse, strict less-than-30-minute boundary and correct status verified. |
| US14 | Concurrent release and running released-slot reuse through Front Desk verified without inheriting prior patient details. |
| US15 | Receipt PDF, ownership, one check-in, provider failure recovery and Retry receipt email behavior implemented and verified with a mocked provider. |
| US16 | Author-only clinical writing/edit window and real-database timestamp/sequence/deletion guards verified. |
| US17 | Supported note categories and permitted filters/counts verified. |
| US18 | Cross-patient individual-record leak fixed; clinical list/detail/export authorization verified with synthetic PostgreSQL records. |
| US19 | This visit/Earlier visits separation and treating-doctor permissions verified. |
| US20 | Visit chronology, stable note ordering and preserved creation timestamps after edits verified against PostgreSQL. |
| US21 | Manager effective-dated consultation prices, valid zero and fixed booking charges verified. |
| US22 | Manager treatment name/code/specialty catalog, versions, deactivation and absence of parking controls verified. |
| US23 | Exact positive quantity, unit/line charge and allowed treatment correction verified. |
| US24 | Consultation/treatment totals, zero versus unavailable, no parking and preserved booking prices verified. |
| US25 | Persisted reminder payloads, per-window/version deduplication, safe delivery leases/retry and obsolete-reminder cancellation verified with mocked provider and real PostgreSQL. Production sleeping-host scheduler still needs deployment configuration. |
| US26 | Manager business dashboard and removal of technical monitoring/demo-time routes verified. |
| US27 | Combined operational date/doctor/status filters, identifiers/place/details and clinical-content exclusion verified. |
| US28 | Patient/doctor contacts, actual verification status and practice directory verified; technical role editor removed. |
| US29 | Supported reference hierarchy, active options, assignments/audits and captured historical visit place verified. |
| US30 | Occupied-minute workload, eligible no-show denominator, Almaty periods and honest empty rates verified. |

Primary suites: `completion.integration.test.ts`, `sprint4.integration.test.ts`, `routes.test.ts`, `medicalHistory.test.ts`, `appointmentLifecycle.test.ts`, `appointmentNotifications.test.ts`, `emailDelivery.test.ts` and frontend onboarding, reference, pricing, schedule, history, receipt and booking tests.

## Data-preserving migrations

1. `20261205090000_manager_onboarding` adds document review, booking snapshots, delivery retry state and treatment quantity. Existing doctors are approved before the default changes to Pending for new applicants. The Prisma Manager role maps to the existing database `ADMIN` enum value; accounts/passwords are not recreated. Existing staff JWTs are normalized on read.
2. `20261205100000_booking_snapshots` records legacy consultation prices/places and unit charges without deleting or retiming clinical records. Legacy booking time is inferred from its latest booking event, falling back to the previously stored slot modification timestamp when no booking event exists. It cannot reconstruct historical changes that were never recorded. Newly booked visits capture these facts directly.

Qualification documents are protected database bytes, not public files or ephemeral server disk. Historical parking records stay in storage for preservation; no current pricing/cost UI or endpoint offers parking.

## Deployment procedure

1. Back up the existing database and verify the backup can be read. Never run the seed or `migrate reset` against it.
2. Configure the API's existing database, JWT and provider settings. Set a strong server-side `JOBS_SECRET` if an external scheduler is used. Keep the same JWT secret to preserve current sessions.
3. Deploy the backend with `prisma migrate deploy`, then the frontend from this same change. Coordinate the two builds because Manager routes are now `/manager` rather than `/admin`. Reload an existing tab after both deployments are ready. Old browser `/admin/*` links redirect to the Manager home.
4. Configure a scheduler to POST to `/api/internal/jobs` with the Bearer secret at least once per minute for accurate release/reminder timing on a sleeping free host. Never place the secret in `VITE_*` or a public URL. Provider restrictions and actual inbox delivery need one controlled deployment check.
5. Confirm the public frontend's API URL, doctor review/document access, a supported-city practice, a synthetic booking/cancellation, authorized clinical history, and receipt email delivery. Remove test bookings through normal permitted workflows; do not delete clinical history.

The local run did not modify production, publish a commit, rotate credentials or configure a hosted scheduler. Free instances still have their normal wake-up delay; the new delivery queue resumes persisted work after a restart. Actual reminder timing while asleep depends on the scheduler being configured.

## Recovery

The migrations are additive. Prefer rolling forward with a fix while retaining documents, new applications, snapshots and delivery records. Do not roll back to the old public backend without blocking new Pending doctors first: that backend does not understand approval gating. If deployment must be stopped, keep the service unavailable while restoring a verified compatible release or backup. Do not drop added columns/tables to make an old build compile; that would discard new user data.

## Scope preserved

Existing staged `.claude/launch.json` and `submissions/*` artifacts were left untouched. No paid service was created or enabled. Clinical records and existing appointments were not reset. Local synthetic fixtures are retained only in the disposable acceptance database.
