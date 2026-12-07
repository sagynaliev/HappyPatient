# 06 — Development

## 1. Inspection metadata

| Field | Value |
|---|---|
| Inspection date | 2026-12-07 (Asia/Almaty) |
| Repository | `/Users/alikhansagyn/Documents/HappyPatient` |
| Branch | `sprint4-6-and-cleanup` |
| HEAD commit | `1027739402ceb9d98d85d2c0a23445e6a52f7899` |

**Working-tree state at inspection.** Five files were staged but not committed: `.claude/launch.json`, `submissions/HANDOFF.md`, `submissions/demo-script-sprint5-6.md`, `submissions/user-stories.tsv`, and `submissions/user-stories.xlsx`. No tracked files had unstaged changes. The `docs/final-exam/` directory was untracked and being populated concurrently by multiple agent tasks.

**Limitations.** No build, typecheck, test, database migration, server, or live-endpoint call was run during this inspection. All reported test counts, build results, and browser checks cited below are historical claims from project documents; none were reproduced in this task. The hosted deployment was not contacted during this task.

---

## 2. Technology stack

### Frontend — `frontend/`

| Item | Version / detail | Source |
|---|---|---|
| React | 19.x | `frontend/package.json` |
| TypeScript | 5.7.x | `frontend/package.json` |
| Vite | 6.x (bundler, dev server, test host) | `frontend/package.json` |
| React Router | 7.x | `frontend/package.json` |
| jsPDF | 4.2.1 (client-side receipt PDF) | `frontend/package.json` |
| Vitest | 3.2.x | `frontend/package.json` |
| Testing Library (`@testing-library/react`) | 16.x | `frontend/package.json` |
| jsdom | 25.x (Vitest test environment) | `frontend/package.json` |
| Plain CSS | — (no CSS framework) | `frontend/src/styles/` |

The frontend is an SPA. In the Docker configuration (`frontend/Dockerfile`, `frontend/nginx.conf`), the production image serves the built assets with Nginx. Whether Nginx is used in the hosted Render deployment was not independently verified during this inspection; Render's handling of static sites may differ. Vite's dev server proxies `/api` to `http://localhost:4000` for local development. For deployment on a static host (Render), the build also emits `404.html` as a copy of `index.html` to handle deep-link refreshes; see `frontend/vite.config.ts` (the `spaFallback` plugin).

Route code-splitting: all role-specific pages are lazy-loaded via `React.lazy` and `Suspense`. An unhandled `vite:preloadError` event triggers a one-time page reload to recover from stale chunk references after a new release; see `frontend/src/main.tsx`.

### Backend — `backend/`

| Item | Version / detail | Source |
|---|---|---|
| Node.js | 22 (Dockerfile target) | `backend/Dockerfile` |
| Express | 5.x | `backend/package.json` |
| TypeScript | 5.9.x | `backend/package.json` |
| Prisma | 6.x (ORM + migration runner) | `backend/package.json` |
| PostgreSQL | 16 (Docker Compose) | `docker-compose.yml` |
| jsonwebtoken | 9.x (JWT auth) | `backend/package.json` |
| bcryptjs | 3.x (legacy password hash support) | `backend/package.json` |
| Zod | 4.x (schema validation) | `backend/package.json` |
| Resend | 6.x (transactional email) | `backend/package.json` |
| jsPDF | 4.2.1 (backend receipt rendering) | `backend/package.json` |
| Vitest | 3.2.x | `backend/package.json` |
| Supertest | 7.x (HTTP integration tests) | `backend/package.json` |
| tsx | 4.x (TypeScript dev runner) | `backend/package.json` |
| Helmet | 8.x (HTTP security headers) | `backend/package.json` |

The backend is built with `tsc` to `dist/` and assets are copied in the same step (see `build` script in `backend/package.json`). The `start` script runs `prisma migrate deploy && node dist/server.js`, so migrations are applied automatically when the production container starts. Development uses `tsx watch src/server.ts`.

### Database

PostgreSQL 16. The schema is in `backend/prisma/schema.prisma`. The `backend/prisma/migrations/` directory contains 25 migration directories (confirmed by directory listing during this inspection); whether all 25 have been applied to any particular database was not verified, as no migration or database command was run. The `Role` enum stores `MANAGER` as the database value `ADMIN` to preserve existing staff accounts without recreating credentials; this mapping is declared at the Prisma level (`@map("ADMIN")`).

