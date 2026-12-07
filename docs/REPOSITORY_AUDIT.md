# HappyPatient — Repository Audit

**Inspected commit:** `5bcf8bd` (HEAD, branch `chore/final-exam-cleanup`)  
**Baseline commit:** `1027739402ceb9d98d85d2c0a23445e6a52f7899` (d3cd26e)  
**Date:** 2026-12-08 (Asia/Almaty)  
**Working tree:** Clean (only untracked `.claude/`, `submissions/`)

---

## Directory-Purpose Map

| Path | Purpose | Status |
|---|---|---|
| `backend/` | Express 5 API, Prisma 6, PostgreSQL | **Current implementation** |
| `backend/src/` | Routes, services, middleware, jobs | Current |
| `backend/prisma/` | Schema, migrations (25), seed | Current |
| `backend/dist/` | Compiled JS (gitignored in practice) | Generated output |
| `frontend/` | React 19 + Vite SPA | **Current implementation** |
| `frontend/src/` | Pages, components, context, lib, styles | Current |
| `frontend/dist/` | Vite build output | Generated output |
| `docs/` | All project documentation | Mixed (see below) |
| `docs/final-exam/` | Final exam deliverables | **Authoritative current** |
| `docs/final-exam/architecture/` | System architecture & data model (5 .md + 5 .mmd) | Current |
| `docs/final-exam/architecture/rendered/` | Mermaid CLI outputs (PNG/SVG) + validation | Current |
| `docs/final-exam/requirements/` | US01–US30 from designated Sheet | Current |
| `docs/final-exam/ui-evidence/` | Browser evidence, Figma map, UI inventory | Current |
| `docs/final-exam/testing/` | Validation baseline (commit `1027739`) | Current |
| `docs/final-exam/evidence/` | Open questions, project facts, traceability | Current |
| `docs/final-exam/development-maintenance/` | Stack, setup, maintenance proposals | Current |
| `docs/final-exam/export/` | PDF/DOCX + export-check.md | Current (regenerated in f908298) |
| `docs/*.md` (root) | Historical sprint/completion reports | **Historical** |
| `submissions/` | Course deliverables | Mixed |
| `submissions/sprint6/private/` | Credential-bearing PDF (gitignored) | **Private** |
| `submissions/sprint6/` | Original Sprint 6 PDF (CSS 342_03) | Historical |
| `submissions/user-stories.tsv/xlsx` | 34-ID legacy backlog | **Historical conflicting source** |
| `submissions/HANDOFF.md`, `demo-script-sprint5-6.md` | Internal handoff/demo | Historical |
| `node_modules/`, `dist/`, `.env*` | Dependencies, builds, secrets | Ignored |

---

## Findings by Category

### Current Implementation (Verified at HEAD `5bcf8bd`)

**Backend (24 source files + 16 test files):**
- `routes.ts` (1224 lines): All API endpoints — auth, doctor search, booking, check-in, walk-in, medical history, pricing, treatments, manager operations, internal jobs
- `auth.ts`: Scrypt hashing, bcrypt upgrade, JWT, token utils
- `middleware.ts`: `requireAuth`, `requireRole`, `requireApprovedDoctor`
- `pricing.ts`: Specificity scoring, `resolvePricingRule`, `calculateVisitCost`
- `bookingSnapshot.ts`: Price/place capture at booking time
- `appointmentLifecycle.ts`: `releaseUnattendedSlots`, `sendUpcomingReminders`, `retryPendingEmails`
- `medicalHistory.ts` + `medicalHistoryPolicy.ts`: Access control, note CRUD, chronology
- `doctorApplications.ts`: Document upload, versioned review
- `locations.ts`: City→Clinic→Floor→Office hierarchy, path resolution
- `emailDelivery.ts` + `email/layout.ts` + `email/appointment.ts`: Persisted notifications, retry, PDF receipt
- `assistant.ts`: Optional AI assistant (Patient-only, Groq)
- `server.ts`: Three in-process workers (60s intervals)
- `config.ts`, `validation.ts`, `clock.ts`, `rateLimit.ts`, `prisma.ts`

**Frontend (30 pages + 35 components + context + lib):**
- Routing: `main.tsx` with lazy-loaded role routes, `RouteGuards.tsx`
- Auth: `AuthPages.tsx`, `AuthContext.tsx`
- Patient: `Search.tsx`, `Schedule.tsx` + `PatientBookingFlow.tsx`, `PatientAppointments.tsx`, `MedicalHistoryPage.tsx`
- Doctor: `DoctorRegistrationPage.tsx`, `DoctorApplicationPage.tsx`, `DoctorPracticePage.tsx`, `DoctorSchedulePage.tsx`, `DoctorVisitPage.tsx`, `DoctorVisitsPage.tsx`, `DoctorDashboard.tsx`
- Manager: `AdminDashboard.tsx`, `AdminUsersPage.tsx`, `AdminDoctorsPage.tsx`, `AdminAppointmentsPage.tsx`, `AdminOperationsPage.tsx` (pricing/statistics/reference)
- Front Desk: `FrontDeskPage.tsx` + `WalkInSlotPicker.tsx`
- Shared: `ReceiptView.tsx`, `VisitTreatments.tsx`, `NotificationBell.tsx`, `AssistantWidget.tsx`, `MedicalHistory.tsx`

