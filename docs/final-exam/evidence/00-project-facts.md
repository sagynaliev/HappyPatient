# HappyPatient project facts and evidence

**Current documentation revision:** 8 December 2026, practice group 02-P.

The final scope is the designated Google Sheet US01–US30. Figma is owner-reviewed and complete, created after implementation. All 300 doctors are owner-confirmed visible. P1 completed all four role workflows, with three assisted findings and other performed tasks independent. IIN validation accepts twelve digits (d086815); Manager time controls are restored (ef77c13). See the current [final report](../final-report.md), [readiness](../submission-readiness.md) and [test/QA map](../testing/10-story-test-and-qa-map.md).

The source inventory below is retained as a dated historical collection from 7 December. Its branch/worktree observations and earlier test counts are not the current release state. The full PostgreSQL baseline is separately recorded in [07-current-validation.md](../testing/07-current-validation.md).

## Archived source collection of 7 December

# Historical source collection

**Inspection date:** 2026-12-07 (Asia/Almaty)<br>
**Repository:** `/Users/alikhansagyn/Documents/HappyPatient`<br>
**Branch:** `sprint4-6-and-cleanup`<br>
**HEAD:** `1027739402ceb9d98d85d2c0a23445e6a52f7899`

This is a read-only evidence collection. No application files were changed; no test suite, build, database, server, or live hosted endpoint was run as part of this collection. The execution results below are transcribed from repository documents and are labeled as historical, not as results of this task.

## Baseline and working-tree state

At inspection, the application source was at the committed HEAD above. The staged additions were:

- `.claude/launch.json`
- `submissions/HANDOFF.md`
- `submissions/demo-script-sprint5-6.md`
- `submissions/user-stories.tsv`
- `submissions/user-stories.xlsx`

No unstaged changes to tracked files were reported at the baseline check; `docs/final-exam/` was already untracked and being populated concurrently. Later status output listed architecture files under `docs/final-exam/architecture/` and a collection script/screenshot under `docs/final-exam/ui-evidence/`. This evidence pack does not write into or assess those directories. The staged submissions are inputs to the source comparison, not part of the committed product implementation.

## Requirements and backlog source assessment

### Sources located