### Testing infrastructure

| Suite | Files (source count) | Runner | Notes |
|---|---|---|---|
| Frontend component/page tests | 33 test files | Vitest + jsdom | Mostly mock-based; Testing Library renders |
| Backend unit/API tests | 18 test files | Vitest + Supertest | Includes mocked email/AI |
| PostgreSQL acceptance tests | `completion.integration.test.ts`, `sprint4.integration.test.ts` | Vitest | Skip unless `SPRINT4_DATABASE_URL` is set to a disposable migrated database |

**Historical test counts (not verified in this task):**

- README (undated): 268 backend, 108 frontend.
- 2026-12-05 completion report (at commit `29dfc88`): 268 backend, 114 frontend, including 20 PostgreSQL acceptance tests.
- 2026-12-07 UI report: 33 frontend files, 143 tests passed.
- Earlier sprint reports record lower counts (137/68 and 167/68) reflecting earlier baselines.

These figures are historical claims. The count in the README (108) conflicts with the completion report (114) and the UI report (143); the discrepancy is not resolved in the available documents. No tests were run in this inspection.

### External integrations

| Integration | Purpose | Optional? | Config key(s) |
|---|---|---|---|
| Resend | Transactional email (booking, reminders, receipts, registration) | Yes — email features degrade gracefully without it | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` |
| Groq (OpenAI-compatible API) | AI Assistant (patient-only, optional extra story) | Yes — returns HTTP 503 when unconfigured | `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_FALLBACK_MODEL` |
| External job scheduler | Triggers `POST /api/internal/jobs` to run no-show release, reminders, and email retry on sleeping Render hosts | Yes — timers run in-process when not sleeping | `JOBS_SECRET` |

---

## 3. Implementation examples

### 3.1 Atomic booking with price and place snapshots

**Problem:** concurrent patients must not book the same slot, and later changes to a doctor's address or pricing catalog must not rewrite the recorded booking details.

**Implementation:** `backend/src/routes.ts` (around line 530) calls `bookingSnapshot()` from `backend/src/bookingSnapshot.ts` to capture the consultation price and place at booking time, then uses `prisma.scheduleSlot.updateMany` with a `where` clause that requires `status: FREE` and `startAt > now`. Because `updateMany` is atomic and applies all conditions together, only one concurrent request can change the slot from FREE to BOOKED for a given row.

```typescript
// backend/src/bookingSnapshot.ts (simplified)
export async function bookingSnapshot(doctor, type, at = new Date(), db = prisma) {
  const rules = await db.pricingRule.findMany({ where: { kind: 'visit', active: true, ... } });
  const rule = resolvePricingRule(rules, 'visit', at, doctor.id, doctor.categoryId, type);
  return {
    bookedAt: at,
    consultationPriceKzt: calculateVisitCost(doctor.consultationFee, rule).consultationKzt,
    consultationRuleId: rule?.id ?? null,
    place: placeSnapshot(doctor),    // JSON snapshot of city/clinic/office at this moment
  };
}
```

```typescript
// backend/src/routes.ts (simplified booking handler)
const booked = await prisma.scheduleSlot.updateMany({
  where: { id: slotId, doctorId: doctor.id, status: SlotStatus.FREE, startAt: { gt: new Date() } },
  data: { status: SlotStatus.BOOKED, patientId: req.user!.id, ...snapshot },
});
if (booked.count === 0) return res.status(409).json({ error: 'This slot is no longer available.' });
```

If two requests race for the same slot, only the first `updateMany` changes a row; the second sees `count === 0` and receives HTTP 409. The price and place are written once and never overwritten by later catalog or address changes.

### 3.2 Doctor application review with concurrency control

**Problem:** a Manager reviewing a doctor's qualification document must not overwrite a concurrent Manager decision or approve a document that the doctor has already replaced.

**Implementation:** `backend/src/doctorApplications.ts` (around line 78). The Manager's approval or rejection request must supply the current `version` number. Inside a serializable transaction, the handler fetches the application, compares the submitted version, then uses `updateMany` with `verificationStatus: PENDING` to prevent double-decisions:

```typescript
// backend/src/doctorApplications.ts (simplified)
const saved = await prisma.$transaction(async tx => {
  const application = await tx.doctorApplication.findUnique({ where: { doctorId } });
  if (!application || application.version !== input.version) return null;  // version mismatch → reject
  const decision = await tx.doctor.updateMany({
    where: { id: doctorId, verificationStatus: 'PENDING' },   // must still be PENDING
    data: { verificationStatus: status },
  });
  if (!decision.count) return null;
  ...
}, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

if (!saved) return res.status(409).json({ error: 'This application has already changed...' });
```

A doctor resubmitting after rejection increments `version` via `{ version: { increment: 1 } }`. The Manager's earlier approval attempt then fails the version check.

### 3.3 Historical place snapshots on rescheduling

**Problem:** when a patient reschedules, the new slot must keep the originally captured price and place rather than recalculating from current data. Cancelled appointment records must also preserve the place for auditing.

**Implementation:** `backend/src/routes.ts` (around line 590). The reschedule handler reads `bookedAt`, `consultationPriceKzt`, `consultationRuleId`, and `place` from the old slot and copies them verbatim onto the new slot inside a single transaction. It simultaneously creates a `CancelledAppointment` record carrying the old slot's `place` JSON for history:

```typescript
// backend/src/routes.ts (simplified reschedule transaction)
await prisma.$transaction(async tx => {
  const booked = await tx.scheduleSlot.updateMany({
    where: { id: newSlotId, doctorId: old.doctorId, status: SlotStatus.FREE, startAt: { gt: new Date() } },
    data: {
      status: SlotStatus.BOOKED, patientId: req.user!.id,
      bookedAt: old.bookedAt,                   // original booking time preserved
      consultationPriceKzt: old.consultationPriceKzt,  // price from original booking
      consultationRuleId: old.consultationRuleId,
      place: old.place ?? undefined,            // address snapshot from original booking
    },
  });
  if (!booked.count) throw new SlotUnavailableError();
  const freed = await tx.scheduleSlot.updateMany({
    where: { id: old.id, patientId: req.user!.id, status: SlotStatus.BOOKED },
    data: { status: SlotStatus.FREE, patientId: null, ...clearBookingSnapshot },
  });
  if (!freed.count) throw new AppointmentChangedError();
  await tx.cancelledAppointment.create({ data: { ..., place: old.place ?? undefined } });
});
```

If the new slot has become unavailable between the find and the update, `SlotUnavailableError` is thrown and caught, returning HTTP 409 without touching the original booking.

### 3.4 Medical history access policy

**Problem:** a doctor must only read a patient's clinical history when an active treatment relationship exists. Managers and Front Desk staff must not access clinical content at all.

**Implementation:** `backend/src/medicalHistoryPolicy.ts`. The policy checks the actor's role and, for a DOCTOR, queries the database for an `OCCUPIED` or future `BOOKED` slot linking that doctor to the patient:

```typescript
// backend/src/medicalHistoryPolicy.ts
export async function canAccessMedicalHistory(actor, patientId) {
  if (!actor) return false;
  if (actor.role === Role.PATIENT) return actor.id === patientId;
  if (actor.role !== Role.DOCTOR) return false;    // MANAGER and FRONT_DESK denied here
  return Boolean(await prisma.scheduleSlot.findFirst({
    where: {
      patientId,
      doctor: { userId: actor.id },
      OR: [
        { status: 'OCCUPIED' },
        { status: 'BOOKED', startAt: { gt: new Date() } },
      ],
    },
  }));
}
```

Cancelled-only or overdue unconfirmed bookings do not qualify. Every denied access attempt is audited in `HistoryAccessAudit` without recording note content; see `backend/src/medicalHistory.ts`.

### 3.5 Pricing rule specificity resolution

**Problem:** pricing rules can be scoped globally, by specialty, by doctor, by office, or by consultation type (channel and visit-kind). The correct rule for a booking must be chosen deterministically.

**Implementation:** `backend/src/pricing.ts`. `resolvePricingRule` filters eligible rules (matching kind, effective dates, and optional doctor/category/office/consultation-type constraints), then ranks them by specificity score. A type match (e.g. `"online:follow-up"`) contributes 100 points; each matching part of the consultation type adds to the score; a doctor-specific rule gets 30 points, category 20, office 10. Latest `effectiveFrom` breaks ties:

```typescript
// backend/src/pricing.ts (simplified)
const specificity = (r: PricingRule) => {
  const parts = typeParts(r.consultationType).length;
  return (parts ? 100 : 0) + (r.doctorId ? 30 : r.categoryId ? 20 : r.officeId ? 10 : 0) + parts;
};
return eligible
  .sort((a, b) => specificity(b) - specificity(a) || b.effectiveFrom.getTime() - a.effectiveFrom.getTime())
  [0];
```

The schema retains a `parking` kind in `PricingKind` and `calculateParkingCost` in `pricing.ts`, but current Manager pricing input, the booking path, and the patient cost UI only expose `visit` and `treatment` rules. Parking is a legacy artifact; the README and the 2026-12-05 completion report confirm it is excluded from current scope. See the scope-conflict note in §6.

---

## 4. Local setup and launch

### Prerequisites

- Node.js 22 and npm
- Docker (for the PostgreSQL container)

### Steps

```sh
# 1. Copy the root-level environment template and fill in required values.
cp .env.example .env
# Edit .env: set DATABASE_URL and JWT_SECRET at minimum.

# 2. Start PostgreSQL.
docker compose up -d postgres

# 3. Install all workspace dependencies.
npm install

# 4. Make DATABASE_URL available to the Prisma CLI.
#    The application reads the root .env automatically, but the Prisma CLI runs
#    with CWD set to backend/ and looks for backend/.env, which does not exist.
#    Export the variable from your shell before running steps 5–6, for example:
#      export DATABASE_URL=postgresql://happypatient:happypatient@localhost:5433/happypatient?schema=public
#    Replace the value with the one you set in .env. Do not commit the exported value.

# 5. Generate the Prisma client.
npm run db:generate

# 6. Run migrations against the local database.
npm exec --workspace backend -- prisma migrate deploy

# 7. (Optional, only on an empty demo database) Seed synthetic accounts.
npm run seed

# 8. Start both API and frontend in watch mode.
npm run dev
# API → http://localhost:4000
# Frontend → http://localhost:5173 (proxies /api to 4000)
```

The seed (`prisma/seed.ts`) refuses databases that already contain visits, medical records, or doctor applications. It is for demonstration only; never run it against a production or QA database.

**How `DATABASE_URL` reaches different commands.** The application (`npm run dev`, `npm test`) loads the repository-root `.env` explicitly through the `config.ts` module (`loadEnv({ path: resolve(__dirname, '../../.env') })`), so the root `.env` reliably supplies `DATABASE_URL` at runtime. The Prisma CLI tools (`prisma generate`, `prisma migrate deploy`) run with their working directory set to `backend/` by npm workspaces; Prisma 6 auto-loads a `.env` file from that directory or the `backend/prisma/` directory, neither of which exists in the inspected repository. Accordingly, for standalone Prisma CLI commands to pick up `DATABASE_URL`, the variable must be present in the shell environment before the command runs — either exported directly (`export DATABASE_URL=...`) or by sourcing the root `.env` — or a `backend/.env` file must be created that mirrors the relevant variables. The README instructs keeping configuration in the single root `.env`; it does not document this distinction explicitly.

### Environment variables

**Required:**

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signing key for JWTs (minimum 16 characters; `config.ts` enforces this) |

**Server behaviour (have defaults, change to override):**

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | Port the API listens on |
| `JWT_EXPIRES_IN` | `1d` | JWT token lifetime |
| `RESET_TOKEN_EXPIRES_MINUTES` | `30` | Declared in `config.ts` with default 30, but the current reset routes in `routes.ts` use a hardcoded `10 * 60_000` ms expiry (10 minutes) rather than reading this variable. It does not currently control token lifetime. |

**Optional integrations:**

| Variable | Purpose | Behavior when absent |
|---|---|---|
| `RESEND_API_KEY` | Transactional email provider key | Email-dependent features (reminders, receipt emails, password reset) return HTTP 503 or skip silently |
| `RESEND_FROM_EMAIL` | Sender address for emails sent via `emailDelivery.ts` | Falls back to `'onboarding@resend.dev'` in `emailDelivery.ts`; Resend may reject that address unless it is verified on your domain |
| `GROQ_API_KEY` | AI Assistant (Groq provider) | Assistant endpoint returns HTTP 503; rest of the app is unaffected |
| `GROQ_MODEL` | Primary Groq model | Defaults to `openai/gpt-oss-120b` |
| `GROQ_FALLBACK_MODEL` | Secondary model when primary is rate-limited | Defaults to `openai/gpt-oss-20b` |
| `ASSISTANT_DAILY_LIMIT` | Maximum assistant requests per patient per 24-hour window; enforced by the `dailyLimit` rate-limiter in `backend/src/assistant.ts` (line 206) | Defaults to `40`; has no effect when `GROQ_API_KEY` is absent |
| `JOBS_SECRET` | Bearer token for `POST /api/internal/jobs` (≥24 chars) | External scheduler cannot authenticate; in-process timers still run |
| `FRONTEND_URL` | Used in email links **and** as the CORS `origin` in `app.ts` (`cors({ origin: config.FRONTEND_URL ?? false })`) | Email links fall back to a bare platform URL; with no value, CORS blocks cross-origin requests to the API |
| `VITE_API_URL` | Frontend API base URL (read at Vite build time, not at runtime) | Falls back to Vite proxy (`/api`) in dev; set when the API is on a separate origin |

**Scheduler intervals (optional, milliseconds):**

| Variable | Default | Purpose |
|---|---|---|
| `SLOT_RELEASE_INTERVAL_MS` | `60000` | In-process no-show release worker interval |
| `REMINDER_INTERVAL_MS` | `60000` | In-process reminder and email-retry worker interval |
| `REMINDER_LEAD_HOURS` | `24,2` | Comma-separated reminder windows (hours before visit) |
| `INTEGRITY_INTERVAL_MS` | `86400000` | Declared in `config.ts`; used as a parameter by `runDailyIntegrityIfDue` in `adminOperations.ts`, but no runtime caller of that function was found in `server.ts` or `routes.ts` at inspection. It is not an active scheduled worker in the current source. |

**Testing only:**

| Variable | Purpose |
|---|---|
| `SPRINT4_DATABASE_URL` | Points the PostgreSQL acceptance suite at a disposable migrated database; never use the application database |

### Verification commands (not run in this inspection)

```sh
npm run typecheck        # TypeScript check for both workspaces
npm run build            # Production build for both workspaces
npm test                 # Unit and API tests (skips acceptance tests without SPRINT4_DATABASE_URL)

# Full acceptance run with a disposable QA database:
DATABASE_URL="$QA_DATABASE_URL" SPRINT4_DATABASE_URL="$QA_DATABASE_URL" \
  RESEND_API_KEY= GROQ_API_KEY= npm test
```

---

## 5. Deployment URLs and availability

The following URLs are documented in project materials. They were **not contacted during this inspection**; availability and response contents are unverified for this task.

| Endpoint | URL | Source |
|---|---|---|
| Frontend | `https://happypatient-f.onrender.com` | `submissions/HANDOFF.md` |
| API | `https://happypatient.onrender.com/api` | `submissions/HANDOFF.md` and `docs/final-exam/evidence/00-project-facts.md` |

**Deployment platform:** Render, free tier. Free-tier services sleep after inactivity; process timers (no-show release, reminders, email retry) do not run while asleep. The README states that an external scheduler calling `POST /api/internal/jobs` with the `JOBS_SECRET` Bearer token is required for timely background job execution on a sleeping host.

**Deployment procedure (from `docs/2026-12-05-completion.md`):** back up the database, deploy the backend (which runs `prisma migrate deploy` on start), deploy the frontend, and coordinate the two rollouts because Manager routes changed from `/admin` to `/manager` in this codebase. Old `/admin/*` browser links redirect automatically.

**Docker Compose (local full-stack):** `docker-compose.yml` defines three services — `postgres`, `backend`, and `frontend` — with the backend waiting on the Postgres health check. The frontend Docker image (`frontend/Dockerfile`) builds with Nginx serving the compiled assets and exposes port 5173 when run via Compose.

**Hosted API response (from `docs/final-exam/evidence/00-project-facts.md`):** a prior evidence-collection task recorded an unauthenticated `GET https://happypatient.onrender.com/api/doctors?timeZone=Asia%2FAlmaty` returning HTTP 200 with three doctors. An earlier report had claimed 300 API-eligible doctors. The cause of that discrepancy (data changes, build changes, or eligibility filter changes) is not established; see §6 and the unresolved questions.

---

## 6. Status summary

### Implemented and source-verified in this inspection

- npm workspace structure with shared `dev`, `build`, `typecheck`, `test`, and seed scripts (`package.json`).
- React 19 / Vite 6 / TypeScript frontend with code-split lazy routes, role-based route guards, and Vite dev-server proxy (`frontend/src/main.tsx`, `frontend/vite.config.ts`).
- Express 5 / Prisma 6 / PostgreSQL backend with 25 migration directories in `backend/prisma/migrations/` (count verified by directory listing; whether all 25 are applied to any specific database was not checked in this inspection).
- JWT authentication with scrypt-based password hashing; legacy bcrypt hashes are verified and upgraded on sign-in (`backend/src/auth.ts`).
- Role enum: `PATIENT`, `DOCTOR`, `MANAGER` (stored as `ADMIN`), `FRONT_DESK`; legacy `ADMIN` tokens are normalized to `MANAGER` on JWT decode.
- Atomic slot booking via `updateMany` conditioned on `status: FREE` and a future `startAt` (`backend/src/routes.ts`).
- Price and place snapshots written at booking time and carried forward on reschedule (`backend/src/bookingSnapshot.ts`).
- Doctor application review with version-checked serializable transactions (`backend/src/doctorApplications.ts`).
- Medical history access policy limiting doctors to current-treatment relationships and denying Manager/Front Desk (`backend/src/medicalHistoryPolicy.ts`).
- Pricing rule specificity scoring by consultation type, doctor, category, office, and effective dates (`backend/src/pricing.ts`).
- Background workers registered in `server.ts`: no-show release (`releaseUnattendedSlots`), appointment reminders (`sendUpcomingReminders`), and email retry (`retryPendingEmails`). All three run via the `every()` helper using `setInterval`. The data-integrity function `runDailyIntegrityIfDue` exists in `adminOperations.ts` and reads `INTEGRITY_INTERVAL_MS`, but no caller of that function was found in `server.ts` or `routes.ts`; it is not an active scheduled worker in the current source.
- AI Assistant with Groq, rate-limited daily per patient, language detection, propose-not-book cards (`backend/src/assistant.ts`).
- Nginx configuration in `frontend/nginx.conf` and multi-stage `frontend/Dockerfile` for the Docker-based frontend container with SPA deep-link handling.

### Historical claims not re-verified in this inspection

- All test results (counts and pass/fail status). The latest claimed figures are 268 backend tests and 143 frontend tests from historical reports at different commits.
- Headless browser flows and screenshot evidence (produced by prior tasks, stored in `docs/final-exam/ui-evidence/`).
- Deployment deployment configuration, hosted database contents, and scheduler configuration on Render.
- Current profile address persistence against a live QA database (the 2026-12-07 UI report notes this used intercepted synthetic responses).

### Remaining evidence gaps

- **Authoritative final backlog:** the README describes 30 core stories in six sprints, but a detailed specification with canonical acceptance criteria, role assignments, and sprint assignments was not found. The 2026-12-05 completion report is an implementation report, not a specification.
- **Story numbering crosswalk:** the staged `submissions/user-stories.tsv` and `.xlsx` list 34 numeric IDs including Parking (#29) and use `Administrator` terminology. No mapping between those IDs and `US01`–`US30` exists in the inspected documents.
- **Parking scope:** the schema retains `PricingKind.parking` and `calculateParkingCost`. Current pricing input, the booking flow, and the patient cost UI exclude Parking. The README and completion report confirm Parking is excluded from current scope, but older sprint reports and the staged backlog include it. No cleanup decision is recorded.
- **Hosted doctor count:** a hosted default query returned 3 doctors; an earlier report claimed 300. The cause is unresolved (see `docs/final-exam/evidence/00-open-questions.md` item 7).
- **Production scheduler:** no evidence of the external scheduler being configured on Render was found.
- **Live email delivery:** Resend tests used mocked providers; actual inbox delivery to a real recipient was not verified.
