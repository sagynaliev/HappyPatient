# Development

### 6.1 Development revisions

| Revision | Purpose |
|---|---|
| `1027739`, 7 December | Application/source and full PostgreSQL validation baseline |
| `d086815`, 8 December | IIN accepts exactly twelve ASCII digits; uniqueness retained |
| `ef77c13`, 8 December | Manager time control restored; authentication/reset expiry use real time |

The documentation is prepared on `chore/final-exam-cleanup`. The three revision identifiers above describe source/test evidence rather than claiming the working tree is a clean release. The six reported UI fixes are being verified separately and are not certified by this report.

### 6.2 Technology stack

**Frontend (`frontend/`)**

| Item | Version |
|---|---|
| React | 19.x |
| TypeScript | 5.7.x |
| Vite | 6.x |
| React Router | 7.x |
| jsPDF | 4.2.1 |
| Vitest | 3.2.x |
| Testing Library | 16.x |
| jsdom | 25.x |

**Backend (`backend/`)**

| Item | Version |
|---|---|
| Node.js | 22 (Dockerfile target) |
| Express | 5.x |
| TypeScript | 5.9.x |
| Prisma | 6.x |
| PostgreSQL | 16 (Docker Compose) |
| jsonwebtoken | 9.x |
| bcryptjs | 3.x (legacy hash support) |
| Zod | 4.x |
| Resend | 6.x |
| jsPDF | 4.2.1 |
| Vitest | 3.2.x |
| Supertest | 7.x |
| tsx | 4.x |
| Helmet | 8.x |

The backend `build` script runs `tsc` and copies assets to `dist/`. The `start` script runs `prisma migrate deploy && node dist/server.js`, so migrations are applied automatically when the production container starts. Development uses `tsx watch src/server.ts`.

### 6.3 Key implementation patterns

**Atomic slot booking (source: `backend/src/routes.ts` L530, `backend/src/bookingSnapshot.ts`)**

The booking handler calls `bookingSnapshot()` to capture the consultation price and place, then conditionally updates the slot with a `where` clause requiring `status: FREE` and `startAt > now`. If two requests race, only one `updateMany` returns `count === 1`; the other receives HTTP 409.

```typescript
// backend/src/bookingSnapshot.ts (simplified)
export async function bookingSnapshot(
  doctor, type, at = new Date(), db = prisma
) {
  const rules = await db.pricingRule.findMany({...});
  const rule = resolvePricingRule(rules, 'visit', at, ...);
  return {
    bookedAt: at, consultationPriceKzt: ...,
    place: placeSnapshot(doctor)
  };
}

// backend/src/routes.ts (simplified)
const booked = await prisma.scheduleSlot.updateMany({
  where: {
    id: slotId, status: SlotStatus.FREE,
    startAt: { gt: new Date() }
  },
  data: { status: SlotStatus.BOOKED, patientId: req.user!.id, ...snapshot },
});
if (booked.count === 0) {
  return res.status(409).json({
    error: 'This slot is no longer available.'
  });
}
```

**Versioned concurrency on application review (source: `backend/src/doctorApplications.ts` L78)**

The Manager must supply the current `version`; a serializable transaction compares it and checks `verificationStatus: PENDING` before writing. Any race condition or doctor resubmission fails the check.

**Historical snapshots on reschedule (source: `backend/src/routes.ts` L589)**

The reschedule transaction copies `bookedAt`, `consultationPriceKzt`, `consultationRuleId`, and `place` from the old slot to the new one verbatim. The original slot is freed and a `CancelledAppointment` with the same `place` JSON is created — all in one transaction.

**Medical history access policy (source: `backend/src/medicalHistoryPolicy.ts`)**

Patients access only their own records. Doctors may access a patient's history only while they have an `OCCUPIED` or future `BOOKED` slot with that patient. Managers and Front Desk are denied at the role check before the database query runs.

**Pricing specificity (source: `backend/src/pricing.ts`)**

```typescript
const specificity = (r) => {
  const parts = typeParts(r.consultationType).length;
  const scope = r.doctorId ? 30
    : r.categoryId ? 20 : r.officeId ? 10 : 0;
  return (parts ? 100 : 0) + scope + parts;
};
```

A rule with a consultation type outranks one without; doctor/category/office scoping adds further points; latest `effectiveFrom` breaks ties.

### 6.4 Local setup

**Prerequisites:** Node.js 22, npm, Docker.

