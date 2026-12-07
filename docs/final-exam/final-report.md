# HappyPatient — Final Examination Report

**Project:** HappyPatient (SOE 202, Project 1)  
**Branch:** `sprint4-6-and-cleanup`  
**Commit:** `1027739402ceb9d98d85d2c0a23445e6a52f7899`  
**Inspection date:** 2026-12-07 (Asia/Almaty)

> **Evidence classification used throughout this report.**
> *Source-verified* means the described behavior was traced to current application code during inspection.
> *Validated* means the result comes from the current-commit validation run recorded in `testing/07-current-validation.md` (SHA `1027739`, 2026-12-07).
> *Historical* means a prior project document claims the result; it was not re-executed for this report.
> *Synthetic* means a browser or test run used intercepted API responses, not a real database.
> *Unverified* means no confirming evidence was found in the inspected materials.
>
> Application code, dependencies, and Git state were not changed while preparing this report. No server, browser automation session, or provider call was initiated. The validation run recorded in `testing/07-current-validation.md` was a separate task; its results are cited here but not re-executed.

---

## 1. Requirements Specification

### 1.1 Purpose and actors

HappyPatient is a doctor-patient platform for finding doctors, booking visits, managing clinical records, and supporting clinic operations. The README identifies Patient, Doctor, Manager, and Front Desk as operational roles. Manager accounts can also access Front Desk operations in the current route configuration.