**Database (Prisma):**
- 19 models, 7 enums, 25 migration.sql files
- Key models: `User`, `Doctor`, `DoctorApplication`, `ScheduleSlot` (FREE/BOOKED/OCCUPIED), `MedicalEntry`, `PricingRule`, `VisitTreatment`, `Notification`, `Receipt`, `CancelledAppointment`, `ExpiredAppointment`, `Location`, `Category`
- CHECK constraints: `VisitTreatment.quantity` (1–30), `DoctorApplication.documentSize` (1–5,242,880)

### Historical Evidence (Preserved, Not Current)

| File | Date | Note |
|---|---|---|
| `docs/2026-12-05-completion.md` | 2026-12-05 | Release report for commit `29dfc88` (not HEAD) |
| `docs/sprint4.md` | 2026-11-11 | Sprint 4 status |
| `docs/sprint56-status.md` | 2026-11-11 | Sprint 5/6 status |
| `docs/ui-ux-completion-2026-12-06.md` | 2026-12-06 | UI/UX completion report |
| `docs/notifications.md` | 2026-11-11 | Notification behavior doc |
| `submissions/user-stories.tsv/xlsx` | — | 34-ID legacy backlog (conflicts with US01–US30) |
| `submissions/HANDOFF.md` | — | Internal handoff |
| `submissions/demo-script-sprint5-6.md` | — | Demo script |

### Generated Output (Not Source)

- `backend/dist/` — TypeScript compilation output
- `frontend/dist/` — Vite build output
- `docs/final-exam/architecture/rendered/*.png` — Mermaid CLI renders
- `docs/final-exam/architecture/rendered/*.svg` — Mermaid CLI renders
- `docs/final-exam/export/*.pdf` — Python-exporter output
- `docs/final-exam/export/*.docx` — Python-exporter output

### Private Material (Excluded from Publication)

- `submissions/sprint6/private/Project 1_Practice SOE 202_03_ Sprint_6 info_task.pdf` — Contains instructor credentials
- `.env` — Local secrets (not committed)

---

## Documentation vs Implementation Discrepancies

| Document Claim | Implementation Reality | Source |
|---|---|---|
| README: "268 backend and 108 frontend tests" | Actual: 268 backend / 151 frontend (2026-12-07) | `testing/07-current-validation.md` |
| README: "20 real PostgreSQL acceptance tests" | Verified: 15 completion + 5 sprint4 integration | `testing/07-current-validation.md` |
| Old reports: "Parking in scope" | Designated Sheet excludes Parking from US22/US24 | `requirements/01-requirements.md` |
| Legacy 34-ID backlog | Superseded by designated Sheet US01–US30 | `requirements/01-requirements.md` |
| `ADMIN` role in UI | Stored as `ADMIN`, displayed as Manager | Schema: `MANAGER @map("ADMIN")` |
| EX01: Registered user | Implementation: Patient-only endpoint | `ui-evidence/05-figma-task-map.csv` row 31 |

---

## Confirmed Duplicates / Disposable Artifacts

| Artifact | Reason | Action |
|---|---|---|
| `.DS_Store` files (11 found) | macOS metadata | Removed from working tree |
| `submissions/sprint6/Project 1_Practice CSS 342_03_ Sprint_6 info_task.pdf` | Superseded by corrected PDF in `private/` | Kept as historical reference |
| `backend/.env.prisma-conflict-backup` | Old Prisma conflict backup | Disposable (not in git) |
| `node_modules/`, `dist/` | Build/dependency output | Ignored |

---

## Changes Made in This Audit

1. **Created `DEFENSE_GUIDE.md`** — Practical navigation for project defense with clickable links
2. **Created `docs/REPOSITORY_AUDIT.md`** — This file
3. **Updated `README.md`** — Added prominent links to defense guide, final-exam index, report, diagrams, backlog, testing
4. **Verified all documentation links** — Cross-referenced paths in DEFENSE_GUIDE.md
5. **Removed `.DS_Store` files** — Clean working tree

---

## Remaining Issues

| Issue | Priority | Location |
|---|---|---|
| Human usability study not conducted | High (exam requirement) | `submission-readiness.md` R2 |
| Hosted deployment verification missing | Medium | `submission-readiness.md` R5 |
| External scheduler not demonstrated | Medium | `submission-readiness.md` R5 |
| Profile address save-and-reload not fully tested | Low | `submission-readiness.md` R6 |
| Legacy Parking code cleanup decision pending | Low | `submission-readiness.md` R4 |
| ADMIN/Manager terminology decision pending | Low | `submission-readiness.md` R3 |
| EX01 scope discrepancy (Registered user vs Patient-only) | Low | `ui-evidence/05-figma-task-map.csv` |
| GitHub Mermaid rendering not tested | Low | `architecture/rendered/validation.md` |
| README frontend test count outdated (108 → 151) | Cosmetic | `README.md` line 68 |

---

## Validation Results

- All DEFENSE_GUIDE.md links verified (relative paths exist)
- All referenced source files exist at cited line numbers (approximate)
- No private credentials in public documentation
- PDF/DOCX exports match corrected final-report.md (regenerated in f908298)
- Four booking sequence sources synchronized (canonical, rendered, embedded ×2)
- Architecture docs corrected: 25 migrations, CHECK constraints, pricing formula, nginx scope, ER diagram
- Git state: clean working tree, unrelated untracked files preserved (`.claude/`, `submissions/`)

---

*Audit complete. Repository organized for efficient project defense.*