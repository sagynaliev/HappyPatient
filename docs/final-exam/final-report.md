# HappyPatient Final Examination Report

**Course:** SOE 202 Introduction to Software Engineering and Process  
**Project:** Project 1 HappyPatient  
**Practice group:** 02-P  
**Documentation revision:** 8 December 2026 (Asia/Almaty)

HappyPatient connects patients with doctors and supports appointment booking, clinical records and clinic operations. This report presents the requirements, implemented features, architecture, data model, UI design, development, testing and maintenance plan.

| Team member | Contribution area |
|---|---|
| Alikhan Sagyn | Frontend workflows and interface development |
| Damir Abilkasimov | Frontend screens and staff workflows |
| Zhanasyl Bekmurat | Backend implementation and verification |
| Nurzhan Mazhenov | Backend functionality and data handling |

**Project presentation video:** [Watch the HappyPatient project presentation](https://youtu.be/XwNhVQFMreU)  
**Usability test recording:** [Watch the moderated P1 usability session](https://youtu.be/oUaJFfbs3Ao)  
**Working application:** [Open HappyPatient](https://happypatient-f.onrender.com)  
**Repository:** [HappyPatient on GitHub](https://github.com/sagynaliev/HappyPatient)  
**Design:** [Happy Patient D in Figma](https://www.figma.com/design/gz2dT0Qs0gS15JEM2NnuA5/Happy-Patient-D?node-id=6-18)  
**User stories:** [Canonical backlog and QA sheets](https://docs.google.com/spreadsheets/d/1T4sKiobygMw9dQnKSm25fZMHiWmfR87ZMZ3aGHAnljA/edit?gid=1960400302)

The source baseline is commit `1027739` (7 December 2026). Later documented changes include twelve-digit IIN validation (`d086815`) and restored Manager time controls (`ef77c13`, 8 December). The fully database-backed test results remain attributed to their original baseline; later runs and ongoing fixes are identified separately in section 7.

## 1. Requirements Specification

### 1.1 Purpose and actors

HappyPatient is a doctor-patient platform for finding doctors, booking visits, managing clinical records, and supporting clinic operations. The README identifies Patient, Doctor, Manager, and Front Desk as operational roles. Manager accounts can also access Front Desk operations in the current route configuration.

**Requirements source.** The complete requirements source is the Google Sheet [main tab](https://docs.google.com/spreadsheets/d/1T4sKiobygMw9dQnKSm25fZMHiWmfR87ZMZ3aGHAnljA/edit?gid=1960400302#gid=1960400302), inspected 2026-12-07. The Sheet contains US01–US30 across Sprints 1–6, plus EX01 Extra. Sprint and feature grouping were forward-filled from merged cells.

“Pass” below is the Sheet's recorded status. It is not a claim that this task reran acceptance tests. The designated 30-ID backlog is authoritative for this report; the old 34-ID TSV/XLSX is retained as historical material and does not redefine the final scope.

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

### 1.5 Release scope

The designated Sheet defines the final US01–US30 scope. Parking is excluded and the old 34-ID backlog is historical. Manager keeps the established MANAGER-to-ADMIN storage mapping. Optional EX01 is Patient-only in current code; measurable future NFR targets and any expansion of that extra feature remain maintenance decisions.

## 2. Main Features

The annotated task list below states the task, problem solved and concise implemented behavior for all 30 core stories. Source references describe implementation; they do not imply a new acceptance run.

| ID | Actor | Task | Problem solved | Concise implemented behavior | Source |
|---|---|---|---|---|---|
| US01 | Patient | Register an account | Create an identifiable Patient account and confirmation. | Registration UI/API validate fields and create one account. | [`AuthPages.tsx`](../../frontend/src/pages/AuthPages.tsx); [`routes.ts`](../../backend/src/routes.ts#L39-L48) |
| US02 | Registered user; all roles | Sign in, sign out, recover password | Protect role workspaces and recover access. | Session login/logout/reset and frontend/backend role guards. | [`AuthPages.tsx`](../../frontend/src/pages/AuthPages.tsx); [`middleware.ts`](../../backend/src/middleware.ts#L13-L24); [`routes.ts`](../../backend/src/routes.ts#L50-L124) |
| US03 | Registered user | View/update own profile | Keep permitted details correct. | Authenticated profile view/update with supported fields only. | [`ProfilePage.tsx`](../../frontend/src/pages/ProfilePage.tsx); [`routes.ts`](../../backend/src/routes.ts#L125-L149) |
| US04 | Doctor | Submit qualification/corrections | Gate Doctor participation on review. | Qualification upload creates Pending application and limits document access. | [`DoctorRegistrationPage.tsx`](../../frontend/src/pages/DoctorRegistrationPage.tsx); [`doctorApplications.ts`](../../backend/src/doctorApplications.ts#L12-L76) |
| US05 | Manager | Approve/reject applications | Allow only verified doctors to publish availability. | Versioned review actions, required rejection reason and decision notification. | [`AdminDoctorsPage.tsx`](../../frontend/src/pages/AdminDoctorsPage.tsx); [`doctorApplications.ts`](../../backend/src/doctorApplications.ts#L78-L94) |
| US06 | Patient or Front Desk staff | Search doctors | Find suitable providers. | Specialty/name/location filters and approved/active eligibility checks. | [`Search.tsx`](../../frontend/src/pages/Search.tsx); [`routes.ts`](../../backend/src/routes.ts#L215-L358) |
| US07 | Doctor | Select/change practice address | Connect the doctor to a patient-facing location. | Directory/custom-address editor and saved-address view; booking-place snapshots preserve history. | [`DoctorPracticePage.tsx`](../../frontend/src/pages/DoctorPracticePage.tsx); [`routes.ts`](../../backend/src/routes.ts#L361-L395) |
| US08 | Approved Doctor | Create/update working times | Produce valid bookable 30-minute capacity. | Slot creation and guarded free-future deletion. | [`DoctorSchedulePage.tsx`](../../frontend/src/pages/DoctorSchedulePage.tsx); [`routes.ts`](../../backend/src/routes.ts#L455-L479) |
| US09 | Patient or clinic staff | View role-appropriate schedule | Coordinate visits without inappropriate disclosure. | Role-specific free/booked/occupied views and permitted visit details. | [`DoctorDashboard.tsx`](../../frontend/src/pages/DoctorDashboard.tsx); [`FrontDeskPage.tsx`](../../frontend/src/pages/FrontDeskPage.tsx); [`routes.ts`](../../backend/src/routes.ts#L480-L529) |
| US10 | Patient | Book an appointment | Reserve one future slot and confirm arrangements. | Atomic free-slot claim with saved price/place and once-only notifications. | [`Schedule.tsx`](../../frontend/src/pages/Schedule.tsx); [`routes.ts`](../../backend/src/routes.ts#L530-L564) |
| US11 | Patient or Doctor | Cancel/reschedule | Change permitted future bookings safely. | Transactional change with cancellation actor/reason and affected-party notices. | [`PatientAppointments.tsx`](../../frontend/src/pages/PatientAppointments.tsx); [`routes.ts`](../../backend/src/routes.ts#L566-L618) |
| US12 | Patient or Front Desk | Check in | Start an eligible visit and notify the doctor. | Ownership/role/time checks change Booked to Occupied and create/reuse receipt. | [`FrontDeskPage.tsx`](../../frontend/src/pages/FrontDeskPage.tsx); [`routes.ts`](../../backend/src/routes.ts#L620-L692) |
| US13 | Front Desk | Register a walk-in | Handle an unplanned patient at an eligible slot. | IIN lookup/new registration and running/near-term slot assignment rules. | [`FrontDeskPage.tsx`](../../frontend/src/pages/FrontDeskPage.tsx); [`routes.ts`](../../backend/src/routes.ts#L765-L795) |
| US14 | Patient / operational workflow | Release unattended bookings | Restore usable capacity after the waiting cutoff. | Worker releases unchecked Booked visits after 10 minutes and records missed history. | [`appointmentLifecycle.ts`](../../backend/src/appointmentLifecycle.ts#L10-L45); [`routes.ts`](../../backend/src/routes.ts#L772-L795) |
| US15 | Patient or Front Desk | Obtain a receipt | Preserve visit proof and enable PDF/email recovery. | One receipt view/PDF and recovery endpoint; no repeated check-in. | [`ReceiptView.tsx`](../../frontend/src/components/ReceiptView.tsx); [`receiptDelivery.ts`](../../backend/src/receiptDelivery.ts) |
| US16 | Doctor | Write/correct visit notes | Document a checked-in visit accurately. | Treating-doctor edits until 24 hours after visit end; Edited indicator; no deletion/backdating. | [`DoctorVisitPage.tsx`](../../frontend/src/pages/DoctorVisitPage.tsx); [`medicalHistory.ts`](../../backend/src/medicalHistory.ts#L118-L155) |
| US17 | Doctor or Patient | Categorize/filter records | Find permitted clinical information. | Exactly one supported category and permitted category/count/filter views. | [`MedicalHistory.tsx`](../../frontend/src/components/MedicalHistory.tsx); [`medicalHistory.ts`](../../backend/src/medicalHistory.ts#L65-L110) |
| US18 | Patient | View own history | Follow treatment while preventing unauthorized disclosure. | Own history list/detail/export and denied-access handling. | [`MedicalHistory.tsx`](../../frontend/src/components/MedicalHistory.tsx); [`medicalHistory.ts`](../../backend/src/medicalHistory.ts#L65-L116) |
| US19 | Doctor | Review this and earlier visits | Understand treatment progression without mixing records. | Separate This visit and Earlier visits under treating-doctor authorization. | [`DoctorVisitPage.tsx`](../../frontend/src/pages/DoctorVisitPage.tsx); [`DoctorVisitsPage.tsx`](../../frontend/src/pages/DoctorVisitsPage.tsx) |
| US20 | Patient or Doctor | View chronological history | Follow care sequence and preserve integrity. | Visit chronology and stable note tie-break; database guards protect timestamps/sequence/deletion. | [`MedicalHistory.tsx`](../../frontend/src/components/MedicalHistory.tsx); [chronology guard migration](../../backend/prisma/migrations/20261106120000_sprint56_database_guards/migration.sql) |
| US21 | Manager | Configure consultation prices | Apply an effective-dated fee. | Doctor/specialty/type scopes and non-negative effective-dated KZT rules. | [`ManagerPricingPage.tsx`](../../frontend/src/pages/ManagerPricingPage.tsx); [`routes.ts`](../../backend/src/routes.ts#L958-L1025) |
| US22 | Manager | Manage treatment catalog/prices | Offer scoped clinic services with controlled versions. | Versioned treatment rules and active/inactive availability; no Parking service/rate. | [`ManagerPricingPage.tsx`](../../frontend/src/pages/ManagerPricingPage.tsx); [`routes.ts`](../../backend/src/routes.ts#L971-L1010) |
| US23 | Doctor | Record visit treatments | Document services and fixed charges. | Eligible treatment/positive quantity validation and fixed unit/line totals. | [`VisitTreatments.tsx`](../../frontend/src/components/VisitTreatments.tsx); [`routes.ts`](../../backend/src/routes.ts#L1104-L1129) |
| US24 | Patient | Review itemized visit cost | Understand consultation/treatment totals. | Booking-time consultation plus treatment quantity × fixed unit price; no guessed total/Parking. | [`PatientAppointments.tsx`](../../frontend/src/pages/PatientAppointments.tsx); [`routes.ts`](../../backend/src/routes.ts#L1062-L1076) |
| US25 | Patient | Receive visit reminders | Remember appointments without duplicates. | 24-hour, 2-hour and short-notice scheduling with deduplication/retry/cancellation. | [`appointmentLifecycle.ts`](../../backend/src/appointmentLifecycle.ts#L61-L85); [`NotificationBell.tsx`](../../frontend/src/components/NotificationBell.tsx) |
| US26 | Manager | View clinic activity overview | Monitor operations without clinical content. | Business totals and today's/upcoming appointments with links to operational lists. | [`AdminDashboard.tsx`](../../frontend/src/pages/AdminDashboard.tsx); [`routes.ts`](../../backend/src/routes.ts#L870-L900) |
| US27 | Manager | Find/filter appointments | Locate operational visits quickly. | Date/doctor/status filters and operational appointment details. | [`AdminAppointmentsPage.tsx`](../../frontend/src/pages/AdminAppointmentsPage.tsx); [`routes.ts`](../../backend/src/routes.ts#L940-L958) |
| US28 | Manager | Search Patient/Doctor directory | Support operations with permitted directory data. | Patient/doctor search and actual doctor verification state. | [`AdminUsersPage.tsx`](../../frontend/src/pages/AdminUsersPage.tsx); [`AdminDoctorsPage.tsx`](../../frontend/src/pages/AdminDoctorsPage.tsx); [`routes.ts`](../../backend/src/routes.ts#L870-L930) |
| US29 | Manager | Manage specialties/reference locations | Keep service/location assignments accurate. | Specialty/city/location hierarchy, active choices and audit history. | [`ReferenceLocations.tsx`](../../frontend/src/components/ReferenceLocations.tsx); [`routes.ts`](../../backend/src/routes.ts#L1146-L1224) |
| US30 | Manager | View visits/workload statistics | Plan resources using defined operational measures. | Period/grouping, Asia/Almaty boundaries and visit/no-show/workload aggregates. | [`AdminOperationsPage.tsx`](../../frontend/src/pages/AdminOperationsPage.tsx); [`adminOperations.ts`](../../backend/src/adminOperations.ts) |


### Optional extra AI Assistant

EX01 is outside the 30 core stories. The designated Sheet describes Registered-user guidance; the current implementation is Patient-only and requires configured Groq access. A booking proposal still requires the patient's confirmation. This scope difference remains explicit.

### Scope

US22 and US24 exclude Parking. Legacy parking schema/calculator code is retained only as maintenance residue and is not part of the demonstrated patient cost or Manager pricing workflow.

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

`POST /api/internal/jobs` checks a bearer `JOBS_SECRET` and invokes those three jobs only. `runAndStoreIntegrity` and `runDailyIntegrityIfDue` exist in `adminOperations.ts` but no runtime caller was found in the inspected source; integrity checking is not an active scheduled worker.

Manager platform-time controls were restored in commit `ef77c13bf1f723a42e4a9faf29fe408dd32e2258` (2026-12-08). `backend/src/server.ts` calls `installAppClock()` at startup, so business rules use process-local shifted time by default unless `TIME_CONTROL=off`. The Manager route `/api/manager/time` changes the offset or exact time, immediately runs missed-visit/reminder/email work, and returns uncached clock state. `GET /api/time` now reports `now`, `realNow`, `offsetMs`, `offsetMinutes`, and `enabled`.

The offset is process-local and resets on restart/redeploy; independent API instances do not share it. Authentication, password-reset validity/cooldowns and request limits continue to use real time. Resetting time does not undo already recorded bookings, reminders, deliveries or medical records. The current controls and limitations are documented in `docs/manager-time-control.md`.

### 3.6 Deployment configuration (source-verified, not production-verified)

The Docker Compose stack (`docker-compose.yml`) defines separate `postgres` (PostgreSQL 16-alpine), `backend`, and `frontend` services. Both application Dockerfiles use `node:22-alpine`. The backend `start` script runs `prisma migrate deploy` before `dist/server.js`. The frontend Docker image serves Vite-compiled assets with `nginx:1.27-alpine`; whether Nginx is used in the hosted Render deployment was not independently verified.

The Vite development server proxies `/api` to `localhost:4000`. The build also copies `index.html` to `404.html` as a static-host deep-link fallback. The frontend Nginx configuration (Docker only) proxies `/api/` to `http://backend:4000/api/`.

**Application endpoints:**
- Frontend: [HappyPatient](https://happypatient-f.onrender.com)
- API: [HappyPatient API](https://happypatient.onrender.com/api)

The local source/test evidence does not certify the deployed build, scheduler or external inbox delivery.

Sleeping Render instances pause process timers; an external scheduler calling `POST /api/internal/jobs` is a supported but unverified operational integration.

---

## 4. Data Modeling

### 4.1 Schema baseline

The schema is at `backend/prisma/schema.prisma` (commit `1027739`). The source contains **19 Prisma models, 7 enums, and 25 migration.sql files**. Whether all 25 migrations have been applied to any particular database was not verified during this inspection.

### 4.2 Entity-relationship diagram

The publication view starts with eight core models and selected declared relationships at a readable scale. Five domain panels then show the detailed model structure. The full 19-model, 31-relation ER source remains in [the complete data model](architecture/04-data-model.mmd); scalar snapshot identifiers do not become invented foreign keys. The core view is generated by the retained diagram builder in export/generate-core-er.py.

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

**Database chronology guard.** The chronology function is revised by migration `20261106120000_sprint56_database_guards`; sequence allocation and the enhanced guard are implemented by `20261107120000_sprint56_integrity_sequence`. The latter assigns `patientSequence` using a per-patient advisory lock, sets `createdAt` from an application clock or UTC, rejects DELETE, and prevents updates to `patientId`, `patientSequence` or `createdAt`. When a visit is linked, patient/doctor ownership must agree and creation time cannot precede the visit.

---

### 4.5 Database checks and migration safeguards

| Guard | Recorded database rule |
|---|---|
| VisitTreatment amount | amountKzt is non-negative; added by migration 20261114130000_visit_treatments |
| VisitTreatment quantity | quantity is between 1 and 30; migration 20261205090000_manager_onboarding |
| Qualification size | DoctorApplication.documentSize is between 1 and 5,242,880 bytes; migration 20261205090000_manager_onboarding |

These database guards complement API validation. The 25-migration acceptance baseline used a disposable PostgreSQL 18.6 cluster, not a claim about every hosted database.

## 5. UI Design

### 5.1 Design approach

The implemented interface is English-only and uses CSS design tokens for colour, spacing and typography in `frontend/src/styles/global.css` and `frontend/src/styles/redesign.css`, with scoped feature styles and shared React components rather than an external component library. Layouts use CSS Grid/Flexbox and responsive breakpoints; current browser evidence covers mobile (390 px) and desktop (1366 px) states.

The project owner has reviewed the [Happy Patient D Figma design](https://www.figma.com/design/gz2dT0Qs0gS15JEM2NnuA5/Happy-Patient-D?node-id=6-18) and confirms that it is complete and correct, including the recreated interface and components. The project team confirms that the design was created after the working application. The design is therefore a completed post-implementation artifact. The canonical screen/task map links US01–US30 and EX01 to user roles, tasks, implementation routes/components and available browser evidence; it uses screen and shared-flow groupings without inventing frame names, counts or prototype interactions.

The codebase's shared components and page-level layouts complement the design. Browser records show examples of reusable responsive patterns: Patient search filters/results, a shared booking flow/confirmation, Doctor Profile tabs/address editor, Manager appointment filters/table, and Front Desk specialty search. The sticky `.hp-topbar` is 74 px in the inspected build; the booking confirmation makes the assistant static to avoid covering confirmation actions. See the [Figma design note](ui-evidence/05-figma-design.md) and [canonical screen/task map](ui-evidence/05-figma-task-map.csv).

Figma appearance, implemented UI, automated browser behavior and human usability evidence are distinct evidence classes. Browser captures below came from a local Vite application with intercepted synthetic API responses. They are evidence of the rendered implementation in those test states, not proof of Figma contents or backend persistence. The separately conducted human usability sessions are summarized in §5.4.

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

### 5.4 Human usability study

**Session recording:** [P1 usability test video](https://youtu.be/oUaJFfbs3Ao).

One participant, **P1**, performed tasks in the Patient, Doctor, Manager and Front Desk roles during a moderated, video-recorded usability session. The project owner confirmed that the three tasks below needed assistance and the remaining performed tasks were completed independently. The team reported task-completion times ranging approximately from 5 to 20 seconds. This is a reported range, not an average or measured time for every task.

| Finding | Recorded outcome | Impact | Proposed improvement |
|---|---|---|---|
| Manager changes a doctor's practice location | **Assisted completion**; the moderator provided assistance | Manager location-discovery or action selection was not independent | Make the assignment entry point more visible; use consistent location/action labels; provide city → clinic → floor → office guidance |
| Finding/viewing the visit price | **Assisted completion**; participant was initially confused and received assistance; role not specified | Price discovery/comprehension was unclear; exact consultation, receipt or itemized-cost context is unknown | Use explicit “Visit price” or “Itemized visit cost” labels, contextual explanations and a nearby return/action path; proposals require implementation and retesting |
| Finding the Manager pricing section | **Assisted completion**; the moderator provided assistance | The Manager pricing entry point was difficult to discover | Strengthen sidebar/context labels and add a direct, consistently named navigation/action path |

The Manager doctor-location task is distinct from **US07**, which concerns the Doctor changing the Doctor's own practice address. No conclusion is drawn that the Doctor address editor was independently tested or that it is resolved. The visit-price participant's role was not specified, so the finding is not assigned as confirmed coverage of US21, US23 or US24. The Manager pricing-section finding supports only navigation/discovery relevance to US21–US22, not independent completion of those stories.

P1 represents one participant using four roles, not four independent user samples. Prior experience and demographic profile, individual task times, exact assistance wording and quotations were not logged. The team reported independent completion of the remaining performed tasks; no failure was reported. No percentage or mean is calculated because a task-by-task denominator was not supplied. The role workflows were exercised, but an exact completed US01–US30 task log is not available. It is not documented as a rerun of the historical BA-05 or BA-08 browser scenarios, and the proposed improvements have not been implemented or retested by the study.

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
- **Project presentation:** [Watch the system demonstration and project presentation](https://youtu.be/XwNhVQFMreU).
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

## 7. Testing

### 7.1 Test inventory

| Suite | Files | Runner | Notes |
|---|---|---|---|
| Frontend component/page tests | 33 test files | Vitest + jsdom | Mostly mock-based; Testing Library renders |
| Backend unit/API tests | 18 test files | Vitest + Supertest | Includes mocked email/AI |
| PostgreSQL acceptance tests | `completion.integration.test.ts`, `sprint4.integration.test.ts` | Vitest | Opt-in via `SPRINT4_DATABASE_URL`; skip automatically without it |

### 7.2 Dated validation baseline

The following results were recorded on 7 December 2026 at commit `1027739`. They are not a rerun of the later IIN, Manager clock or six-fix revisions. Full evidence is in [`testing/07-current-validation.md`](testing/07-current-validation.md) and its logs.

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

**Later working-tree report.** The project owner reported a later local run of **162 frontend tests passed** and **259 backend tests passed**, with **20 database-dependent tests skipped**; both typechecks and both production builds passed. This report states that the run included a pre-existing uncommitted doctor-directory test. It is not attributed to a clean commit and no database-backed rerun or live database access was performed for this documentation update.

**IIN implementation (commit `d08681525919c1a3aaa336db2e3d3beaee5b1e03`).** IIN validation now accepts exactly 12 ASCII digits. Checksum and date-based validity rules were removed; database uniqueness remains enforced. This implementation change differs from any older checksum-based description in historical records.

**Database environment.** Docker was unavailable. A temporary PostgreSQL 18.6 cluster was initialized at `/tmp/happypatient-pg-20261207-1735`, listening only on `127.0.0.1:55439`. Both `DATABASE_URL` and `SPRINT4_DATABASE_URL` were set to this cluster; prior database URL values were unset. All 25 migrations were applied; `prisma migrate status` reported schema up to date. The cluster was stopped and its directory removed after the run. No seed was run; no application, hosted, or production database was used. See [`testing/logs/01-database.log`](testing/logs/01-database.log) and [`testing/logs/02-test-results.log`](testing/logs/02-test-results.log).

**Limitations of this baseline.** This run does not verify:
- PostgreSQL 16 (the Docker Compose target); the disposable cluster used PostgreSQL 18.6.
- Hosted or production deployment, scheduler configuration, or provider delivery.
- Independent per-story acceptance coverage for all 30 stories. The suite title "30-story acceptance" is not proof that every US01–US30 story has its own independent acceptance test.
- Human usability sessions were conducted and are summarized in §5.4. The available report establishes three assisted completions and a 5–20-second task-time range, with independent completion of the other performed tasks reported by the team. It does not establish a complete per-story execution log.
- A fresh doctor-profile read after save (see §7.5).

### 7.3 Historical test counts

The following counts are from prior project documents at different commits. They are retained as context but are superseded by the validated baseline above.

| Source | Commit | Backend | Frontend | Notes |
|---|---|---|---|---|
| `docs/sprint4.md` | Earlier | 137 | 68 | Earlier baseline |
| `docs/sprint56-status.md` | Earlier | 167 | 68 | Earlier baseline |
| Historical README snapshot | — | 268 | 108 | Conflicts with later reports |
| 2026-12-05 completion report | `29dfc88` | 268 | 114 | Included 20 PostgreSQL acceptance tests; email mocked |
| 2026-12-07 UI report | `1027739` | — | 143 | Frontend only; no backend rerun recorded |

The historical README count (108) conflicted with the completion report (114) and the UI report (143). The current README already states 151 frontend tests. The validated baseline (151 frontend) supersedes those earlier counts for the `1027739` baseline.

### 7.4 Acceptance testing approach

The PostgreSQL acceptance suite (`completion.integration.test.ts`) skips automatically unless `SPRINT4_DATABASE_URL` is set. It creates synthetic users and doctors, then exercises booking, medical history, check-in, pricing, and other workflows against a real migrated database.

Component and API unit tests mock external providers (email, AI). Mocked test existence does not constitute evidence of persistence behavior.

### 7.5 Practice-address persistence coverage

The validated run confirmed two relevant cases:

- `completion.integration.test.ts` saves a custom practice address and reads it back through the public doctor-search endpoint, verifying the street address in the search result. *(Validated: search readback passed.)*
- `completion.integration.test.ts` changes the doctor's practice after booking and asserts that the booked appointment retains its recorded office and charge. *(Validated: historical snapshot passed.)*

The integration suite does **not** reload the doctor's profile through the profile endpoint after saving a practice address and assert that the returned data matches. Frontend tests in `DoctorPracticePage.test.tsx` mock both the fetch and the `updateLocation` call; they verify UI behavior, not database persistence. **A direct profile save-and-reload workflow against a real database is not established by this run.** This narrow gap is retained in submission readiness and Maintenance Activity M3.

### 7.6 Browser acceptance (synthetic)

9 scenarios, 15 result rows assessed. 13 passed; 2 failed (BA-05, BA-08). Full results are in §5.5 and [`ui-evidence/07-browser-acceptance.md`](ui-evidence/07-browser-acceptance.md). These are frontend rendering checks only and do not constitute backend acceptance testing.

### 7.7 Remaining evidence gaps

- Hosted/production persistence and deployment configuration are unverified.
- Live email delivery was not tested against a real recipient; provider mocks were used throughout.
- Human usability sessions were conducted, but P1's prior-experience profile, individual task records, exact assistance and a completed US01–US30 log are not available. The three confirmed findings and limitations are recorded in §5.4 and `testing/08-usability-study.md`.
- PostgreSQL 16 (the Docker Compose target version) was not used; the disposable cluster ran PostgreSQL 18.6.

---

### 7.8 Story testing and QA scenarios

**Evidence baseline:** commit `1027739`, 7 December 2026. The recorded full run passed 151 frontend and 268 backend tests, including 20 real PostgreSQL cases. This matrix extracts actual test case names from that commit. It does not rerun tests or label every acceptance condition independently covered.

**Reading the results:** each named case below belongs to a file that passed in the baseline run. QA Given/When/Then descriptions state the intended story scenario; the recorded result refers only to the listed automated assertions. End-to-end/manual replay of every complete scenario is not claimed. The P1 usability study is separate: all four role workflows were performed, three situations were assisted and the other performed tasks were independent; no per-story task log was supplied.

#### US01

**Given:** An unregistered patient with unique identifiers and valid account details.
**When:** submit registration with consent.
**Then:** one account is created; invalid or duplicate details produce a clear rejection.

**Named test cases and purpose:**
- **component:** [AuthPages.test.tsx: requires explicit consent before registering](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AuthPages.test.tsx#L20).
- **unit/API:** [routes.test.ts: returns a confirmation notification after patient registration](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L488).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun. IIN rules changed in d086815; checksum-era expectations are historical.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US02

**Given:** An existing account and a correct or incorrect password.
**When:** sign in, then exercise recovery and sign-out.
**Then:** valid credentials grant only the account role; repeated incorrect attempts are limited; reset tokens are one-use.

**Named test cases and purpose:**
- **unit/API:** [auth.test.ts: hashes with scrypt, salts every hash and verifies only the right password](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/auth.test.ts#L16).
- **unit/API:** [routes.test.ts: locks sign-in for an account after ten wrong passwords from one address](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1047).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US03

**Given:** A signed-in user viewing their own profile.
**When:** save a supported contact-detail change.
**Then:** only permitted own-profile fields change and invalid/duplicate values are rejected.

**Named test cases and purpose:**
- **component:** [ProfilePage.test.tsx: saves editable contact details through the authenticated profile action](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/ProfilePage.test.tsx#L56).
- **unit/API:** [routes.test.ts: updates only the signed-in user name and phone fields](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L270).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US04

**Given:** A new doctor with a supported qualification file.
**When:** submit the account and document.
**Then:** the application is Pending, privately retrievable by authorized roles and not bookable.

**Named test cases and purpose:**
- **component:** [DoctorRegistrationPage.test.tsx: keeps password constraints when the password is visible](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorRegistrationPage.test.tsx#L36).
- **PostgreSQL integration:** [completion.integration.test.ts: registers one Pending doctor with a private qualification and authenticates it](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L24).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun. IIN rules changed in d086815; checksum-era expectations are historical.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US05

**Given:** A Manager reviewing the current Pending application version.
**When:** reject with a reason, then review a corrected resubmission.
**Then:** the decision and reason persist; repeated or stale decisions do not duplicate effects.

**Named test cases and purpose:**
- **PostgreSQL integration:** [completion.integration.test.ts: persists required rejection feedback and prevents repeated decisions](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L43).
- **PostgreSQL integration:** [completion.integration.test.ts: resubmits the corrected qualification and approves its current version once](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L50).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** The selected evidence is database integration, not a dedicated isolated Manager-review unit test.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US06

**Given:** A directory with approved providers and active practices.
**When:** combine specialty, partial-name and city filters.
**Then:** only matching eligible doctors appear and an empty result is explained.

**Named test cases and purpose:**
- **component:** [DoctorSearch.test.tsx: applies supported drawer filters and removes them as chips](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/DoctorSearch.test.tsx#L228).
- **unit/API:** [routes.test.ts: matches full doctor names, including the displayed doctor title](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L432).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US07

**Given:** A doctor with a saved practice address.
**When:** open the editor, change a room or cancel, then save a supported custom address.
**Then:** saved values prefill; cancel preserves them; a valid saved address is returned to patients.

**Named test cases and purpose:**
- **component:** [DoctorPracticePage.test.tsx: shows a saved hierarchical address before editing and Cancel restores it without saving](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorPracticePage.test.tsx#L104).
- **PostgreSQL integration:** [completion.integration.test.ts: saves a private practice only inside a supported city and shows it to patients](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L57).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US08

**Given:** An approved doctor and future working hours.
**When:** publish or remove eligible free availability.
**Then:** contiguous 30-minute slots are produced without duplicate/started conflicts; booked times are preserved.

**Named test cases and purpose:**
- **unit/API:** [schedule.test.ts: treats entered times as clinic-local (Asia/Almaty, UTC+5) and creates contiguous 30-minute slots](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/schedule.test.ts#L5).
- **PostgreSQL integration:** [completion.integration.test.ts: removes only unused free future availability and preserves booked times](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L62).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US09

**Given:** A patient and the owning doctor viewing the same schedule.
**When:** load role-specific slot details.
**Then:** patients do not receive another patient's identity/reason; authorized staff receive relevant status details.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: allows patients to view statuses without patient details](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L558).
- **component:** [DoctorSchedulePage.test.tsx: shows booked and free slots in one calendar and today's patient list](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorSchedulePage.test.tsx#L24).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US10

**Given:** A priced, free future slot and signed-in patient.
**When:** submit competing booking requests.
**Then:** only one request reserves the slot and its price/place; a competing request receives a conflict.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: lets a patient book a free slot using their authenticated identity](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L592).
- **PostgreSQL integration:** [completion.integration.test.ts: rejects missing prices, then books a priced slot once under simultaneous requests](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L66).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US11

**Given:** An eligible own future booking.
**When:** cancel with a reason or reschedule to a free time of the same doctor.
**Then:** history and notifications are retained; failed rescheduling preserves the original booking.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: cancels a future booked appointment, frees the slot and records a notification](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L140).
- **PostgreSQL integration:** [completion.integration.test.ts: rolls back an unavailable reschedule and moves a valid booking without losing its original charge](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L82).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US12

**Given:** An eligible Booked appointment within its arrival window.
**When:** confirm arrival as the patient or Front Desk.
**Then:** the appointment becomes Occupied; ownership and cutoff restrictions still apply.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: lets a patient confirm their own arrival and blocks other patients](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L117).
- **PostgreSQL integration:** [completion.integration.test.ts: enforces the same 10-minute check-in and release cutoff and reuses a released running slot cleanly](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L88).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US13

**Given:** Front Desk, a new or existing patient and an eligible free time.
**When:** look up by IIN and register/book the selected time.
**Then:** patient duplication is prevented; the appropriate Booked/Occupied state and reference are returned.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: registers a new walk-in patient by IIN and names the doctor in the notification](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L166).
- **component:** [WalkInSlotPicker.test.tsx: lists doctors with free times and selects a doctor and time in one tap](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/WalkInSlotPicker.test.tsx#L27).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US14

**Given:** An unchecked booking exactly at the ten-minute cutoff.
**When:** run competing no-show release workers.
**Then:** the booking is released once with missed history; occupied or already checked-in visits are preserved.

**Named test cases and purpose:**
- **unit/API:** [appointmentLifecycle.test.ts: releases at exactly 10:00 and audits the expired visit](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/appointmentLifecycle.test.ts#L24).
- **PostgreSQL integration:** [sprint4.integration.test.ts: two real transactions expire the same booking only once, preserving occupied and checked-in slots](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L27).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US15

**Given:** An authorized user and a checked-in visit.
**When:** view, generate or retry receipt delivery.
**Then:** one valid receipt/PDF uses persisted visit data; email failure does not undo check-in.

**Named test cases and purpose:**
- **unit/API:** [registrationReceipt.test.ts: is a valid PDF with actual data, Cyrillic names and Almaty check-in time](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/registrationReceipt.test.ts#L17).
- **PostgreSQL integration:** [completion.integration.test.ts: creates one receipt for arrival and shows recoverable email state without undoing check-in](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L96).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US16

**Given:** The treating doctor and an Occupied visit within the correction window.
**When:** create or edit a clinical note.
**Then:** the correct patient/visit is used; outside-window or unauthorized writes are refused.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: only accepts notes until 24 hours after the visit ends](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L24).
- **unit/API:** [medicalHistory.test.ts: lets the author change category, title and text within the note window](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L81).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US17

**Given:** Permitted medical records in several categories.
**When:** apply a category filter and retrieve categorized notes.
**Then:** counts and records respect the patient/visit scope and supported category.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: paginates, counts categories and lists specialties](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L37).
- **PostgreSQL integration:** [sprint4.integration.test.ts: creates and reads a real categorized note and keeps other patients out](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L83).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US18

**Given:** Two patients and a treating doctor with records.
**When:** request list, detail or export as each role.
**Then:** only permitted records are returned and unauthorized individual access is denied.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: policy-checks export and derives the patient from the authenticated session](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L71).
- **PostgreSQL integration:** [completion.integration.test.ts: protects individual clinical records across list/detail/export and preserves edited chronology](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L111).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US19

**Given:** A treating doctor and current plus earlier visit records.
**When:** switch between This visit and Earlier visits.
**Then:** the scopes remain separate and switching does not move or create notes.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: scopes the list and counts to one visit or to everything except it](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L55).
- **component:** [DoctorVisitPage.test.tsx: shows only this visit's notes and switches to earlier visits](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorVisitPage.test.tsx#L44).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US20

**Given:** Visit-linked notes with recorded dates and sequence.
**When:** change sort order and attempt a chronology edit/delete.
**Then:** display order follows clinical dates; database chronology guards reject prohibited changes.

**Named test cases and purpose:**
- **component:** [MedicalHistory.test.tsx: switches sort order and expands long notes](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/MedicalHistory.test.tsx#L19).
- **PostgreSQL integration:** [sprint4.integration.test.ts: orders linked history by clinical visit time and the database rejects chronology edits/deletes](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L38).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US21

**Given:** A Manager and effective-dated consultation rules.
**When:** set a doctor/specialty/type fee and resolve competing rules.
**Then:** the most specific effective rule applies; saved booking charges remain unchanged.

**Named test cases and purpose:**
- **unit/API:** [pricing.test.ts: uses most specific rule then latest effective date](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/pricing.test.ts#L3).
- **component:** [AdminOperationsPage.test.tsx: saves a searched doctor and places the success message beside its price](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L18).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 needed assistance locating Manager Pricing; completion of every price-rule action is not separately logged.

#### US22

**Given:** A Manager and treatment catalog entry.
**When:** enter service code/name/specialty or deactivate a rule.
**Then:** the catalog preserves supported fields and versions; failed changes retain clear feedback.

**Named test cases and purpose:**
- **component:** [AdminOperationsPage.test.tsx: collects treatment name code and applicable specialty](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L12).
- **component:** [AdminOperationsPage.test.tsx: keeps a failed deactivation and its error inside the same dialog](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L44).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 needed assistance locating Manager Pricing; completion of every price-rule action is not separately logged.

#### US23

**Given:** A treating doctor, eligible visit and priced treatment.
**When:** add an allowed positive treatment quantity.
**Then:** quantity and fixed unit/line amounts persist; later deactivation does not rewrite the charge.

**Named test cases and purpose:**
- **component:** [VisitTreatments.test.tsx: adds treatments from a searchable list with quantities, groups the doctor's specialty first, and removes them](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/VisitTreatments.test.tsx#L25).
- **PostgreSQL integration:** [completion.integration.test.ts: records an exact positive treatment quantity and protects price totals after deactivation](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L104).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US24

**Given:** A patient visit with consultation and treatment lines.
**When:** open itemized visit costs.
**Then:** the total uses saved charges and quantity; valid zero differs from missing price and Parking is excluded.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: shows treatments as lines in the patient price breakdown and in the total](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1137).
- **unit/API:** [pricing.test.ts: preserves a valid zero price and uses a fallback only when no rule exists and reports rule ids](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/pricing.test.ts#L3).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US25

**Given:** An active future booking within a reminder window.
**When:** run repeated or concurrent reminder workers.
**Then:** the same booking/window is recorded once; obsolete or cancelled reminders are not delivered.

**Named test cases and purpose:**
- **unit/API:** [appointmentLifecycleReminder.test.ts: does not duplicate the same booking window on repeated job runs](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/appointmentLifecycleReminder.test.ts#L41).
- **PostgreSQL integration:** [sprint4.integration.test.ts: sends a booking-window reminder once under concurrent database workers](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L53).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US26

**Given:** A Manager opening operational clinic views.
**When:** load the dashboard and follow an appointment link.
**Then:** operational status data are shown without medical-note content; a dedicated dashboard scenario remains a coverage gap.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: uses the same Booked / Checked in wording as the doctor screens](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1024).
- **PostgreSQL integration:** [completion.integration.test.ts: keeps Manager views operational and supports combined doctor and date filters](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L120).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** No dedicated AdminDashboard component test exists in the baseline; related operational tests are partial evidence.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US27

**Given:** A Manager and appointments on different dates/doctors.
**When:** combine date and doctor filters.
**Then:** only matching operational appointments appear without clinical-note disclosure.

**Named test cases and purpose:**
- **component:** [AdminAppointmentsPage.test.tsx: shows aligned appointment filters and applies the searchable doctor filter](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminAppointmentsPage.test.tsx#L12).
- **PostgreSQL integration:** [completion.integration.test.ts: keeps Manager views operational and supports combined doctor and date filters](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L120).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US28

**Given:** A Manager browsing the patient/doctor directory.
**When:** search and inspect account and verification information.
**Then:** permitted directory details are clear and no technical role editor or clinical notes are exposed.

**Named test cases and purpose:**
- **component:** [AdminUsersPage.test.tsx: labels internal walk-in email placeholders and stacks doctor specialty with verification](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminUsersPage.test.tsx#L14).
- **unit/API:** [routes.test.ts: does not expose a technical role editor to Managers](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1055).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

#### US29

**Given:** A Manager and a city/clinic/floor/office hierarchy.
**When:** rename or deactivate a reference and assign a doctor location.
**Then:** valid changes are audited; inactive references disappear from choices while history is preserved.

**Named test cases and purpose:**
- **component:** [ReferenceLocations.test.tsx: confirms a location rename in its own hierarchy column](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/ReferenceLocations.test.tsx#L45).
- **PostgreSQL integration:** [sprint4.integration.test.ts: manages reference hierarchy, audits changes and removes inactive references from doctor search](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L61).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 needed assistance changing a doctor practice location as Manager.

#### US30

**Given:** A Manager and a defined Asia/Almaty reporting period.
**When:** request utilization/no-show/workload statistics.
**Then:** cancellations are excluded appropriately; a zero denominator is explained and totals contain no patient identifiers.

**Named test cases and purpose:**
- **component:** [AdminOperationsPage.test.tsx: shows an honest empty denominator and correct Almaty date boundaries](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L14).
- **unit/API:** [adminOperations.test.ts: calculates utilization, working-day average, first-time and returning patient totals without patient identifiers](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/adminOperations.test.ts#L29).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.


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

## Appendix A Evidence and remaining limitations

| Area | Recorded position |
|---|---|
| Canonical scope | US01–US30 from the designated Sheet; 34-ID legacy material is historical; EX01 is optional and Patient-only in current code. |
| Usability | P1 completed all four role workflows; three assisted findings, other performed tasks independently completed; reported times 5–20 seconds. A per-story log and participant-background profile were not recorded. |
| Database baseline | 268 backend and 151 frontend passes at `1027739`, including 20 real PostgreSQL cases; PostgreSQL 18.6, all 25 migrations, no seed. |
| Later working-tree run | 259 backend and 162 frontend passes; 20 database cases skipped; includes an uncommitted directory test. This is not a clean-commit release baseline. |
| Hosted doctors | Project owner confirmed that all 300 doctors now appear. The earlier three-doctor observation is historical. |
| Hosted services | Deployed commit, external scheduler execution and real inbox delivery are not established by the local test records. |
| Address persistence | Search readback and booking-place snapshots passed against PostgreSQL; direct profile read-after-save remains a narrow test gap. |
| Recent UI bug fixes | Verification is ongoing separately; do not label all six fixed solely from the aggregate test count. |