**Backlog status — designated by project owner, not independently approved.** The complete requirements source is the Google Sheet [main tab](https://docs.google.com/spreadsheets/d/1T4sKiobygMw9dQnKSm25fZMHiWmfR87ZMZ3aGHAnljA/edit?gid=1960400302#gid=1960400302), inspected 2026-12-07. The Sheet contains US01–US30 across Sprints 1–6, plus EX01 Extra. Sprint and feature grouping were forward-filled from merged cells.

“Pass” below is the Sheet's recorded status. It is not a claim that this task reran acceptance tests. The designated 30-ID backlog supersedes reconstructed wording in this report; the old staged 34-ID TSV/XLSX remains a conflicting historical source.

### 1.2 Designated user stories and acceptance scope

| ID / Sprint | Actor | Sheet story | Included scope / acceptance criteria |
|---|---|---|---|
| US01 / 1 | Patient | Register an account and receive confirmation. | Validate name/email/phone/IIN/password and duplicate identifiers; create one account on success; invalid submissions create no partial account; send one registration confirmation. |
| US02 / 1 | Registered user | Sign in, sign out and recover forgotten password. | Support Patient/Doctor/Front Desk/Manager; provision staff accounts; pending/rejected doctors may view status only; one-use 10-minute reset; limit repeated attempts; sign-out ends session. |
| US03 / 1 | Registered user | View/update profile. | Show own role-appropriate profile; validate supported name/contact edits and uniqueness; do not change role, verification or another user's profile. |
| US04 / 1 | Doctor | Register, submit qualification and correct rejection. | Collect account/specialty/document; create Pending application; restrict document access; show status/reason; allow correction/resubmit; keep pending/rejected doctors unbookable. |
| US05 / 1 | Manager | Review and approve/reject applications. | Review details/document; approve or reject with required reason; show decision and send one notice; repeated decisions do not duplicate notifications. |
| US06 / 2 | Patient or Front Desk | Find doctors by specialty/name/location. | Combine filters; patient search shows approved doctors with active practices/specialties only; show consultation information and no-results state. |
| US07 / 2 | Doctor | Select/add/update practice address. | Offer existing or own clinic/private practice; use supported city; optional clinic name; save street/office details and show location to patients. |
| US08 / 2 | Approved Doctor | Create/update working times. | Create future 30-minute slots; report/skip started/overlapping/duplicate times; change/remove only eligible free future slots. |
| US09 / 2 | Patient or clinic staff | View schedule/status details. | Staff see free/booked/occupied states; patients see no other identities/reasons; treating doctor sees permitted patient details and arrival status. |
| US10 / 2 | Patient | Book an appointment and receive confirmation. | Select free future slot/reason/consultation type; reserve for one patient; prevent concurrent success; show schedule/appointments; notify once. |
| US11 / 3 | Patient or Doctor | Reschedule/cancel upcoming appointments. | Patient moves/cancels own future visit; Doctor cancels with reason; failed reschedule retains original; keep history and notify once; past/occupied/unrelated cannot change. |
| US12 / 3 | Patient or Front Desk | Record arrival and notify Doctor. | Check in eligible visit within arrival window; change Booked to Occupied; one notification per recipient; reject wrong/free/invalid-time check-ins. |
| US13 / 3 | Front Desk | Register a walk-in. | Find IIN or register without duplication; use suitable free current/future slot; occupy running or <30-minute slot; later slots remain Booked. |
| US14 / 3 | Patient | Release unattended bookings. | Release unchecked Booked visit 10 minutes after start; never release Occupied; retain missed history; notify once; reuse without prior patient data. |
| US15 / 3 | Patient or Front Desk | Obtain/download/print visit receipt. | One receipt with booking/patient/doctor/date/time/place after check-in; permitted PDF/email delivery; delivery failure doesn't undo check-in. |
| US16 / 4 | Doctor | Write/correct visit notes. | Add tests/anamnesis/conclusions to correct checked-in visit; treating Doctor edits until 24 hours after visit end; Edited indicator; no deletion/backdating. |
| US17 / 4 | Doctor or Patient | Categorize/filter records. | Exactly one supported category per new note; permitted filters/counts/empty state; patients cannot recategorize or see unpermitted records. |
| US18 / 4 | Patient | View own history. | Show only own visits/notes/results; support permitted search/period/specialty/category filters; Manager/Front Desk/other patients cannot read it. |
| US19 / 4 | Doctor | Switch between this and earlier visits. | Treating Doctor sees permitted history; separate This visit/Earlier visits; switching cannot create/move notes; unrelated/non-clinical roles denied. |
| US20 / 4 | Patient or Doctor | View history chronologically. | Visits by occurrence; oldest/newest switch; note creation time and stable tie-break; editing never changes stored timestamps/order. |
| US21 / 5 | Manager | Set consultation prices/effective dates. | All-clinic Manager scope; applicable doctor/specialty/type; non-negative KZT; preserve effective-date/history and fixed booking charges. |
| US22 / 5 | Manager | Manage treatment catalog/prices/availability. | Name/service code/specialty; non-negative KZT/effective dates; active across clinics; preserve versions/audit actor; no parking service/rate. |
| US23 / 5 | Doctor | Record visit treatments. | Eligible specialty treatment and positive quantity; show fixed price; arbitrary price prohibited; fixed unit/line charge; missing price is explained, not zeroed. |
| US24 / 5 | Patient | View itemized fixed visit costs. | Consultation plus quantity × unit price and KZT total; preserve booking-time rules; distinguish missing/valid zero; no parking/guessed total/payment. |
| US25 / 5 | Patient | Receive non-duplicate reminders. | 24-hour and 2-hour reminders; short notice once; deduplicate booking/version/window/channel; cancel obsolete; retry failed delivery and distinguish channel state. |
| US26 / 6 | Manager | View clinic activity overview. | Platform-clinic totals and today/upcoming appointments; links to lists; consistent date/status; no technical/demo panels or clinical note content. |
| US27 / 6 | Manager | Find/filter appointments. | Filter by date/doctor/status; show required operational details; no clinical note content. |
| US28 / 6 | Manager | Find patients/doctors. | Search permitted patient/doctor records; show contact/practice/verification; no technical role editor or clinical content. |
| US29 / 6 | Manager | Manage specialties/practice locations. | Add/rename/deactivate specialties/cities/locations/offices; assign doctor locations; hide inactive choices; preserve historical visit context and change history. |
| US30 / 6 | Manager | View visits/no-shows/workload statistics. | Asia/Almaty date/grouping; visits/missed/workload by doctor/specialty/office; define workload/no-show and explain zero denominators; no clinical content. |

### 1.3 Functional requirements

The following grouped requirements derive from US01–US30; they are implementation constraints and do not add acceptance criteria.

| Requirement | Stories |
|---|---|
| Identity/account access | US01–US05 |
| Doctor discovery/practice | US06–US07 |
| Schedule/visit lifecycle | US08–US14 |
| Medical-record access/chronology | US16–US20 |
| Receipt/pricing/reminders | US15, US21–US25 |
| Manager operations/reporting | US26–US30 |

### 1.4 Non-functional and transition requirements

- Privacy, approval, chronology and role restrictions are source requirements from US04, US18–US20 and US26–US30.
- US12/US14 use the 10-minute cutoff; US16 uses 24-hour correction; US25 specifies reminder windows; US30 specifies Asia/Almaty boundaries.
- Numeric SLOs, audit retention, accessibility metrics and human-usability targets are not present in the designated Sheet. They are proposed implementation-derived targets and require owner decision.
- Transition work must preserve historical bookings/prices/places and clinical chronology, apply migrations with backup/rollback, configure scheduled jobs and external providers, and train the four operational roles.

### 1.5 Open decisions

- Confirm whether the designated Sheet is the sole final backlog and whether the 34-ID legacy sources are superseded.
- Confirm that EX01's Registered-user scope does not conflict with the current Patient-only assistant endpoint.
- Confirm retained legacy `ADMIN` storage versus Manager terminology.
- Confirm Parking exclusion and legacy parking-code cleanup.
- Confirm numeric NFR/release acceptance targets and human-usability evidence.

---

## 2. Main Features

This section summarises the 30 core stories by role using the project-owner-designated Sheet. The behavior column is implementation evidence, not an acceptance result. Legacy numeric IDs from old TSV/XLSX sources are not shown or mapped here.

### Patient

| Story | Behavior visible in source | Key source files |
|---|---|---|
| US01 — Register | Registration validates input, creates a patient account, and triggers confirmation/notification handling. | `frontend/src/pages/AuthPages.tsx`; `backend/src/routes.ts` L39 |
| US02 — Sign in and recover | Auth routes issue sessions; frontend and backend role guards protect routes/actions. | `frontend/src/components/RouteGuards.tsx`; `backend/src/auth.ts`; `backend/src/middleware.ts` |
| US03 — Profile | `/profile` is authenticated; profile update accepts only schema-approved changes and masks IIN. | `frontend/src/pages/ProfilePage.tsx`; `backend/src/routes.ts` L125 |
| US06 — Search doctors | Server excludes unapproved doctors, inactive categories, and ineligible offices; optional text/specialty/city/office/availability/time-of-day filters. | `frontend/src/pages/Search.tsx`; `backend/src/routes.ts` L219 |
| US10 — Book a slot | Server conditionally claims a free future slot and stores booking-time price/place snapshot; conflicting requests return 409. | `frontend/src/pages/Schedule.tsx`; `backend/src/routes.ts` L530; `backend/src/bookingSnapshot.ts` |
| US11 — Cancel or reschedule | Cancellation records a snapshot; rescheduling claims a replacement and releases the original in one transaction. | `frontend/src/pages/PatientAppointments.tsx`; `backend/src/routes.ts` L566 |
| US12 — Check in and receipt | Check-in checks role/ownership and time constraints, updates slot state, creates one receipt. | `frontend/src/pages/PatientAppointments.tsx`; `backend/src/routes.ts` L620 |
| US15 — View/download receipt | Receipt view, PDF download, and retry-email endpoint use the saved receipt without repeating check-in. | `frontend/src/components/ReceiptView.tsx`; `frontend/src/lib/receiptPdf.ts`; `backend/src/receiptDelivery.ts` |
| US17 — Read medical history | History uses supported categories, query filters, counts, and pagination; responses follow the access policy. | `frontend/src/components/MedicalHistory.tsx`; `backend/src/medicalHistory.ts` L65 |
| US18 — History privacy | List, detail, and export enforce patient/doctor policy; denied access is audited without clinical content. | `backend/src/medicalHistoryPolicy.ts`; `backend/src/medicalHistory.ts` L65 |
| US19 — Current vs earlier visits | Doctor visit and history views separate visit-linked/current content from earlier entries. | `frontend/src/pages/DoctorVisitPage.tsx`; `frontend/src/components/MedicalHistory.tsx` |
| US24 — Visit cost | Cost endpoint combines saved consultation charge and treatment lines; distinguishes zero from unavailable; no Parking estimate. | `frontend/src/pages/PatientAppointments.tsx` L60; `backend/src/routes.ts` L1062 |
| US25 — Reminders | Worker queues reminder windows, deduplicates by booking version/window, and cancels obsolete reminders. | `backend/src/appointmentLifecycle.ts` L61; `frontend/src/components/NotificationBell.tsx` |

### Doctor

| Story | Behavior visible in source | Key source files |
|---|---|---|
| US04 — Register with qualification | Registration accepts PDF/JPG/PNG up to 5 MB, creates a Pending application, protects document retrieval. | `frontend/src/pages/DoctorRegistrationPage.tsx`; `backend/src/doctorApplications.ts` L12 |
| US07 — Practice address | Address can be saved via directory hierarchy or custom; booked visit places are snapshotted and not rewritten. | `frontend/src/pages/DoctorPracticePage.tsx`; `backend/src/routes.ts` L369; `backend/src/bookingSnapshot.ts` |
| US08 — Manage availability | Doctor schedule endpoints create 30-minute slots; deletion is limited to qualifying free future slots. | `frontend/src/pages/DoctorSchedulePage.tsx`; `backend/src/routes.ts` L455 |
| US09 — View schedule by role | Separate schedule views expose slot states and role-dependent details. | `frontend/src/pages/DoctorDashboard.tsx`; `backend/src/routes.ts` L480 |
| US16 — Write clinical notes | Medical-history routes derive doctor/patient/visit relationship and allow writing/editing only for qualifying occupied visits within 24 hours of visit end. | `frontend/src/pages/DoctorVisitPage.tsx`; `backend/src/medicalHistory.ts` L118 |
| US20 — Chronology and integrity | Database triggers preserve entry sequence and timestamps; application orders by clinical event time. | `backend/src/medicalHistory.ts`; migration `20261106120000_sprint56_database_guards`; `backend/prisma/schema.prisma` L241 |
| US23 — Add treatments | Treatment endpoint validates visit eligibility and quantity; stores unit/line amounts within the visit edit window. | `frontend/src/components/VisitTreatments.tsx`; `backend/src/routes.ts` L1104 |

### Manager

| Story | Behavior visible in source | Key source files |
|---|---|---|
| US05 — Review doctor applications | Manager decisions use application version and Pending state checks; rejection requires a reason; applicant is notified. | `frontend/src/pages/AdminDoctorsPage.tsx`; `backend/src/doctorApplications.ts` L78 |
| US21 — Consultation prices | Manager pricing API stores effective-dated visit rules and audits changes. | `frontend/src/pages/ManagerPricingPage.tsx`; `backend/src/routes.ts` L979; `backend/src/pricing.ts` |
| US22 — Treatment catalog | Treatment rules can be versioned/deactivated; Parking is not accepted by current Manager pricing input. | `frontend/src/pages/ManagerPricingPage.tsx`; `backend/src/routes.ts` L971 |
| US26 — Business dashboard | Manager route exposes dashboard/metrics data without clinical note content. | `frontend/src/pages/AdminDashboard.tsx`; `backend/src/routes.ts` L870 |
| US27 — Filter appointments | API filters appointments by date, Doctor, and status; returns place/identifiers without medical note body. | `frontend/src/pages/AdminAppointmentsPage.tsx`; `backend/src/routes.ts` L941 |
| US28 — Directory | Manager endpoints return patient/doctor directory data and actual verification status. | `frontend/src/pages/AdminUsersPage.tsx`; `frontend/src/pages/AdminDoctorsPage.tsx`; `backend/src/routes.ts` L870 |
| US29 — Reference data | Manager APIs manage categories and hierarchical locations; validate parents/active states; audit changes. | `frontend/src/components/ReferenceLocations.tsx`; `backend/src/routes.ts` L1146 |
| US30 — Statistics | Statistics endpoint validates dates/period and returns aggregates. | `frontend/src/pages/AdminOperationsPage.tsx`; `backend/src/adminOperations.ts` |

### Front Desk

| Story | Behavior visible in source | Key source files |
|---|---|---|
| US09 — View schedule by role | Front Desk sees slot states and patient details for owned records within role-authorized endpoints. | `frontend/src/pages/FrontDeskPage.tsx`; `backend/src/routes.ts` L694 |
| US12 — Check in | Front Desk can check in patients within the configured time window; role and ownership rules apply. | `frontend/src/pages/FrontDeskPage.tsx`; `backend/src/routes.ts` L620 |
| US13 — Walk-in registration | Front Desk looks up a patient by IIN, registers/reuses patient data, selects a free slot, and assigns booked/occupied state. | `frontend/src/pages/FrontDeskPage.tsx`; `backend/src/routes.ts` L765; `backend/src/visitTime.ts` |
| US14 — No-show release and slot reuse | The lifecycle worker releases overdue unchecked bookings; Front Desk can claim eligible available slots. | `backend/src/appointmentLifecycle.ts` L10; `backend/src/routes.ts` L772 |

### Optional extra: AI Assistant

Outside the 30 core stories. The Sheet defines EX01 for a **Registered user** and status **In progress**. The current assistant endpoint is Patient-only and uses Groq when configured to guide or propose a booking; it does not book autonomously. Live-provider acceptance is not established. Source: `backend/src/assistant.ts`.

### Scope conflict: Parking

The designated Sheet explicitly excludes parking services/rates from US22 and parking charges/estimates from US24. The older 34-ID candidate remains a historical conflicting source. Current Manager pricing and patient cost flows are consistent with the designated scope; the legacy schema/calculator retains Parking code as maintenance residue.

---

## 3. System Architecture

### 3.1 System boundaries

HappyPatient has a browser SPA, a monolithic Express API, and PostgreSQL persistence. Resend provides email delivery and Groq supports the optional patient assistant. The browser is responsible for presentation; the API enforces access rules and coordinates database operations. Three background workers run within the API process.

```mermaid
flowchart TB
    subgraph client[Browser]
        SPA["React 19 SPA<br/>React Router 7, TypeScript, CSS"]
    end
    subgraph api_process[Node.js API process]
        HTTP["Express 5<br/>Authentication, roles, validation"]
        Logic["Booking, practice addresses<br/>clinical records, pricing, administration"]
        Jobs["Three in-process workers<br/>release, reminders, email retry"]
        AI["Optional patient AI assistant"]
        Email["Persisted notification delivery"]
        ORM["Prisma 6 client"]
        HTTP --> Logic
        HTTP --> AI
        Logic --> ORM
        Logic --> Email
        Jobs --> ORM
        Jobs --> Email
        Email --> ORM
    end
    PG[("PostgreSQL<br/>records, snapshots, notifications, audits")]
    Resend["Resend email service"]
    Groq["Groq model API"]
    Scheduler["External scheduler<br/>deployment configuration unverified"]
    SPA -->|"REST /api, Bearer JWT"| HTTP
    ORM -->|SQL| PG
    Email --> Resend
    AI -->|HTTPS| Groq
    AI -->|Read and propose tools| ORM
    Scheduler -.->|"Authenticated POST /api/internal/jobs"| HTTP
```

*Source: `backend/src/app.ts`, `backend/src/server.ts`, `docker-compose.yml`. The dashed scheduler arrow describes a supported integration; production caller configuration is unverified.*

| Boundary | Responsibilities | Source |
|---|---|---|
| Browser SPA | Role-specific routes, forms, search, booking, Profile tabs, schedule and record views | `frontend/src/main.tsx`, `frontend/package.json` |
| API process | Express routing, JWT middleware, role checks, validation, business rules, three workers | `backend/src/app.ts`, `backend/src/server.ts` |
| Persistence | Prisma Client against PostgreSQL; database constraints and triggers supplied by migrations | `backend/prisma/schema.prisma`, `backend/src/prisma.ts` |
| Providers | Resend email (optional); Groq assistant API (optional) | `backend/src/emailDelivery.ts`, `backend/src/assistant.ts` |

### 3.2 Application layers

```mermaid
flowchart LR
    Pages["React pages and shared components"] --> Client["AuthContext and typed API client"]
    Client --> Routes["Express routers"]
    Routes --> Guards["JWT, roles and doctor approval"]
    Guards --> Domains["Scheduling, clinical history, pricing,<br/>locations and doctor applications"]
    Domains --> Prisma["Prisma Client"]
    Domains --> Notices["Notification recording and email delivery"]
    Workers["API-process workers"] --> Prisma
    Workers --> Notices
    Prisma --> Database[(PostgreSQL)]
```

### 3.3 Identity and authorization

The role enum is `PATIENT`, `DOCTOR`, `MANAGER`, `FRONT_DESK`. Prisma maps `MANAGER` to stored `ADMIN`; token verification normalizes legacy `ADMIN` roles on read (`backend/src/auth.ts`). Passwords use Node crypto scrypt with a random salt; legacy bcrypt hashes are verified and upgraded at next sign-in. Doctor scheduling additionally requires approved status (`backend/src/middleware.ts`).

Medical-history policy (`backend/src/medicalHistoryPolicy.ts`) permits a patient to read their own history and a doctor with an `OCCUPIED` or future `BOOKED` relationship to the patient. Manager and Front Desk roles do not gain access through that policy. `OCCUPIED` represents checked-in and in-progress visits; there is no separate COMPLETED SlotStatus and no separate Visit table.

### 3.4 Booking, check-in, and snapshot flow

```mermaid
sequenceDiagram
    actor Patient
    participant UI as React SPA
    participant API as Express API
    participant DB as PostgreSQL via Prisma
    participant N as Notification
    participant E as Resend
    Patient->>UI: Search for a doctor
    UI->>API: GET /api/doctors?category=Cardiology&timeZone=Asia%2FAlmaty
    API->>DB: Approved doctors, active category, eligible location
    API->>DB: Next free slots and current consultation prices
    API-->>UI: 200 doctors collection
    Patient->>UI: Choose a free slot and confirm
    UI->>API: POST /api/doctors/:doctorId/schedule/:slotId/book
    Note over UI,API: Body contains visitPurpose and channel. Patient JWT required.
    API->>DB: Load approved doctor with active category
    alt Doctor unavailable
        API-->>UI: 404
    else Doctor eligible
        API->>DB: Prior occupied visits and active effective pricing rules
        API->>API: Derive first/follow-up type and capture price/place snapshot
        alt No consultation price
            API-->>UI: 409 price unavailable
        else Price available
            API->>DB: updateMany where slot is FREE and startAt is future
            alt Updated count is zero
                API-->>UI: 409 slot unavailable
            else Updated count is one
                API->>DB: Read slot response fields
                API->>N: Start booking notification recording without awaiting completion
                API-->>UI: 201 slot and reference
                Note over N, E: Delivery may interleave with response, persisted state supports retry.
                N->>DB: Record notifications and delivery payload
                N->>E: Attempt configured email delivery
            end
        end
    end
    Patient->>UI: Check in near the visit time
    UI->>API: POST /api/appointments/:slotId/check-in
    Note over UI,API: Patient, Front Desk or Manager, patients limited to their own booking.
    API->>DB: Read booking and patient
    API->>API: Validate BOOKED status and time window
    Note over API: Opens 30 minutes before start, closes at start plus 10 minutes.
    alt Missing, forbidden, already occupied or outside window
        API-->>UI: 404, 403, 409 or 400 as applicable
    else Eligible check-in
        rect rgb(235, 245, 255)
            Note over API,DB: One Prisma transaction
            API->>DB: updateMany where id, status BOOKED and patientId match
            alt Updated count is zero
                DB-->>API: No receipt created by this request
            else Updated count is one
                API->>DB: Upsert Receipt by unique slotId
                DB-->>API: Receipt
            end
        end
        alt Concurrent request changed booking
            API-->>UI: 409
        else Transaction returned receipt
            API->>N: Start check-in notification recording
            API-->>UI: 200 checkedIn, reference, receipt
            N->>DB: Persist notification delivery state
            N->>E: Attempt configured receipt email with PDF
        end
    end
```

*The conditional FREE→BOOKED update protects against concurrent booking. Pricing resolution precedes the update and is not part of the same database transaction. Check-in update and receipt upsert share a transaction. Notification recording is asynchronous. Sources: `backend/src/routes.ts` L530, L620; `backend/src/bookingSnapshot.ts`.*

Rescheduling conditionally takes a future free slot, frees the old booking, and records its cancellation within **one transaction**. Original `bookedAt`, consultation price/rule, and place are transferred to the new slot. Source: `backend/src/routes.ts` L589.

### 3.5 Background work and inactive modules

`server.ts` registers exactly three recurring workers via the `every()` helper: `releaseUnattendedSlots`, `sendUpcomingReminders`, and `retryPendingEmails`. Default intervals are 60 seconds. No-show release uses a 10-minute grace period; reminder windows default to 24 and 2 hours before the visit.

`POST /api/internal/jobs` checks a bearer `JOBS_SECRET` and invokes those three jobs only. `runAndStoreIntegrity` and `runDailyIntegrityIfDue` exist in `adminOperations.ts` but no runtime caller was found in the inspected source; integrity checking is not an active scheduled worker. `clock.ts` defines `installAppClock` but no caller installs it; `/api/time` returns `enabled:false`.

### 3.6 Deployment configuration (source-verified, not production-verified)

The Docker Compose stack (`docker-compose.yml`) defines separate `postgres` (PostgreSQL 16-alpine), `backend`, and `frontend` services. Both application Dockerfiles use `node:22-alpine`. The backend `start` script runs `prisma migrate deploy` before `dist/server.js`. The frontend Docker image serves Vite-compiled assets with `nginx:1.27-alpine`; whether Nginx is used in the hosted Render deployment was not independently verified.

The Vite development server proxies `/api` to `localhost:4000`. The build also copies `index.html` to `404.html` as a static-host deep-link fallback. The frontend Nginx configuration (Docker only) proxies `/api/` to `http://backend:4000/api/`.

**Documented hosted URLs (not contacted during this inspection):**
- Frontend: `https://happypatient-f.onrender.com`
- API: `https://happypatient.onrender.com/api`

Sleeping Render instances pause process timers; an external scheduler calling `POST /api/internal/jobs` is a supported but unverified operational integration.

---

## 4. Data Modeling

### 4.1 Schema baseline

The schema is at `backend/prisma/schema.prisma` (commit `1027739`). The source contains **19 Prisma models, 7 enums, and 25 migration.sql files**. Whether all 25 migrations have been applied to any particular database was not verified during this inspection.

### 4.2 Entity-relationship diagram

```mermaid
erDiagram
    User {
        string id PK
        string email UK
        string passwordHash
        string firstName
        string lastName
        string phone UK "nullable"
        string iin UK "nullable"
        Role role
        datetime createdAt
        datetime updatedAt
    }
    Doctor {
        string id PK
        string userId FK UK
        string categoryId FK
        string office "nullable"
        string city "nullable"
        string locationId FK "nullable"
        string clinicName "nullable"
        string streetAddress "nullable"
        string officeNumber "nullable"
        int consultationFee "nullable"
        DoctorVerificationStatus verificationStatus
        datetime createdAt
        datetime updatedAt
    }
    DoctorApplication {
        string id PK
        string doctorId FK UK
        string documentName
        string documentType
        bytes documentBytes
        int documentSize
        string documentHash
        datetime submittedAt
        datetime reviewedAt "nullable"
        string reviewerId FK "nullable"
        string rejectionReason "nullable"
        int version
    }
    Category {
        string id PK
        string name UK
        datetime createdAt
        boolean active
    }
    ResetToken {
        string id PK
        string userId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt "nullable"
        datetime createdAt
    }
    ScheduleSlot {
        string id PK
        string doctorId FK
        string patientId FK "nullable"
        datetime startAt
        datetime endAt
        SlotStatus status
        string visitPurpose "nullable"
        string consultationType "nullable"
        datetime bookedAt "nullable"
        int consultationPriceKzt "nullable"
        string consultationRuleId "nullable"
        json place "nullable"
        datetime checkedInAt "nullable"
        string checkedInById FK "nullable"
        datetime createdAt
        datetime updatedAt
    }
    Notification {
        string id PK
        string eventKey UK
        string userId FK
        string slotId FK "nullable"
        string type
        string channel
        string status
        string subject
        string message
        string error "nullable"
        datetime createdAt
        datetime deliveredAt "nullable"
        datetime readAt "nullable"
        json deliveryPayload "nullable"
        int attempts
        datetime nextAttemptAt "nullable"
        datetime lockedUntil "nullable"
    }
    Receipt {
        string id PK
        string slotId FK UK
        string patientId FK
        string reference UK
        string status
        datetime createdAt
        datetime printedAt "nullable"
    }
    CancelledAppointment {
        string id PK
        string slotId FK "nullable"
        string patientId FK
        string doctorId FK
        datetime startAt
        datetime endAt
        string visitPurpose "nullable"
        string reason
        string cancelledById FK "nullable"
        Role cancelledByRole
        json place "nullable"
        datetime createdAt
    }
    ExpiredAppointment {
        string id PK
        string appointmentId
        string slotId
        string doctorId
        string patientId "nullable"
        datetime startAt
        datetime endAt
        datetime bookingVersion
        string status
        string reason
        json place "nullable"
        datetime createdAt
    }
    MedicalEntry {
        string id PK
        string patientId FK
        string doctorId FK
        string appointmentId FK "nullable"
        MedicalEntryCategory category
        string title
        string body
        json results "nullable"
        datetime createdAt
        datetime updatedAt
        int patientSequence
    }
    PricingRule {
        string id PK
        PricingKind kind
        string doctorId "nullable"
        string categoryId FK "nullable"
        string consultationType "nullable"
        string serviceCode "nullable"
        string officeId FK "nullable"
        string scopeKey
        string serviceName "nullable"
        int amountKzt
        int ratePerHourKzt "nullable"
        int freeMinutes
        ParkingRounding rounding
        int dailyCapKzt "nullable"
        datetime effectiveFrom
        datetime effectiveTo "nullable"
        boolean active
        string createdById FK "nullable"
        datetime createdAt
        string versionOfId FK "nullable"
    }
    PricingRuleAudit {
        string id PK
        string ruleId FK
        string actorId FK "nullable"
        string action
        json oldValue "nullable"
        json newValue "nullable"
        datetime createdAt
    }
    HistoryAccessAudit {
        string id PK
        string actorId FK "nullable"
        Role actorRole "nullable"
        string targetPatientId
        string endpoint
        string outcome
        datetime createdAt
    }
    ReminderSent {
        string id PK
        string appointmentId FK
        datetime bookingVersion
        string kind
        datetime sentAt
    }
    Location {
        string id PK
        string name
        LocationKind kind
        string parentId FK "nullable"
        boolean active
        datetime createdAt
    }
    ReferenceDataAudit {
        string id PK
        string actorId FK "nullable"
        string entity
        string entityId
        string action
        json oldValue "nullable"
        json newValue "nullable"
        datetime createdAt
    }
    IntegrityRun {
        string id PK
        datetime startedAt
        datetime finishedAt "nullable"
        string status
        json results "nullable"
    }
    VisitTreatment {
        string id PK
        string slotId FK
        string serviceCode "nullable"
        string serviceName
        int amountKzt
        int quantity
        int unitPriceKzt "nullable"
        string ruleId "nullable"
        string addedById "nullable"
        datetime createdAt
    }
    User ||..o| Doctor : "Doctor.userId"
    Category ||..o{ Doctor : "Doctor.categoryId"
    Location |o..o{ Doctor : "Doctor.locationId"
    Doctor ||..o| DoctorApplication : "DoctorApplication.doctorId"
    User |o..o{ DoctorApplication : "DoctorApplication.reviewerId"
    User ||..o{ ResetToken : "ResetToken.userId"
    Doctor ||..o{ ScheduleSlot : "ScheduleSlot.doctorId"
    User |o..o{ ScheduleSlot : "ScheduleSlot.patientId"
    User |o..o{ ScheduleSlot : "ScheduleSlot.checkedInById"
    User ||..o{ Notification : "Notification.userId"
    ScheduleSlot |o..o{ Notification : "Notification.slotId"
    ScheduleSlot ||..o| Receipt : "Receipt.slotId"
    User ||..o{ Receipt : "Receipt.patientId"
    ScheduleSlot |o..o{ CancelledAppointment : "CancelledAppointment.slotId"
    User ||..o{ CancelledAppointment : "CancelledAppointment.patientId"
    Doctor ||..o{ CancelledAppointment : "CancelledAppointment.doctorId"
    User |o..o{ CancelledAppointment : "CancelledAppointment.cancelledById"
    User ||..o{ MedicalEntry : "MedicalEntry.patientId"
    Doctor ||..o{ MedicalEntry : "MedicalEntry.doctorId"
    ScheduleSlot |o..o{ MedicalEntry : "MedicalEntry.appointmentId"
    Category |o..o{ PricingRule : "PricingRule.categoryId"
    User |o..o{ PricingRule : "PricingRule.createdById"
    Location |o..o{ PricingRule : "PricingRule.officeId"
    PricingRule |o..o{ PricingRule : "PricingRule.versionOfId"
    PricingRule ||..o{ PricingRuleAudit : "PricingRuleAudit.ruleId"
    User |o..o{ PricingRuleAudit : "PricingRuleAudit.actorId"
    User |o..o{ HistoryAccessAudit : "HistoryAccessAudit.actorId"
    ScheduleSlot ||..o{ ReminderSent : "ReminderSent.appointmentId"
    Location |o..o{ Location : "Location.parentId"
    User |o..o{ ReferenceDataAudit : "ReferenceDataAudit.actorId"
    ScheduleSlot ||..o{ VisitTreatment : "VisitTreatment.slotId"
```

*Dashed lines are non-identifying relations. `||` = exactly one; `|o` = zero or one; `o{` = zero or many. Nullable scalars are labeled. `PricingRule.doctorId`, `ScheduleSlot.consultationRuleId`, `VisitTreatment.ruleId`, `VisitTreatment.addedById`, `HistoryAccessAudit.targetPatientId`, and all `ExpiredAppointment` ID fields are scalars without declared Prisma relations. The architecture and data-model diagrams were rendered locally with Mermaid CLI 11.4.0; GitHub's built-in Mermaid renderer was not tested.*

### 4.3 Enum inventory

| Enum | Values |
|---|---|
| `Role` | `PATIENT`; `DOCTOR`; `MANAGER` (stored as `ADMIN`); `FRONT_DESK` |
| `SlotStatus` | `FREE`; `BOOKED`; `OCCUPIED` |
| `DoctorVerificationStatus` | `PENDING`; `APPROVED`; `REJECTED` |
| `MedicalEntryCategory` | `test`; `anamnesis`; `conclusion` |
| `PricingKind` | `visit`; `treatment`; `parking` (legacy — excluded from active pricing input) |
| `ParkingRounding` | `per_started_hour`; `per_minute` |
| `LocationKind` | `city`; `clinic`; `floor`; `office` |

Completed visits are represented by `OCCUPIED` slots past their `endAt` time. There is no separate Visit table or `COMPLETED` SlotStatus.

### 4.4 Key design patterns

**Booking snapshot.** `ScheduleSlot` carries `bookedAt`, `consultationPriceKzt`, `consultationRuleId`, and `place` (JSON). These are written at booking time and copied verbatim on reschedule, so later changes to the doctor's address or pricing catalog do not rewrite historical visit records. `CancelledAppointment` and `ExpiredAppointment` also carry a `place` JSON field for the same reason.

**Audit tables.** `PricingRuleAudit`, `HistoryAccessAudit`, and `ReferenceDataAudit` record every significant change and every denied clinical-history access. `HistoryAccessAudit` stores no note content.

**Reminder deduplication.** `ReminderSent` has a `@@unique([appointmentId, bookingVersion, kind])` constraint. The worker inserts with this key; a unique-violation means the reminder was already sent for the current booking version and window, so it skips without error.

**PricingRule versioning.** The `versionOfId` self-reference links a new rule to the rule it supersedes. The Manager can deactivate a rule and create a replacement; both are retained for audit.

**Database chronology guard.** Migration `20261106120000_sprint56_database_guards` installs a PostgreSQL trigger on `MedicalEntry` that rejects DELETE operations, assigns `patientSequence` using an advisory lock, sets `createdAt` from an application clock or UTC, and prevents updates to `patientId`, `patientSequence`, or `createdAt`. When a visit is linked, patient/doctor ownership must agree and creation time cannot precede the visit.

---

## 5. UI Design

### 5.1 Design approach

The implemented interface is English-only and uses CSS design tokens for colour, spacing and typography in `frontend/src/styles/global.css` and `frontend/src/styles/redesign.css`, with scoped feature styles and shared React components rather than an external component library. Layouts use CSS Grid/Flexbox and responsive breakpoints; current browser evidence covers mobile (390 px) and desktop (1366 px) states.

The project owner has reviewed the [Happy Patient D Figma design](https://www.figma.com/design/gz2dT0Qs0gS15JEM2NnuA5/Happy-Patient-D?node-id=6-18) and confirms that it is complete and correct, including the recreated interface and components. The project team confirms that the design was created after the working application. The design is therefore a completed post-implementation artifact. The canonical screen/task map links US01–US30 and EX01 to user roles, tasks, implementation routes/components and available browser evidence; it uses screen and shared-flow groupings without inventing frame names, counts or prototype interactions.

The codebase's shared components and page-level layouts complement the design. Browser records show examples of reusable responsive patterns: Patient search filters/results, a shared booking flow/confirmation, Doctor Profile tabs/address editor, Manager appointment filters/table, and Front Desk specialty search. The sticky `.hp-topbar` is 74 px in the inspected build; the booking confirmation makes the assistant static to avoid covering confirmation actions. See the [Figma design note](ui-evidence/05-figma-design.md) and [canonical screen/task map](ui-evidence/05-figma-task-map.csv).

Figma appearance, implemented UI and observed browser behavior are different evidence classes. Browser captures below came from a local Vite application with intercepted synthetic API responses. They are evidence of the rendered implementation in those test states, not proof of Figma contents, backend persistence or human usability.

### 5.2 Screen inventory and task map

The task map covers canonical `US01`–`US30` from the project-owner-designated backlog and includes the supported role, task, implementation route/component, the supplied Figma design reference and available browser evidence. Automatic lifecycle, reminder, authorization and data-integrity behavior is linked to its user-facing flow rather than assigned a fabricated standalone screen.

| Screen / shared flow | Route | Role | Canonical story IDs | Source |
|---|---|---|---|---|
| Account access and profile | `/login`, `/register`, `/profile` | Registered user / Patient / Doctor / Manager / Front Desk | US01–US03 | `AuthPages.tsx`; `ProfilePage.tsx`; `RouteGuards.tsx` |
| Doctor search | `/search` | Patient; Front Desk discovery | US06 | `Search.tsx`; `DoctorSearchForm.tsx` |
| Booking and confirmation | `/book/:doctorId` | Patient | US09, US10 | `Schedule.tsx`; `PatientBookingFlow.tsx` |
| Appointment management | `/appointments` | Patient; Doctor cancellation | US11 | `PatientAppointments.tsx`; `Schedule.tsx` |
| Doctor practice address | `/profile?tab=practice` | Doctor | US07 | `ProfilePage.tsx`; `DoctorPracticePage.tsx` |
| Doctor verification and Manager review | `/profile?tab=verification`, `/manager/doctors` | Doctor; Manager | US04, US05 | `DoctorApplicationPage.tsx`; `AdminDoctorsPage.tsx` |
| Schedule and availability | `/doctor/schedule`, schedule views | Doctor; Patient; clinic staff | US08, US09 | `DoctorSchedulePage.tsx`; `Schedule.tsx`; `DoctorDashboard.tsx` |
| Front Desk daily visits and walk-in | `/front-desk` | Front Desk | US06, US09, US12, US13, US15 | `FrontDeskPage.tsx`; `WalkInSlotPicker.tsx` |
| Visit notes, categories and history | `/doctor/visits/:slotId`, `/medical-history` | Doctor; Patient | US16–US20 | `DoctorVisitPage.tsx`; `MedicalHistory.tsx`; `MedicalHistoryPage.tsx` |
| Receipt and itemized costs | `/appointments`, receipt view | Patient; Front Desk | US15, US24 | `PatientAppointments.tsx`; `ReceiptView.tsx` |
| Pricing and visit treatments | `/manager/pricing`, Doctor visit | Manager; Doctor | US21–US23 | `ManagerPricingPage.tsx`; `VisitTreatments.tsx` |
| Reminders and automatic release | Notification center; background lifecycle | Patient; automatic system behavior | US14, US25 | `NotificationBell.tsx`; `appointmentLifecycle.ts` |
| Manager operations and reporting | `/manager/appointments`, `/manager/statistics`, `/manager/reference-data`, `/manager/users` | Manager | US26–US30 | `AdminDashboard.tsx`; `AdminAppointmentsPage.tsx`; `AdminOperationsPage.tsx`; `AdminUsersPage.tsx` |
| AI Assistant (Extra) | Assistant widget | Registered user in Sheet; Patient-only in current API | EX01 | `AssistantWidget.tsx`; `assistant.ts` |

*Full story-to-screen map: [05-figma-task-map.csv](ui-evidence/05-figma-task-map.csv), covering US01–US30 and EX01.*

### 5.3 Representative screenshots

All screenshots were captured with Playwright against a local Vite dev server (`http://127.0.0.1:5179`) using **intercepted synthetic API responses**. No real database was running. These screenshots confirm UI rendering and state transitions; they do not prove backend persistence or hosted production behavior.

The following are retained **implemented-interface browser screenshots**, not Figma exports. Each caption states the user task and canonical story mapping. The owner-reviewed Figma design is linked above as the completed design source.

**Patient task — find suitable doctors by specialty/location (US06): populated results**

| Viewport | Screenshot |
|---|---|
| 1366×768 | ![Doctor search results desktop](ui-evidence/screenshots/search-patient-results-1366x768.png) |
| 390×844 | ![Doctor search results mobile](ui-evidence/screenshots/search-patient-results-390x844.png) |

**Patient task — filter search results by specialty (US06)**

| Viewport | Screenshot |
|---|---|
| 1366×768 | ![Doctor search filtered](ui-evidence/screenshots/search-patient-filtered-1366x768.png) |

**Patient task — book a slot and review confirmation (US10; shared schedule context US09)**

| Viewport | Screenshot |
|---|---|
| 1366×768 | ![Booking confirmation desktop](ui-evidence/screenshots/booking-confirmation-1366x768.png) |
| 390×844 | ![Booking confirmation mobile](ui-evidence/screenshots/booking-confirmation-390x844.png) |

**Doctor task — view or change the saved practice address (US07)**

| State | Viewport | Screenshot |
|---|---|---|
| View | 1366×768 | ![Practice view desktop](ui-evidence/screenshots/doctor-profile-practice-view-1366x768.png) |
| View | 390×844 | ![Practice view mobile](ui-evidence/screenshots/doctor-profile-practice-view-390x844.png) |
| Edit (prefilled) | 1366×768 | ![Practice edit desktop](ui-evidence/screenshots/doctor-profile-practice-edit-1366x768.png) |
| Edit (prefilled) | 390×844 | ![Practice edit mobile](ui-evidence/screenshots/doctor-profile-practice-edit-390x844.png) |
| Failed save | 390×844 | ![Practice error mobile](ui-evidence/screenshots/doctor-profile-practice-error-390x844.png) |
| Failed save | 1366×768 | ![Practice error desktop](ui-evidence/screenshots/doctor-profile-practice-error-1366x768.png) |
| Saved | 1366×768 | ![Practice saved desktop](ui-evidence/screenshots/doctor-profile-practice-saved-1366x768.png) |

**Doctor/Manager tasks — inspect qualification status and review outcome (US04–US05)**

| State | Viewport | Screenshot |
|---|---|---|
| Approved | 1366×768 | ![Verification approved desktop](ui-evidence/screenshots/doctor-profile-verification-1366x768.png) |
| Approved | 390×844 | ![Verification approved mobile](ui-evidence/screenshots/doctor-profile-verification-390x844.png) |
| Rejected | 1366×768 | ![Verification rejected desktop](ui-evidence/screenshots/doctor-profile-verification-rejected-1366x768.png) |

**Manager task — filter and inspect operational appointments (US27)**

| State | Viewport | Screenshot |
|---|---|---|
| Default | 1366×768 | ![Manager appointments desktop](ui-evidence/screenshots/manager-appointments-1366x768.png) |
| Default | 390×844 | ![Manager appointments mobile](ui-evidence/screenshots/manager-appointments-390x844.png) |
| Filtered by doctor | 1366×768 | ![Manager appointments doctor filter](ui-evidence/screenshots/manager-appointments-doctor-filter-1366x768.png) |

**Front Desk tasks — find doctors and filter daily visits by specialty (US06, US09, US13)**

| State | Viewport | Screenshot |
|---|---|---|
| Default | 1366×768 | ![Front Desk default desktop](ui-evidence/screenshots/front-desk-specialty-1366x768.png) |
| Default | 390×844 | ![Front Desk default mobile](ui-evidence/screenshots/front-desk-specialty-390x844.png) |
| Dropdown open | 1366×768 | ![Front Desk dropdown](ui-evidence/screenshots/front-desk-specialty-open-1366x768.png) |
| Filtered (Pediatrics) | 1366×768 | ![Front Desk filtered](ui-evidence/screenshots/front-desk-specialty-filtered-1366x768.png) |

### 5.4 Proposed usability protocol

**Human usability testing has not been conducted.** The project owner has reviewed and confirmed the completed Figma design, including its interface and components. Design completion does not substitute for participant-based usability research. The protocol below is a proposal only; it has not been executed and must not be represented as completed evidence.

| Element | Proposal |
|---|---|
| **Participants** | A small group of participants with varying technical backgrounds, including at least some with patient-role and doctor-role use cases. The number and recruitment criteria should be agreed with the supervisor before recruitment begins. |
| **Tasks** | (1) Register and find a doctor by specialty. (2) Book an appointment and view the confirmation. (3) Cancel or reschedule a booking. (4) As a Doctor, update the practice address and check that the change appears in search results. (5) As a Doctor, add a clinical note to a checked-in visit. |
| **Method** | Moderated think-aloud sessions with screen recording; each task is timed and pass/fail is recorded. |
| **Measures** | Task completion rate, time-on-task, error count per task, and a post-session usability scale (e.g., SUS). |
| **Environment** | Hosted staging environment with synthetic data; no real patient data is used. |
| **Known issues to monitor** | UI-DEF-01 (error feedback obscured on mobile practice address save), UI-DEF-02 (Manager appointments toolbar overflow), UI-DEF-04 (sort control truncation and assistant launcher overlap), UI-DEF-05 (Edit Profile button on non-personal tabs). |

### 5.5 Browser acceptance results

The existing browser acceptance record ran 9 scenarios (BA-01 through BA-09) across **15 individual result rows** using intercepted synthetic API responses against the local dev server with Playwright. This report preserves those historical results; they are not rerun by adding the Figma source. All results use intercepted API responses; no real database was used.

| Scenario | Focus | Result |
|---|---|---|
| BA-01 | Patient doctor search, filters, empty and error states | **PASS** (with layout/UX observations: sort truncation, assistant launcher overlap) |
| BA-02 | Booking confirmation visibility below sticky header | **PASS** (with text-wrap defect: email wraps mid-word at 1366×768) |
| BA-03 | Practice address: change, prefill, cancel, focus management | **PASS** |
| BA-04 | Practice address: street-clearing on clinic/city change | **PASS** |
| BA-05 | Practice address: failed save error visibility | **FAIL** — at 390×844, error banner rendered behind sticky header; at 1366×768, save button displaced below viewport |
| BA-06 | Practice address: successful save and summary update | **PASS** (synthetic session; real database persistence separately addressed in §7.5) |
| BA-07 | Doctor profile personal and verification tabs | **PASS** (with minor UI consistency observations: Edit Profile button on non-personal tabs; rejected-doctor sidebar still shows schedule) |
| BA-08 | Manager appointments filters, table, doctor combobox | **FAIL** at 1366×768 — toolbar overflow clips count label; table overflows `.table-wrap`, hiding Details column; doctor name truncates |
| BA-09 | Front Desk specialty search filter | **PASS** |

**Summary across 15 result rows: 13 passed, 2 failed.** The 9 scenario groups each exercise one or more viewports or sub-states; the 15 count reflects individual pass/fail assessments across those checks. These are frontend rendering checks with synthetic data, not backend acceptance tests. Real database persistence, production behavior, and performance are not covered.

**Identified UI defects (not fixed during this inspection):**

| ID | Route | Viewport | Defect |
|---|---|---|---|
| UI-DEF-01 | `/profile?tab=practice` | 390×844 and 1366×768 | Failed-save error banner rendered at top of form; at 390×844 it is partially hidden behind the 74 px sticky header when user is scrolled to the Save button. |
| UI-DEF-02 | `/manager/appointments` | 1366×768 | Toolbar overflows container (1042 px vs 1008 px), clipping count label; appointments table (1321 px) overflows `.table-wrap` (1008 px), hiding the Details column off-screen. |
| UI-DEF-03 | `/book/:doctorId` | 1366×768 | Email address wraps mid-word in the booking confirmation 2-column grid. |
| UI-DEF-04 | `/search` | 390×844 and 1366×768 | Sort `<select>` clips "Recommended" at 390×844; fixed assistant launcher overlaps `.fd-grid` on both viewports while scrolling. |
| UI-DEF-05 | `/profile?tab=practice`, `/profile?tab=verification` | Both | "Edit Profile" button is visible in the summary card on non-personal tabs but clicking it has no effect there; rejected-doctor sidebar card still shows schedule availability counter. |

---

## 6. Development

### 6.1 Inspection metadata

| Field | Value |
|---|---|
| Inspection date | 2026-12-07 (Asia/Almaty) |
| Branch | `sprint4-6-and-cleanup` |
| HEAD commit | `1027739402ceb9d98d85d2c0a23445e6a52f7899` |

Five files were staged but not committed: `.claude/launch.json`, `submissions/HANDOFF.md`, `submissions/demo-script-sprint5-6.md`, `submissions/user-stories.tsv`, and `submissions/user-stories.xlsx`. No tracked files had unstaged changes.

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
export async function bookingSnapshot(doctor, type, at = new Date(), db = prisma) {
  const rule = resolvePricingRule(await db.pricingRule.findMany({...}), 'visit', at, ...);
  return { bookedAt: at, consultationPriceKzt: ..., place: placeSnapshot(doctor) };
}

// backend/src/routes.ts (simplified)
const booked = await prisma.scheduleSlot.updateMany({
  where: { id: slotId, status: SlotStatus.FREE, startAt: { gt: new Date() } },
  data: { status: SlotStatus.BOOKED, patientId: req.user!.id, ...snapshot },
});
if (booked.count === 0) return res.status(409).json({ error: 'This slot is no longer available.' });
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
  return (parts ? 100 : 0) + (r.doctorId ? 30 : r.categoryId ? 20 : r.officeId ? 10 : 0) + parts;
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
#      export DATABASE_URL='postgresql://happypatient:happypatient@localhost:5433/happypatient?schema=public'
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
| `ASSISTANT_DAILY_LIMIT` | Defaults to `40`; enforced by the per-patient daily rate-limiter in `assistant.ts` **before** the missing-key check; has no effect when `GROQ_API_KEY` is absent |
| `JOBS_SECRET` | External scheduler cannot authenticate when absent; in-process timers still run |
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

### 6.6 Verification commands (not run during this inspection)

```sh
npm run typecheck
npm run build
npm test   # unit tests only without SPRINT4_DATABASE_URL

# Full acceptance run with a disposable QA database:
DATABASE_URL="$QA_DATABASE_URL" SPRINT4_DATABASE_URL="$QA_DATABASE_URL" \
  RESEND_API_KEY= GROQ_API_KEY= npm test
```

---

## 7. Testing

### 7.1 Test inventory

| Suite | Files | Runner | Notes |
|---|---|---|---|
| Frontend component/page tests | 33 test files | Vitest + jsdom | Mostly mock-based; Testing Library renders |
| Backend unit/API tests | 18 test files | Vitest + Supertest | Includes mocked email/AI |
| PostgreSQL acceptance tests | `completion.integration.test.ts`, `sprint4.integration.test.ts` | Vitest | Opt-in via `SPRINT4_DATABASE_URL`; skip automatically without it |

### 7.2 Current validated baseline

The following results were recorded on 2026-12-07 at the current HEAD. Full evidence is in [`testing/07-current-validation.md`](testing/07-current-validation.md) and its logs.

| Check | Result |
|---|---|
| **Commit** | `1027739402ceb9d98d85d2c0a23445e6a52f7899` |
| **Frontend tests** | 33 files; **151 passed**, 0 failed, 0 skipped |
| **Backend tests** (including PostgreSQL acceptance) | 18 files; **268 passed**, 0 failed, 0 skipped |
| **PostgreSQL acceptance cases** | 20 — 15 from `completion.integration.test.ts`, 5 from `sprint4.integration.test.ts` |
| **Frontend typecheck** | Passed |
| **Backend typecheck** | Passed |
| **Frontend production build** | Passed |
| **Backend production build** | Passed |
| **Migrations applied** | All 25, to a fresh disposable local PostgreSQL 18.6 database |

**Database environment.** Docker was unavailable. A temporary PostgreSQL 18.6 cluster was initialized at `/tmp/happypatient-pg-20261207-1735`, listening only on `127.0.0.1:55439`. Both `DATABASE_URL` and `SPRINT4_DATABASE_URL` were set to this cluster; prior database URL values were unset. All 25 migrations were applied; `prisma migrate status` reported schema up to date. The cluster was stopped and its directory removed after the run. No seed was run; no application, hosted, or production database was used. See [`testing/logs/01-database.log`](testing/logs/01-database.log) and [`testing/logs/02-test-results.log`](testing/logs/02-test-results.log).

**Limitations of this baseline.** This run does not verify:
- PostgreSQL 16 (the Docker Compose target); the disposable cluster used PostgreSQL 18.6.
- Hosted or production deployment, scheduler configuration, or provider delivery.
- Independent per-story acceptance coverage for all 30 stories. The suite title "30-story acceptance" is not proof that every US01–US30 story has its own independent acceptance test.
- Human usability testing remains pending; the proposed protocol has not been executed.
- A fresh doctor-profile read after save (see §7.5).

### 7.3 Historical test counts

The following counts are from prior project documents at different commits. They are retained as context but are superseded by the validated baseline above.

| Source | Commit | Backend | Frontend | Notes |
|---|---|---|---|---|
| `docs/sprint4.md` | Earlier | 137 | 68 | Earlier baseline |
| `docs/sprint56-status.md` | Earlier | 167 | 68 | Earlier baseline |
| README (undated) | — | 268 | 108 | Conflicts with later reports |
| 2026-12-05 completion report | `29dfc88` | 268 | 114 | Included 20 PostgreSQL acceptance tests; email mocked |
| 2026-12-07 UI report | `1027739` | — | 143 | Frontend only; no backend rerun recorded |

The README count (108) conflicted with the completion report (114) and the UI report (143). The validated baseline (151 frontend) supersedes all three for the current HEAD.

### 7.4 Acceptance testing approach

The PostgreSQL acceptance suite (`completion.integration.test.ts`) skips automatically unless `SPRINT4_DATABASE_URL` is set. It creates synthetic users and doctors, then exercises booking, medical history, check-in, pricing, and other workflows against a real migrated database.

Component and API unit tests mock external providers (email, AI). Mocked test existence does not constitute evidence of persistence behavior.

### 7.5 Practice-address persistence coverage

The validated run confirmed two relevant cases:

- `completion.integration.test.ts` saves a custom practice address and reads it back through the public doctor-search endpoint, verifying the street address in the search result. *(Validated: search readback passed.)*
- `completion.integration.test.ts` changes the doctor's practice after booking and asserts that the booked appointment retains its recorded office and charge. *(Validated: historical snapshot passed.)*

The integration suite does **not** reload the doctor's profile through the profile endpoint after saving a practice address and assert that the returned data matches. Frontend tests in `DoctorPracticePage.test.tsx` mock both the fetch and the `updateLocation` call; they verify UI behavior, not database persistence. **A direct profile save-and-reload workflow against a real database is not established by this run.** This is the remaining gap that keeps R6 partial (see submission readiness).

### 7.6 Browser acceptance (synthetic)

9 scenarios, 15 result rows assessed. 13 passed; 2 failed (BA-05, BA-08). Full results are in §5.5 and [`ui-evidence/07-browser-acceptance.md`](ui-evidence/07-browser-acceptance.md). These are frontend rendering checks only and do not constitute backend acceptance testing.

### 7.7 Remaining evidence gaps

- Hosted/production persistence and deployment configuration are unverified.
- Live email delivery was not tested against a real recipient; provider mocks were used throughout.
- No human usability study has been conducted.
- PostgreSQL 16 (the Docker Compose target version) was not used; the disposable cluster ran PostgreSQL 18.6.

---

## 8. Maintenance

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

### Activity M2 — Resolve the Parking scope discrepancy

**Problem.** `PricingKind.parking` and `calculateParkingCost` remain in source; the README and completion report exclude Parking; the older 34-ID backlog includes it; no owner decision is recorded. A future developer could accidentally re-enable parking input or misread the schema as active scope.

**Proposed work.** Obtain a written owner decision before changing any code. Depending on the decision:

- *Confirmed excluded, no production parking rows:* remove `PricingKind.parking` and `calculateParkingCost` in a new migration with an explanatory comment; restrict pricing input to `visit`/`treatment`; remove the legacy CSS selector.
- *Confirmed excluded, production parking rows exist:* archive/deactivate existing parking rules by migration (do not delete); apply the input restriction; preserve historical rows for audit.
- *Retained for future scope:* document the decision with canonical story text; update the README to remove the exclusion statement.

In all cases: update the story traceability CSV to remove the current scope-conflict gap entries for US22/US24; document whether the 34-ID TSV/XLSX is superseded or maps onto the 30-story scope.

**Priority:** Medium. **Estimated effort:** 1–2 hours for the owner decision and documentation update; 4–8 hours for the code/migration change if removal is approved.

**Completion criteria:**
- Written owner decision exists and is referenced from the README or a decision log.
- One of: (a) `PricingKind.parking` and `calculateParkingCost` removed in a committed migration with a comment, input restricted to `visit`/`treatment`, legacy CSS removed; (b) existing parking rows archived by migration, input restricted, historical rows preserved; (c) Parking added to backlog with canonical story text, README updated.
- Story traceability CSV updated; TSV/XLSX crosswalk resolved.

### Activity M3 — Complete profile save-and-reload persistence coverage

**Problem.** The validated test run (§7.2) confirmed search readback and historical booking snapshots after a practice-address save. However, the integration suite does not reload the doctor's profile through the profile endpoint after saving and assert the returned address. Frontend tests mock the API calls. A direct profile save-and-reload workflow is not established by the current suite.

**Proposed work.** Add one integration test to `completion.integration.test.ts` that saves a practice address via the practice update endpoint, then reads it back through the doctor profile endpoint, and asserts the returned address matches. Run the suite with `SPRINT4_DATABASE_URL` set to confirm the new case passes.

**Priority:** Low (the two related cases already pass; this closes a narrow gap). **Estimated effort:** 1–2 hours.

**Completion criteria:**
- A new integration test case covers the profile-read-after-save workflow.
- The backend suite passes with 0 skips at HEAD with `SPRINT4_DATABASE_URL` set.
- The test report references the commit and database environment.

---

## Appendix A — Evidence gaps and open questions

The following items remain unresolved. They are reproduced from `evidence/00-open-questions.md` for completeness.

| # | Item |
|---|---|
| 1 | Project-owner-designated backlog: Google Sheet main tab now supplies US01–US30 and sprints; independent instructor approval is not claimed. |
| 2 | Old 34-ID TSV/XLSX remains historical/conflicting; no crosswalk to US01–US30 is fabricated. |
| 3 | EX01 defines Registered-user scope, while current assistant endpoint is Patient-only. |
| 4 | Front Desk scope is confirmed in the designated Sheet; legacy `ADMIN`→Manager terminology needs an owner decision. |
| 5 | Parking is excluded by designated US22/US24; legacy parking code remains maintenance residue. |
| 6 | Numeric privacy, integrity, accessibility and audit-retention targets require owner confirmation. |
| 7 | 300-versus-3 hosted doctor count: prior report claimed 300 API-eligible; later request returned 3; cause unestablished. |
| 8 | Hosted database contents, per-record eligibility, and deployed dataset inaccessible. |
| 9 | Live deployment state (commit, scheduler, provider) not verified. |
| 10 | Production external scheduler not demonstrated. |
| 11 | AI Assistant not tested against a live Groq provider; daily limit enforced before the missing-key check (`assistant.ts` L206). |
| 12 | Practice-address save was read back through doctor search in the disposable PostgreSQL suite; direct doctor-profile save-and-reload is not covered at current HEAD. |
| 13 | Acceptance evidence was based on `29dfc88`, not current HEAD. **Resolved:** the validated baseline in `testing/07-current-validation.md` covers HEAD `1027739` with 0 skips and all 25 migrations applied to a disposable local PostgreSQL 18.6 database. The disposable cluster used PostgreSQL 18.6, not the Docker Compose target version (16). |
| 14 | Frontend test count conflict (README: 108; completion report: 114; UI report: 143). **Resolved:** the validated baseline records 151 at HEAD `1027739`, superseding all prior counts. The README count (108) reflects an older baseline and should be updated. |
| 15 | Project owner confirms the completed Figma design is correct and includes the recreated interface/components; created after the working application. Human usability study not conducted. |
| 16 | Local Mermaid CLI 11.4.0 rendering is recorded in `architecture/rendered/validation.md`; GitHub's built-in Mermaid renderer was not tested. |