1. [`README.md`](../../../README.md#L1-L14) states an intended scope of 30 core stories across six sprints, with AI Assistant as an optional extra and Parking excluded. It describes Patient, Doctor, Front Desk, and Manager workflows. It also describes privacy and record-integrity behavior as technical constraints.
2. [`docs/2026-12-05-completion.md`](../../2026-12-05-completion.md#L1-L55) is the only inspected source with an explicit `US01`–`US30` evidence table. It is an implementation/acceptance report dated 2026-12-05, not an approved requirements specification; its story descriptions are reported behaviors, not authoritative acceptance criteria.
3. The staged [`submissions/user-stories.tsv`](../../../submissions/user-stories.tsv) has 34 distinct primary numeric IDs (1–34). The staged [`submissions/user-stories.xlsx`](../../../submissions/user-stories.xlsx) is another candidate backlog. They are not cross-referenced to `US01`–`US30`; they include a Parking story numbered 29 and use Administrator terminology.
4. The staged [`submissions/HANDOFF.md`](../../../submissions/HANDOFF.md), [`submissions/demo-script-sprint5-6.md`](../../../submissions/demo-script-sprint5-6.md), [`docs/sprint4.md`](../../sprint4.md#L1-L52), and [`docs/sprint56-status.md`](../../sprint56-status.md#L1-L58) contain older or conflicting story numbering and scope. In particular, the Sprint 5–6 report describes an optional parking estimate and data-quality stories numbered 31–34. The demo script also describes parking. These sources do not provide an approved crosswalk to the README's 30 core stories.
5. [`docs/ui-ux-completion-2026-12-06.md`](../../ui-ux-completion-2026-12-06.md) records later UI, browser, test, hosted API, and Profile checks. It is evidence/reporting material, not the source of the core story requirements.

**Finding:** the project owner has now designated a Google Sheet as the backlog source: [main tab](https://docs.google.com/spreadsheets/d/1T4sKiobygMw9dQnKSm25fZMHiWmfR87ZMZ3aGHAnljA/edit?gid=1960400302#gid=1960400302), inspected 2026-12-07. It contains US01–US30 across six sprints and EX01 in Extra. It supplies the story wording, actors, acceptance criteria, prerequisites, estimates, responsible people and recorded statuses. Merged Sprint/Feature cells were forward-filled from the first row of each group. This designation does not claim independent instructor approval.

### Scope conflicts and interpretation

- The designated Sheet says 30 core stories across six sprints, AI Assistant as EX01 Extra, and Parking excluded by US22/US24. It explicitly includes Patient or Front Desk staff for relevant stories and lists Manager, Doctor, Patient, registered user and clinic staff actors.
- The staged TSV/XLSX candidate remains a historical conflicting 34-ID source. It includes Parking and Administrator terminology and is not mapped onto US01–US30.
- Product code and schema retain `PricingKind.parking`, a parking calculator, and old parking-related styles/tests. Current Manager APIs expose only visit/treatment rules and current cost UI does not present a parking estimate. The legacy code is maintenance residue, not evidence that Parking is in the designated scope. See [`schema.prisma`](../../../backend/prisma/schema.prisma#L269-L297), [`pricing.ts`](../../../backend/src/pricing.ts#L1-L25), [`routes.ts`](../../../backend/src/routes.ts#L958-L1010), and the [`PatientAppointments` UI](../../../frontend/src/pages/PatientAppointments.tsx#L60-L80).
- The product has an operational `FRONT_DESK` role in addition to the three roles named in the intended exam scope. Prisma maps application `MANAGER` to the stored `ADMIN` enum value; legacy `ADMIN` tokens are normalized to `MANAGER`. See [`schema.prisma`](../../../backend/prisma/schema.prisma#L10-L15), [`auth.ts`](../../../backend/src/auth.ts#L41-L43), and [`frontend/src/lib/api.ts`](../../../frontend/src/lib/api.ts#L1-L32).
- A targeted text search of the inspected README, docs, and submissions found no Figma or other prototype URL. The demo script contains account/access details; none are reproduced in this pack.

## Implementation facts

### Technologies and dependencies

- Frontend: React 19, TypeScript, Vite 6, React Router 7, CSS, Vitest 3, and Testing Library. Workspace versions are declared in [`frontend/package.json`](../../../frontend/package.json#L1-L29).
- Backend: Express 5, TypeScript, Prisma 6, PostgreSQL, Vitest, and Supertest. Resend is used for email; Groq is the optional AI provider. See [`backend/package.json`](../../../backend/package.json#L1-L45).
- The root npm workspace provides build, typecheck, and test scripts; frontend and backend scripts are also declared in their package manifests. No lint script/configuration was found in the cited historical Sprint 4 report.
- No dependencies were installed during evidence collection.

### Routes, roles, and authorization

- The current route table is in [`frontend/src/main.tsx`](../../../frontend/src/main.tsx#L51-L101). It includes patient routes (`/appointments`, `/medical-history`, booking/search), doctor routes (`/doctor/schedule`, `/doctor/visits`), Manager routes (`/manager/*`), and Front Desk routes (`/front-desk*`). Doctor Practice and Verification are embedded as Profile tabs; legacy doctor routes redirect there.
- Frontend route protection is in [`RouteGuards.tsx`](../../../frontend/src/components/RouteGuards.tsx#L4-L6). Server-side role enforcement is implemented by [`middleware.ts`](../../../backend/src/middleware.ts#L13-L24), and route handlers apply `requireRole`.
- The Manager has directory, application review, appointments, pricing, statistics, and reference-data access. The medical-history policy permits patients to access their own history and doctors only when an eligible visit relationship exists; Manager and Front Desk are not granted clinical-history access by that policy. See [`medicalHistoryPolicy.ts`](../../../backend/src/medicalHistoryPolicy.ts#L1-L5).

### Registration, doctor verification, and practice locations

- Patient registration, sign-in, recovery, and profile endpoints are in [`routes.ts`](../../../backend/src/routes.ts#L39-L149). The UI is in [`AuthPages.tsx`](../../../frontend/src/pages/AuthPages.tsx#L139-L346).
- IIN validation changed in commit `d08681525919c1a3aaa336db2e3d3beaee5b1e03`: exactly 12 ASCII digits are accepted and checksum/date checks were removed. Database uniqueness remains enforced through the IIN unique field and duplicate-identifier handling. Source: [`validation.ts`](../../../backend/src/validation.ts), [`iin.ts`](../../../frontend/src/lib/iin.ts), and [`schema.prisma`](../../../backend/prisma/schema.prisma).
- Doctor registration validates a qualification PDF/JPG/PNG up to 5 MB, stores document bytes and metadata, creates a `PENDING` doctor, supports rejected resubmission, and restricts document download to the doctor or Manager. Manager decisions are versioned and concurrency-checked. See [`doctorApplications.ts`](../../../backend/src/doctorApplications.ts#L12-L94) and the `DoctorApplication`/`Doctor` models in [`schema.prisma`](../../../backend/prisma/schema.prisma#L51-L97).
- Doctor availability is gated on approval by [`middleware.ts`](../../../backend/src/middleware.ts#L16-L24). The README also states that pending/rejected doctors cannot publish availability or appear in patient search.
- Practice data includes legacy text fields and an optional linked location. The directory is a City → Clinic → Floor → Office hierarchy. Doctors may also have supported-city custom practice text. Current APIs are in [`routes.ts`](../../../backend/src/routes.ts#L215-L395), with hierarchy validation in [`locations.ts`](../../../backend/src/locations.ts). Appointment slots and cancellation/expiry records hold place snapshots so later changes to a doctor's address do not rewrite historical visit locations; see [`schema.prisma`](../../../backend/prisma/schema.prisma#L122-L153) and [`bookingSnapshot.ts`](../../../backend/src/bookingSnapshot.ts).

### Search, scheduling, and appointment lifecycle

- Public doctor search is `GET /doctors` in [`routes.ts`](../../../backend/src/routes.ts#L219-L358). It requires approved doctors, active categories, and eligible locations; excludes inactive offices; and applies optional text, category, city, office, availability, and time-of-day filters. Search returns an unpaginated doctor collection with a next available slot, if any.
- Scheduling screens are in [`Schedule.tsx`](../../../frontend/src/pages/Schedule.tsx), [`DoctorSchedulePage.tsx`](../../../frontend/src/pages/DoctorSchedulePage.tsx), and [`FrontDeskPage.tsx`](../../../frontend/src/pages/FrontDeskPage.tsx). Backend schedule and availability handlers are in [`routes.ts`](../../../backend/src/routes.ts#L455-L529) and [`routes.ts`](../../../backend/src/routes.ts#L797-L855).
- Booking uses a conditional write on a free future slot and stores price/place snapshots; see [`routes.ts`](../../../backend/src/routes.ts#L530-L564) and [`bookingSnapshot.ts`](../../../backend/src/bookingSnapshot.ts). Rescheduling transfers the booking in a transaction and preserves recorded charge/place. Patient cancellation, check-in, and receipts are in [`routes.ts`](../../../backend/src/routes.ts#L566-L692).
- Front Desk appointment search, patient lookup, walk-in registration, and check-in are in [`routes.ts`](../../../backend/src/routes.ts#L694-L795). The auto-release and reminder workers are in [`appointmentLifecycle.ts`](../../../backend/src/appointmentLifecycle.ts#L10-L85); the authenticated job endpoint is `POST /internal/jobs` in [`routes.ts`](../../../backend/src/routes.ts#L1128-L1138).

### Medical records, treatment pricing, receipts, and notifications

- Medical entries have patient/doctor/visit links, categories, an immutable per-patient sequence, and stable created-at timestamps. API list/detail/export/write operations are in [`medicalHistory.ts`](../../../backend/src/medicalHistory.ts#L44-L155). Access decisions are in [`medicalHistoryPolicy.ts`](../../../backend/src/medicalHistoryPolicy.ts#L1-L5); PostgreSQL chronology/ownership guards are in [`20261106120000_sprint56_database_guards/migration.sql`](../../../backend/prisma/migrations/20261106120000_sprint56_database_guards/migration.sql#L1-L28).
- Manager pricing is limited at the API boundary to visit and treatment rules. Visit charges are snapshotted at booking; treatment lines preserve quantity/unit amount. See [`routes.ts`](../../../backend/src/routes.ts#L958-L1010), [`routes.ts`](../../../backend/src/routes.ts#L1073-L1128), [`pricing.ts`](../../../backend/src/pricing.ts#L1-L30), and `PricingRule`/`VisitTreatment` in [`schema.prisma`](../../../backend/prisma/schema.prisma#L269-L297).
- Check-in creates a receipt; receipt access and retryable email are implemented in [`routes.ts`](../../../backend/src/routes.ts#L620-L692) and [`receiptDelivery.ts`](../../../backend/src/receiptDelivery.ts#L10-L28). PDF rendering is in [`receiptPdf.ts`](../../../frontend/src/lib/receiptPdf.ts). Email and in-app notification delivery use persisted state and retry logic; provider acceptance is not proof of inbox delivery, as noted in [`README.md`](../../../README.md#L45-L56).

### AI Assistant, external services, and deployment

- AI Assistant is an optional patient-only workflow. It uses Groq when configured, has a daily limit, and proposes a confirmation card rather than booking automatically. Conversation text is not stored/logged according to the implementation comment. See [`assistant.ts`](../../../backend/src/assistant.ts#L12-L20) and [`assistant.ts`](../../../backend/src/assistant.ts#L208-L220).
- Configuration names (not values) include `DATABASE_URL`, `JWT_SECRET`, `JOBS_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `FRONTEND_URL`, and `GROQ_API_KEY`; see [`config.ts`](../../../backend/src/config.ts#L8-L31). No values are included in this pack.
- README documents Render deployment and warns that process timers on a sleeping free host do not run on time without an external scheduler calling the authenticated jobs endpoint. Live deployment behavior and scheduler configuration were not tested during this evidence collection.

## Hosted doctor-count evidence: 300 versus 3

The dated UI evidence report records a read-only hosted request, not a request made during this collection:

- Frontend: `https://happypatient-f.onrender.com`.
- API target reported from the served frontend bundle: `https://happypatient.onrender.com/api`. Source fallback is `VITE_API_URL` or `/api` in [`frontend/src/lib/api.ts`](../../../frontend/src/lib/api.ts#L1).
- Request: unauthenticated `GET https://happypatient.onrender.com/api/doctors?timeZone=Asia%2FAlmaty`.
- Recorded result: HTTP 200; `doctors.length === 3`.
- Parameters: only `timeZone=Asia/Almaty`; no `q`, category, city, office, availability, or time-of-day filter.
- The report says the current Search page uses this same default query and that the three count was in the API response, not introduced by client-side pagination.
- Relevant backend eligibility rules are confirmed in [`routes.ts`](../../../backend/src/routes.ts#L219-L358): `verificationStatus: APPROVED`, active category, assigned location or active city, and exclusion of inactive office IDs. Optional filters add further conditions; availability/time-of-day filters require future free slots.
- A prior report recorded 302 database doctor records, 301 approved, and 300 API matches, but did not preserve the request URL/query, response, database identity, or per-record eligibility state. The later report explicitly says it cannot establish which hosted records exist or meet current rules without authorized database access.

The hosted response of three and the prior report's 300 are recorded historical observations. The project owner has confirmed that all 300 doctors now appear. This is owner-confirmed resolution only: this task did not independently recontact the hosted API, inspect hosted database records, or verify the deployed build. The historical 3-doctor request remains dated evidence and should not be presented as a current hosted test.

Evidence source: [`docs/ui-ux-completion-2026-12-06.md`](../../ui-ux-completion-2026-12-06.md#L595-L608).

## Existing test and browser evidence

### Current test inventory

The repository contains 33 frontend and 18 backend Vitest test files (51 total), including component/page tests, API/unit tests, and opt-in PostgreSQL integration/acceptance tests. The inventory includes [`DoctorPracticePage.test.tsx`](../../../frontend/src/pages/DoctorPracticePage.test.tsx), [`DoctorDashboard.test.tsx`](../../../frontend/src/pages/DoctorDashboard.test.tsx), [`routes.test.ts`](../../../backend/src/routes.test.ts), [`medicalHistory.test.ts`](../../../backend/src/medicalHistory.test.ts), [`completion.integration.test.ts`](../../../backend/src/completion.integration.test.ts), and [`sprint4.integration.test.ts`](../../../backend/src/sprint4.integration.test.ts).

`completion.integration.test.ts` and `sprint4.integration.test.ts` skip unless `SPRINT4_DATABASE_URL` points to a migrated disposable database. See [`completion.integration.test.ts`](../../../backend/src/completion.integration.test.ts#L1-L18). Unit/component tests often mock APIs or providers; their existence is not proof of real persistence.

### Recorded historical results

| Source/date | Recorded result | Evidence class and limitation |
| --- | --- | --- |
| [`docs/2026-12-05-completion.md`](../../2026-12-05-completion.md#L1-L21), dated 2026-12-05 and based on `29dfc88` | 268 backend tests, 114 frontend tests; report says 20 real PostgreSQL acceptance tests, no skips; typecheck/build and headless Chrome checks reported. | Historical report claims; not executed in this collection and based on a different commit than current HEAD. Email provider was mocked. |
| [`README.md`](../../../README.md#L60-L68), undated | 268 backend and 108 frontend tests, including 20 real PostgreSQL acceptance tests, no skips. | Historical, conflicts with the completion report's 114 frontend tests. |
| [`docs/sprint4.md`](../../sprint4.md#L32-L52), older | 137 backend and 68 frontend tests; two opt-in DB integration tests. | Earlier test baseline, not a current run. |
| [`docs/sprint56-status.md`](../../sprint56-status.md#L41-L58), older | 167 backend and 68 frontend tests; five PostgreSQL integration tests. | Earlier test baseline, not a current run. |
| [`docs/ui-ux-completion-2026-12-06.md`](../../ui-ux-completion-2026-12-06.md#L647-L694), latest dated section says 2026-12-07 | Full frontend suite reported as 33 files/143 tests passed; typecheck/build reported passed. Profile browser checks are reported at desktop/mobile sizes. Address-save/response checks used synthetic intercepted APIs; the report says no disposable `SPRINT4_DATABASE_URL` DB was available for reload persistence. | Historical, with mocked UI checks and no real persistence check for the latest Profile changes. |

This collection did not rerun tests, builds, typechecks, browser automation, SQL or live requests. The project owner later confirmed that human usability sessions were conducted and recorded. They are summarized in [`08-usability-study.md`](../testing/08-usability-study.md); no raw recordings or private consent records are included in this pack. Browser checks and human usability sessions remain different evidence classes.