```sh
# 1. Copy the root-level environment template.
cp .env.example .env
# Edit .env: set DATABASE_URL and JWT_SECRET at minimum.

# 2. Start PostgreSQL.
docker compose up -d postgres

# 3. Install workspace dependencies.
npm install

# 4. Export DATABASE_URL for the Prisma CLI.
#    The application loads the root .env automatically via config.ts, but
#    the Prisma CLI runs with CWD=backend/ and reads backend/.env, which
#    does not exist. Export DATABASE_URL in the shell before steps 5-6:
# Example for the default local Compose database:
export DATABASE_URL='postgresql://happypatient:happypatient@'\
'localhost:5433/happypatient?schema=public'
#    Replace the value with the one you set in .env.

# 5. Generate the Prisma client.
npm run db:generate

# 6. Apply migrations.
npm exec --workspace backend -- prisma migrate deploy

# 7. (Optional — empty demo database only) Seed synthetic accounts.
npm run seed

# 8. Start API and frontend in watch mode.
npm run dev
# API → http://localhost:4000  |  Frontend → http://localhost:5173
```

The seed refuses databases that contain visits, medical records, or doctor applications. Never run it against a production or QA database.

To enable the classroom/Manager platform-time control, leave `TIME_CONTROL` unset or set it to `on`; set `TIME_CONTROL=off` to disable changes. The offset is process-local and resets on API restart. JWT/authentication, password-reset validity and request limits continue to use real time. Business-time controls are available at `/manager/time`; see `docs/manager-time-control.md`.

### 6.5 Environment variables

**Required:**

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | JWT signing key (≥16 characters) |

**Server defaults (override to change):**

| Variable | Default | Note |
|---|---|---|
| `PORT` | `4000` | API listen port |
| `JWT_EXPIRES_IN` | `1d` | JWT token lifetime |
| `RESET_TOKEN_EXPIRES_MINUTES` | `30` | Declared in `config.ts`; the current reset routes in `routes.ts` use a hardcoded 10-minute expiry and do not read this variable. |

**Optional integrations:**

| Variable | Default / behavior when absent |
|---|---|
| `RESEND_API_KEY` | Email features return HTTP 503 or skip silently when absent |
| `RESEND_FROM_EMAIL` | Falls back to `'onboarding@resend.dev'` in `emailDelivery.ts`; Resend may reject that unless it is verified on your domain |
| `GROQ_API_KEY` | Assistant returns HTTP 503 when absent; rest of the app unaffected |
| `GROQ_MODEL` | Defaults to `openai/gpt-oss-120b` |
| `GROQ_FALLBACK_MODEL` | Defaults to `openai/gpt-oss-20b` |
| `ASSISTANT_DAILY_LIMIT` | Defaults to `40`; enforced by the per-patient daily rate-limiter in `assistant.ts` **before** the missing-key check; can consume allowance even without `GROQ_API_KEY`, because it precedes the missing-key response |
| `JOBS_SECRET` | External scheduler cannot authenticate when absent; in-process timers still run |
| `TIME_CONTROL` | Unset or `on` enables process-local Manager platform-time controls; `off` disables changes and reports real time |
| `FRONTEND_URL` | Used in email links **and** as the CORS `origin` (`cors({ origin: config.FRONTEND_URL ?? false })`); with no value, CORS blocks cross-origin API requests |
| `VITE_API_URL` | Read at Vite build time; falls back to Vite dev proxy (`/api`) |

**Scheduler intervals (milliseconds):**

| Variable | Default | Note |
|---|---|---|
| `SLOT_RELEASE_INTERVAL_MS` | `60000` | In-process no-show release interval |
| `REMINDER_INTERVAL_MS` | `60000` | In-process reminder and email-retry interval |
| `REMINDER_LEAD_HOURS` | `24,2` | Comma-separated reminder windows (hours before visit) |
| `INTEGRITY_INTERVAL_MS` | `86400000` | Declared in `config.ts`; read by `runDailyIntegrityIfDue` in `adminOperations.ts`, but **no runtime caller** was found in `server.ts` or `routes.ts`. Not an active scheduled worker. |
| `SPRINT4_DATABASE_URL` | — | Disposable database for PostgreSQL acceptance tests; never point at the application database |

### 6.6 Hosted services and presentation

- **Application:** [HappyPatient](https://happypatient-f.onrender.com).
- **API:** [HappyPatient backend](https://happypatient.onrender.com/api).
- **Supabase project endpoint:** [Open the supplied Supabase project URL](https://ybgdrmbtkabymbhczqhc.supabase.co). This HTTPS service endpoint identifies the Supabase project; it is not a PostgreSQL connection string or a public database-administration page. Local setup still requires a separately configured `DATABASE_URL`.
- **Project presentation:** [Watch the system demonstration and project presentation](https://youtu.be/5mubVBDwuus).
- **Human usability recording:** [Watch the P1 moderated session](https://youtu.be/oUaJFfbs3Ao); findings and assistance are described in section 5.4.

The service and video links are provided by the project team. Database credentials and connection strings are not included in the submission.

### 6.7 Verification commands (not run during this inspection)

```sh
npm run typecheck
npm run build
npm test   # unit tests only without SPRINT4_DATABASE_URL

# Full acceptance run with a disposable QA database:
DATABASE_URL="$QA_DATABASE_URL" \
SPRINT4_DATABASE_URL="$QA_DATABASE_URL" \
RESEND_API_KEY= GROQ_API_KEY= npm test
```

---
