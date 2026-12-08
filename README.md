# HappyPatient

HappyPatient is a doctor–patient platform for the SOE 202 course. The agreed backlog contains 30 core user stories in six sprints, with AI Assistant kept as an optional extra. The product interface is English.

## Quick Links for Defense & Review

| Resource | Link |
|---|---|
| **Defense Guide** | [DEFENSE_GUIDE.md](DEFENSE_GUIDE.md) — Find any feature's code, tests, and demo steps in seconds |
| **Repository Audit** | [docs/REPOSITORY_AUDIT.md](docs/REPOSITORY_AUDIT.md) — Complete structure, findings, discrepancies |
| **Final Exam Index** | [docs/final-exam/DOCUMENTATION_INDEX.md](docs/final-exam/DOCUMENTATION_INDEX.md) — All deliverables with paths |
| **Final Report (MD)** | [docs/final-exam/final-report.md](docs/final-exam/final-report.md) |
| **Final Report (PDF)** | [docs/final-exam/export/HappyPatient-final-exam-draft.pdf](docs/final-exam/export/HappyPatient-final-exam-draft.pdf) |
| **Final Report (DOCX)** | [docs/final-exam/export/HappyPatient-final-exam-draft.docx](docs/final-exam/export/HappyPatient-final-exam-draft.docx) |
| **Architecture Docs** | [docs/final-exam/architecture/](docs/final-exam/architecture/) — System, data model, booking flow |
| **Canonical Backlog (US01–US30)** | [docs/final-exam/requirements/01-requirements.md](docs/final-exam/requirements/01-requirements.md) |
| **Figma Design & Screen Map** | [docs/final-exam/ui-evidence/05-figma-task-map.csv](docs/final-exam/ui-evidence/05-figma-task-map.csv) |
| **Test Baseline** | [docs/final-exam/testing/07-current-validation.md](docs/final-exam/testing/07-current-validation.md) |

---

## Workspaces

| Role | Main workflows |
| --- | --- |
| Patient | Register, sign in and recover an account; find approved doctors; book, reschedule or cancel; confirm arrival; view receipts, costs and personal medical history |
| Doctor | Register with a qualification document; follow the application decision; choose a practice address; manage availability; see patients and add categorized notes and priced treatments |
| Front Desk | Find a patient by IIN, register a walk-in, confirm arrival and print a registration receipt |
| Manager | Review doctor applications, manage global consultation/treatment pricing and supported locations, find people and appointments, and review business statistics |

Manager is a platform-wide business role across clinics. It has no clinical-record access, technical monitoring panel or role editor. Manager → Demo time restores the classroom clock controls; see [time-control operation and limits](docs/manager-time-control.md). Parking is excluded. Existing staff accounts remain usable through the database role mapping.

## Local development

The repository uses npm workspaces: React 19/Vite in `frontend`, Express 5/Prisma 6/PostgreSQL in `backend`.

1. Copy `.env.example` to the repository-root `.env`; supply a local database URL and a strong `JWT_SECRET`. Keep the configuration in one file.
2. Start PostgreSQL with `docker compose up -d postgres`.
3. Run `npm install`, `npm run db:generate`, then `npm exec --workspace backend -- prisma migrate deploy`.
4. Optionally run `npm run seed` **only on an empty demo database**. It creates synthetic doctors and staff; it refuses databases containing visits, medical records or doctor applications. It is not a migration or a recovery command.
5. Run `npm run dev`. The API defaults to port 4000 and the frontend to port 5173.

The existing demonstration seed uses `Demo@12345` for its synthetic accounts. Never use the seed or demo credentials for real patient data. Normal registration uses asynchronous scrypt hashing; existing bcrypt hashes continue to authenticate and are upgraded.

## Doctor onboarding

`/register/doctor` has Account, Professional details and Review steps. A PDF, JPG or PNG up to 5 MB is stored privately in PostgreSQL. Patients cannot access these documents. A Manager reviews the current version and approves it, or requests an update with a reason. A rejected doctor can replace the document and resubmit. Pending/rejected doctors can access their application and personal profile, but cannot publish availability or appear as available in patient search.

After approval, `/doctor/practice` offers an existing clinic/office or a custom practice address. A custom practice must be inside a Manager-supported city; the clinic name is optional. Historical visits retain their recorded address when the current practice changes.

## Scheduling and records

Availability uses 30-minute slots in Asia/Almaty. Only unused free future availability can be deleted; booked and historical visits remain intact. Booking uses a conditional database write, and rescheduling claims the new slot and releases the old one in one transaction.

Check-in opens 30 minutes before the start and closes exactly 10 minutes after the start. The no-show worker uses the same cutoff. Front Desk can reuse an eligible released time that is still running. A walk-in is occupied when it is running or starts in **less than** 30 minutes; at exactly 30 minutes it remains booked.

Only the treating doctor writes notes, until 24 hours after visit end. Patients view their own history. Individual record, list and export access are scoped to the permitted patient. Database guards preserve creation timestamps and sequence and prevent clinical deletion/backdating. Visits sort by visit time; notes retain stable creation order.

## Prices and notifications

The Manager manages effective-dated consultation and treatment prices globally. Zero KZT is a valid free price; missing prices are shown as unavailable. A booking stores its consultation charge, booking timestamp and place. Treatments store quantity, unit price and line total. Later catalog changes do not rewrite fixed charges.

Notifications use persisted delivery payloads, retry times and worker leases. Retry attempts reuse the provider idempotency key. Reminders are distinct 24-hour and 2-hour windows; obsolete reminders are cancelled. Receipt emails can be retried from the saved receipt without repeating check-in. `DELIVERED` in storage means accepted by the provider, not proven inbox delivery. See [notification behavior](docs/notifications.md).

## Background jobs and deployment

The API periodically releases no-shows, queues reminders and retries email. A sleeping free Render service cannot run its process timers. Configure an external scheduler to call authenticated `POST /api/internal/jobs` with the server-side `JOBS_SECRET`; no paid instance or platform UI timer is required. Without a scheduler, work resumes when the service wakes, so timely reminders during sleep are not guaranteed.

The [release and acceptance report](docs/2026-12-05-completion.md) describes the two additive migrations, backup/rollback considerations, verified story groups and the remaining deployment checks. Do not run the seed during deployment.

## Verification

```sh
npm run typecheck
npm run build
npm test
```

Run database acceptance against an explicitly disposable migrated database:

```sh
DATABASE_URL="$QA_DATABASE_URL" SPRINT4_DATABASE_URL="$QA_DATABASE_URL" RESEND_API_KEY= GROQ_API_KEY= npm test
```

Without `SPRINT4_DATABASE_URL`, real-database acceptance tests deliberately skip. Never point it at the application database. The current validation run (2026-12-07, commit `1027739`) passed **268 backend and 151 frontend tests**, including 20 real PostgreSQL acceptance tests, with no skips. Desktop and 390 px mobile onboarding/Manager flows were also exercised in a headless browser. Email providers were mocked; no real patient emails were sent.
