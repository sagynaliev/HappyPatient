# HappyPatient — Defense Guide

**Branch:** `chore/final-exam-cleanup`  
**Baseline commit:** `5bcf8bd` (HEAD)  
**Date:** 2026-12-08 (Asia/Almaty)

---

## Find It Quickly

| Examiner asks… | Open this file / route | Key symbol / component | Demo / explain |
|---|---|---|---|
| **How does a user register?** | [`backend/src/routes.ts#L39-L48`](backend/src/routes.ts#L39-L48) | `POST /auth/register` | Shows validation, duplicate check, password hashing, JWT issuance, welcome notification |
| **How does sign-in work?** | [`backend/src/routes.ts#L50-L57`](backend/src/routes.ts#L50-L57) | `POST /auth/login` | Scrypt verification, legacy bcrypt upgrade, JWT with role |
| **How does password recovery work?** | [`backend/src/routes.ts#L59-L123`](backend/src/routes.ts#L59-L123) | `POST /auth/forgot-password` → `POST /auth/verify-reset-code` → `POST /auth/reset-password` | 10-min code, rate-limited, hashed tokens |
| **How are roles enforced?** | [`backend/src/middleware.ts`](backend/src/middleware.ts) | `requireAuth`, `requireRole`, `requireApprovedDoctor` | JWT verification, role normalization (`MANAGER` ↔ `ADMIN`), doctor approval gate |
| **How does a doctor apply?** | [`frontend/src/pages/DoctorRegistrationPage.tsx`](frontend/src/pages/DoctorRegistrationPage.tsx) + [`backend/src/doctorApplications.ts`](backend/src/doctorApplications.ts) | `POST /register/doctor`, `POST /doctors/me/application` | Multi-step form, document upload (≤5 MB), pending status |
| **How does Manager review applications?** | [`frontend/src/pages/AdminDoctorsPage.tsx`](frontend/src/pages/AdminDoctorsPage.tsx) + [`backend/src/routes.ts#L902-L930`](backend/src/routes.ts#L902-L930) | `GET /manager/doctors`, `PATCH /manager/doctors/:id/approve` | List with document preview, approve/reject with reason, notification |
| **How does doctor search work?** | [`frontend/src/pages/Search.tsx`](frontend/src/pages/Search.tsx) + [`backend/src/routes.ts#L219-L359`](backend/src/routes.ts#L219-L359) | `GET /api/doctors` | Filters: specialty, name, city, office, availability, time-of-day; returns next free slot + price |
| **How does practice address work?** | [`frontend/src/pages/DoctorPracticePage.tsx`](frontend/src/pages/DoctorPracticePage.tsx) + [`backend/src/routes.ts#L361-L397`](backend/src/routes.ts#L361-L397) | `PUT /doctors/me/location`, `GET /doctors/me/offices` | City/clinic/floor/office hierarchy; custom address within supported city; historical snapshots preserved |
| **How does availability work?** | [`frontend/src/pages/DoctorSchedulePage.tsx`](frontend/src/pages/DoctorSchedulePage.tsx) + [`backend/src/routes.ts#L432-L478`](backend/src/routes.ts#L432-L478) | `POST /doctors/me/schedule`, `POST /doctors/me/schedule/working-days` | 30-min slots, overlap/past skip, serializable transaction |
| **How does booking work?** | [`frontend/src/components/PatientBookingFlow.tsx`](frontend/src/components/PatientBookingFlow.tsx) + [`backend/src/routes.ts#L530-L564`](backend/src/routes.ts#L530-L564) | `POST /doctors/:doctorId/schedule/:slotId/book` | Conditional FREE→BOOKED update, price/place snapshot, async notification |
| **How does rescheduling work?** | [`backend/src/routes.ts#L588-L618`](backend/src/routes.ts#L588-L618) | `POST /appointments/:slotId/reschedule` | Atomic: claim new FREE slot + free old BOOKED slot + create CancelledAppointment |
| **How does cancellation work?** | [`backend/src/routes.ts#L566-L582`](backend/src/routes.ts#L566-L582) | `POST /appointments/:slotId/cancel` | Transaction: FREE slot + CancelledAppointment record |
| **How does check-in work?** | [`backend/src/routes.ts#L620-L642`](backend/src/routes.ts#L620-L642) | `POST /appointments/:slotId/check-in` | 30-min before / 10-min after window; transaction: OCCUPIED + Receipt upsert |
| **How does Front Desk walk-in work?** | [`backend/src/routes.ts#L772-L795`](backend/src/routes.ts#L772-L795) | `POST /front-desk/walk-ins` | IIN lookup/create, slot status (OCCUPIED if running/under 30 min), receipt if occupied |
| **How does no-show release work?** | [`backend/src/appointmentLifecycle.ts`](backend/src/appointmentLifecycle.ts) | `releaseUnattendedSlots()` | Called via `/api/internal/jobs`; 10-min grace; creates ExpiredAppointment |
| **How do reminders work?** | [`backend/src/appointmentLifecycle.ts`](backend/src/appointmentLifecycle.ts) | `sendUpcomingReminders()` | 24h / 2h windows; dedup by (appointmentId, bookingVersion, kind) |
| **How does medical history work?** | [`frontend/src/pages/MedicalHistoryPage.tsx`](frontend/src/pages/MedicalHistoryPage.tsx) + [`backend/src/medicalHistory.ts`](backend/src/medicalHistory.ts) | `GET /me/medical-history`, `POST /doctors/me/visits/:slotId/notes` | Patient: own records; Doctor: OCCUPIED/future BOOKED relationship; categories; chronology guards |
| **How does pricing work?** | [`backend/src/pricing.ts`](backend/src/pricing.ts) | `resolvePricingRule()`, `calculateVisitCost()` | Specificity: `(type?100:0) + (doctor:30, category:20, office:10, global:0) + typePartCount`; latest effectiveFrom wins |
| **How do visit treatments work?** | [`frontend/src/components/VisitTreatments.tsx`](frontend/src/components/VisitTreatments.tsx) + [`backend/src/routes.ts#L1104-L1132`](backend/src/routes.ts#L1104-L1132) | `GET/POST/DELETE /doctors/me/visits/:slotId/treatments` | Quantity 1–30, fixed unit price from rule at booking time, editable until 24h after visit |
| **How does Manager dashboard work?** | [`frontend/src/pages/AdminDashboard.tsx`](frontend/src/pages/AdminDashboard.tsx) + [`backend/src/routes.ts#L877-L900`](backend/src/routes.ts#L877-L900) | `GET /manager/metrics` | Totals, pending reviews, recent users |
| **How does Manager appointments list work?** | [`frontend/src/pages/AdminAppointmentsPage.tsx`](frontend/src/pages/AdminAppointmentsPage.tsx) + [`backend/src/routes.ts#L941-L968`](backend/src/routes.ts#L941-L968) | `GET /manager/appointments` | Filter by date, doctor, status; no clinical content |
| **How does Manager reference data work?** | [`frontend/src/pages/AdminOperationsPage.tsx`](frontend/src/pages/AdminOperationsPage.tsx) + [`backend/src/routes.ts#L1146-L1223`](backend/src/routes.ts#L1146-L1223) | `GET/POST/PATCH /manager/reference/{categories,locations}` | City→Clinic→Floor→Office hierarchy; audit trail |
| **How does statistics work?** | [`backend/src/routes.ts#L1140-L1145`](backend/src/routes.ts#L1140-L1145) | `GET /manager/statistics` | Date range, day/week/month grouping (Asia/Almaty); visits, missed, workload, no-show rate |
| **How does the AI Assistant work?** | [`frontend/src/components/AssistantWidget.tsx`](frontend/src/components/AssistantWidget.tsx) + [`backend/src/assistant.ts`](backend/src/assistant.ts) | `POST /assistant/chat` | Patient-only (Sheet says Registered user); daily limit; proposes booking, doesn't execute; requires Groq key |

---

## Principal Workflows

### 1. Authentication, Roles and Profiles
**Frontend:** [`AuthPages.tsx`](frontend/src/pages/AuthPages.tsx) (Login/Register/Forgot/Reset), [`ProfilePage.tsx`](frontend/src/pages/ProfilePage.tsx), [`RouteGuards.tsx`](frontend/src/components/RouteGuards.tsx)  
**Backend:** [`routes.ts#L39-L149`](backend/src/routes.ts#L39-L149) (`/auth/*`, `/me`, `/me/appointments`), [`auth.ts`](backend/src/auth.ts), [`middleware.ts`](backend/src/middleware.ts)  
**Models:** `User`, `Role`, `ResetToken`  
**Tests:** [`backend/src/auth.test.ts`](backend/src/auth.test.ts), [`frontend/src/pages/AuthPages.test.tsx`](frontend/src/pages/AuthPages.test.tsx)  
**Key functions:** `hashPassword`, `comparePassword`, `signToken`, `requireAuth`, `requireRole`  
**Demo:** Register → sign in → view profile → update name/phone → sign out

### 2. Doctor Application and Manager Review
**Frontend:** [`DoctorRegistrationPage.tsx`](frontend/src/pages/DoctorRegistrationPage.tsx), [`DoctorApplicationPage.tsx`](frontend/src/pages/DoctorApplicationPage.tsx), [`AdminDoctorsPage.tsx`](frontend/src/pages/AdminDoctorsPage.tsx)  
**Backend:** [`doctorApplications.ts`](backend/src/doctorApplications.ts), [`routes.ts#L902-L930`](backend/src/routes.ts#L902-L930) (`/manager/doctors`)  
**Models:** `Doctor`, `DoctorApplication`, `DoctorVerificationStatus`  
**Tests:** [`backend/src/completion.integration.test.ts`](backend/src/completion.integration.test.ts), [`frontend/src/pages/DoctorRegistrationPage.test.tsx`](frontend/src/pages/DoctorRegistrationPage.test.tsx)  
**Key functions:** Document upload (base64, ≤5 MB), versioned review, approval gating for schedule  
**Demo:** Register as doctor → upload document → Manager reviews → approves → doctor can open schedule

### 3. Doctor Search and Practice-Location Hierarchy
**Frontend:** [`Search.tsx`](frontend/src/pages/Search.tsx), [`DoctorSearchForm.tsx`](frontend/src/components/DoctorSearchForm.tsx), [`FindDoctorFilters.tsx`](frontend/src/components/FindDoctorFilters.tsx), [`DoctorCard.tsx`](frontend/src/components/DoctorCard.tsx)  
**Backend:** [`routes.ts#L219-L359`](backend/src/routes.ts#L219-L359) (`GET /api/doctors`), [`locations.ts`](backend/src/locations.ts)  
**Models:** `Doctor`, `Category`, `Location` (city/clinic/floor/office)  
**Tests:** [`frontend/src/components/DoctorSearch.test.tsx`](frontend/src/components/DoctorSearch.test.tsx), [`backend/src/completion.integration.test.ts`](backend/src/completion.integration.test.ts)  
**Key functions:** `loadLocations`, `activeOffice`, `officePath`, `doctorPlaceFields`  
**Demo:** Search by specialty → filter by city/office → see next available slot + price → click to book

### 4. Availability and Booking Concurrency
**Frontend:** [`DoctorSchedulePage.tsx`](frontend/src/pages/DoctorSchedulePage.tsx), [`AddAvailabilityModal.tsx`](frontend/src/components/AddAvailabilityModal.tsx), [`PatientBookingFlow.tsx`](frontend/src/components/PatientBookingFlow.tsx)  
**Backend:** [`routes.ts#L432-L478`](backend/src/routes.ts#L432-L478) (`POST /doctors/me/schedule`), [`routes.ts#L530-L564`](backend/src/routes.ts#L530-L564) (`POST /doctors/:doctorId/schedule/:slotId/book`), [`schedule.ts`](backend/src/schedule.ts)  
**Models:** `ScheduleSlot` (FREE/BOOKED/OCCUPIED), `SlotStatus`  
**Tests:** [`backend/src/schedule.test.ts`](backend/src/schedule.test.ts), [`backend/src/routes.test.ts`](backend/src/routes.test.ts), [`frontend/src/pages/Schedule.test.tsx`](frontend/src/pages/Schedule.test.tsx)  
**Key functions:** `generateScheduleSlots`, `createAvailability` (serializable), `bookingSnapshot`, `visitKindFor`  
**Demo:** Doctor creates slots → Patient searches → Books slot → Concurrent booking attempt fails (409)

### 5. Rescheduling, Cancellation, Check-in and Receipts
**Frontend:** [`PatientAppointments.tsx`](frontend/src/pages/PatientAppointments.tsx), [`FrontDeskPage.tsx`](frontend/src/pages/FrontDeskPage.tsx), [`ReceiptView.tsx`](frontend/src/components/ReceiptView.tsx)  
**Backend:** [`routes.ts#L566-L642`](backend/src/routes.ts#L566-L642) (`/appointments/:slotId/{cancel,reschedule,check-in}`, `/appointments/:slotId/receipt`)  
**Models:** `ScheduleSlot`, `CancelledAppointment`, `ExpiredAppointment`, `Receipt`  
**Tests:** [`backend/src/appointmentLifecycle.test.ts`](backend/src/appointmentLifecycle.test.ts), [`frontend/src/pages/PatientAppointments.test.tsx`](frontend/src/pages/PatientAppointments.test.tsx)  
**Key functions:** `appointmentReference`, `recordAppointmentNotification`, `visitPlaceSnapshot`  
**Demo:** Patient cancels → reschedules → checks in → views receipt → Front Desk checks in another patient

### 6. Walk-ins, No-show Release and Reminders
**Frontend:** [`FrontDeskPage.tsx`](frontend/src/pages/FrontDeskPage.tsx) (walk-in view), [`WalkInSlotPicker.tsx`](frontend/src/components/WalkInSlotPicker.tsx)  
**Backend:** [`routes.ts#L772-L795`](backend/src/routes.ts#L772-L795) (`/front-desk/walk-ins`), [`appointmentLifecycle.ts`](backend/src/appointmentLifecycle.ts) (`releaseUnattendedSlots`, `sendUpcomingReminders`), [`visitTime.ts`](backend/src/visitTime.ts)  
**Models:** `ScheduleSlot`, `ReminderSent`, `Notification`  
**Tests:** [`backend/src/appointmentLifecycleReminder.test.ts`](backend/src/appointmentLifecycleReminder.test.ts), [`frontend/src/components/WalkInSlotPicker.test.tsx`](frontend/src/components/WalkInSlotPicker.test.tsx)  
**Key functions:** `getWalkInSlotStatus`, `NO_CHECKIN_GRACE_MS` (10 min), `ReminderSent` unique index  
**Demo:** Front Desk registers walk-in (IIN lookup) → assigns running/under-30-min slot → no-show releases after 10 min

### 7. Medical History, Privacy, Editing and Chronology
**Frontend:** [`MedicalHistoryPage.tsx`](frontend/src/pages/MedicalHistoryPage.tsx), [`MedicalHistory.tsx`](frontend/src/components/MedicalHistory.tsx), [`DoctorVisitPage.tsx`](frontend/src/pages/DoctorVisitPage.tsx), [`DoctorVisitsPage.tsx`](frontend/src/pages/DoctorVisitsPage.tsx)  
**Backend:** [`medicalHistory.ts`](backend/src/medicalHistory.ts), [`medicalHistoryPolicy.ts`](backend/src/medicalHistoryPolicy.ts), [`routes.ts`](backend/src/routes.ts) (medicalHistoryRouter)  
**Models:** `MedicalEntry` (patientSequence, category), `HistoryAccessAudit`  
**Tests:** [`backend/src/medicalHistory.test.ts`](backend/src/medicalHistory.test.ts), [`frontend/src/components/MedicalHistory.test.tsx`](frontend/src/components/MedicalHistory.test.tsx)  
**Key functions:** `NOTE_WINDOW_MS` (24h), `patientSequence` allocation (advisory lock), chronology trigger  
**Demo:** Doctor writes note on checked-in visit → edits within 24h → Patient views own history → Manager cannot access

### 8. Consultation Pricing, Treatments and Fixed Visit Costs
**Frontend:** [`ManagerPricingPage.tsx`](frontend/src/pages/ManagerPricingPage.tsx), [`VisitTreatments.tsx`](frontend/src/components/VisitTreatments.tsx), [`PatientAppointments.tsx`](frontend/src/pages/PatientAppointments.tsx) (cost breakdown)  
**Backend:** [`pricing.ts`](backend/src/pricing.ts), [`routes.ts#L970-L1132`](backend/src/routes.ts#L970-L1132) (`/manager/pricing`, `/doctors/me/visits/:slotId/treatments`, `/me/appointments/:slotId/cost`)  
**Models:** `PricingRule` (visit/treatment/parking), `VisitTreatment`, `PricingRuleAudit`  
**Tests:** [`backend/src/pricing.test.ts`](backend/src/pricing.test.ts), [`frontend/src/components/VisitTreatments.test.tsx`](frontend/src/components/VisitTreatments.test.tsx)  
**Key functions:** `resolvePricingRule`, `calculateVisitCost`, `consultationKey`, `visitKindFor` (first/follow-up)  
**Demo:** Manager sets consultation price (doctor/category/office scope) → treatment catalog → Doctor adds treatments to visit → Patient sees fixed itemized cost

### 9. Manager Dashboard, Directories, Reference Data and Statistics
**Frontend:** [`AdminDashboard.tsx`](frontend/src/pages/AdminDashboard.tsx), [`AdminUsersPage.tsx`](frontend/src/pages/AdminUsersPage.tsx), [`AdminDoctorsPage.tsx`](frontend/src/pages/AdminDoctorsPage.tsx), [`AdminAppointmentsPage.tsx`](frontend/src/pages/AdminAppointmentsPage.tsx), [`AdminOperationsPage.tsx`](frontend/src/pages/AdminOperationsPage.tsx)  
**Backend:** [`routes.ts#L870-L1223`](backend/src/routes.ts#L870-L1223) (`/manager/*`)  
**Models:** `User`, `Doctor`, `Category`, `Location`, `ReferenceDataAudit`, `IntegrityRun`  
**Tests:** [`backend/src/adminOperations.test.ts`](backend/src/adminOperations.test.ts), [`frontend/src/pages/AdminAppointmentsPage.test.tsx`](frontend/src/pages/AdminAppointmentsPage.test.tsx)  
**Key functions:** `getAdminStatistics`, `loadLocations`, `officePath`, `referenceDataAudit`  
**Demo:** Dashboard metrics → filter appointments by date/doctor/status → search users/doctors → manage categories/locations → view statistics (day/week/month)

### 10. Optional Assistant and Limitations
**Frontend:** [`AssistantWidget.tsx`](frontend/src/components/AssistantWidget.tsx)  
**Backend:** [`assistant.ts`](backend/src/assistant.ts), [`assistantFormat.ts`](backend/src/assistantFormat.ts), [`assistantGuide.ts`](backend/src/assistantGuide.ts)  
**Models:** (none dedicated)  
**Tests:** [`backend/src/assistant.test.ts`](backend/src/assistant.test.ts), [`frontend/src/components/AssistantWidget.test.tsx`](frontend/src/components/AssistantWidget.test.tsx)  
**Key functions:** `dailyLimit`, the `/assistant/chat` handler and booking-proposal tool handling in `assistant.ts`  
**Limitations:** Patient-only (Sheet says Registered user); requires Groq key; daily limit; proposes but doesn't execute booking; no provider quota verification

---

## Canonical US01–US30 Traceability

| Story | Sprint | Feature | Primary Implementation |
|---|---|---|---|
| US01 | 1 | Account Management | `POST /auth/register`, [`AuthPages.tsx`](frontend/src/pages/AuthPages.tsx) |
| US02 | 1 | Account Management | `POST /auth/login`, `POST /auth/forgot-password`, [`AuthPages.tsx`](frontend/src/pages/AuthPages.tsx) |
| US03 | 1 | Account Management | `GET/PATCH /me`, [`ProfilePage.tsx`](frontend/src/pages/ProfilePage.tsx) |
| US04 | 1 | Account Management | `POST /register/doctor`, [`DoctorRegistrationPage.tsx`](frontend/src/pages/DoctorRegistrationPage.tsx), [`DoctorApplicationPage.tsx`](frontend/src/pages/DoctorApplicationPage.tsx) |
| US05 | 1 | Account Management | `GET /manager/doctors`, `PATCH /manager/doctors/:id/approve`, [`AdminDoctorsPage.tsx`](frontend/src/pages/AdminDoctorsPage.tsx) |
| US06 | 2 | Doctor Search & Booking | `GET /api/doctors`, [`Search.tsx`](frontend/src/pages/Search.tsx) |
| US07 | 2 | Schedule Management | `PUT /doctors/me/location`, [`DoctorPracticePage.tsx`](frontend/src/pages/DoctorPracticePage.tsx) |
| US08 | 2 | Schedule Management | `POST /doctors/me/schedule`, [`DoctorSchedulePage.tsx`](frontend/src/pages/DoctorSchedulePage.tsx) |
| US09 | 2 | Doctor Search & Booking | `GET /doctors/:doctorId/schedule`, [`Schedule.tsx`](frontend/src/pages/Schedule.tsx), [`DoctorDashboard.tsx`](frontend/src/pages/DoctorDashboard.tsx), [`FrontDeskPage.tsx`](frontend/src/pages/FrontDeskPage.tsx) |
| US10 | 2 | Doctor Search & Booking | `POST /doctors/:doctorId/schedule/:slotId/book`, [`PatientBookingFlow.tsx`](frontend/src/components/PatientBookingFlow.tsx) |
| US11 | 3 | Doctor Search & Booking | `POST /appointments/:slotId/{cancel,reschedule}`, [`PatientAppointments.tsx`](frontend/src/pages/PatientAppointments.tsx), [`Schedule.tsx`](frontend/src/pages/Schedule.tsx) |
| US12 | 3 | Patient Arrival & Front Desk | `POST /appointments/:slotId/check-in`, [`PatientAppointments.tsx`](frontend/src/pages/PatientAppointments.tsx), [`FrontDeskPage.tsx`](frontend/src/pages/FrontDeskPage.tsx) |
| US13 | 3 | Patient Arrival & Front Desk | `POST /front-desk/walk-ins`, [`FrontDeskPage.tsx`](frontend/src/pages/FrontDeskPage.tsx) |
| US14 | 3 | Patient Arrival & Front Desk | `releaseUnattendedSlots()`, [`appointmentLifecycle.ts`](backend/src/appointmentLifecycle.ts) |
| US15 | 3 | Visit Receipt | `GET /appointments/:slotId/receipt`, [`ReceiptView.tsx`](frontend/src/components/ReceiptView.tsx) |
| US16 | 4 | Medical Records & History | `POST /doctors/me/visits/:slotId/notes`, [`DoctorVisitPage.tsx`](frontend/src/pages/DoctorVisitPage.tsx), [`MedicalHistory.tsx`](frontend/src/components/MedicalHistory.tsx) |
| US17 | 4 | Medical Records & History | [`MedicalHistory.tsx`](frontend/src/components/MedicalHistory.tsx) (categories/filters) |
| US18 | 4 | Medical Records & History | `GET /me/medical-history`, [`MedicalHistoryPage.tsx`](frontend/src/pages/MedicalHistoryPage.tsx) |
| US19 | 4 | Medical Records & History | [`DoctorVisitPage.tsx`](frontend/src/pages/DoctorVisitPage.tsx), [`DoctorVisitsPage.tsx`](frontend/src/pages/DoctorVisitsPage.tsx) (this visit vs earlier) |
| US20 | 4 | Medical Records & History | [`MedicalHistory.tsx`](frontend/src/components/MedicalHistory.tsx) (chronology controls) |
| US21 | 5 | Treatments & Pricing | `POST /manager/pricing` (kind=visit), [`ManagerPricingPage.tsx`](frontend/src/pages/ManagerPricingPage.tsx) |
| US22 | 5 | Treatments & Pricing | `POST /manager/pricing` (kind=treatment), [`ManagerPricingPage.tsx`](frontend/src/pages/ManagerPricingPage.tsx) |
| US23 | 5 | Treatments & Pricing | `POST /doctors/me/visits/:slotId/treatments`, [`VisitTreatments.tsx`](frontend/src/components/VisitTreatments.tsx) |
| US24 | 5 | Treatments & Pricing | `GET /me/appointments/:slotId/cost`, [`PatientAppointments.tsx`](frontend/src/pages/PatientAppointments.tsx) |
| US25 | 5 | Notifications & Reminders | `sendUpcomingReminders()`, [`NotificationBell.tsx`](frontend/src/components/NotificationBell.tsx) |
| US26 | 6 | Clinic Management & Reporting | `GET /manager/metrics`, [`AdminDashboard.tsx`](frontend/src/pages/AdminDashboard.tsx) |
| US27 | 6 | Clinic Management & Reporting | `GET /manager/appointments`, [`AdminAppointmentsPage.tsx`](frontend/src/pages/AdminAppointmentsPage.tsx) |
| US28 | 6 | Clinic Management & Reporting | `GET /manager/users`, `GET /manager/doctors`, [`AdminUsersPage.tsx`](frontend/src/pages/AdminUsersPage.tsx), [`AdminDoctorsPage.tsx`](frontend/src/pages/AdminDoctorsPage.tsx) |
| US29 | 6 | Clinic Management & Reporting | `GET/POST/PATCH /manager/reference/{categories,locations}`, [`AdminOperationsPage.tsx`](frontend/src/pages/AdminOperationsPage.tsx) |
| US30 | 6 | Clinic Management & Reporting | `GET /manager/statistics`, [`AdminOperationsPage.tsx`](frontend/src/pages/AdminOperationsPage.tsx) |

**EX01 (Extra):** AI Assistant — `POST /assistant/chat`, [`AssistantWidget.tsx`](frontend/src/components/AssistantWidget.tsx), [`assistant.ts`](backend/src/assistant.ts) — *Current: Patient-only; Sheet: Registered user*

---

## Recommended Defense Navigation Order

1. **Start with the live app** — `npm run dev` → show homepage, roles, navigation
2. **Authentication** — Register patient → sign in → profile → sign out
3. **Doctor onboarding** — Register doctor → upload document → Manager approves
4. **Doctor search & booking** — Search → filter → book → confirmation
5. **Schedule management** — Doctor creates slots → patient books → reschedule/cancel
6. **Check-in & receipts** — Patient checks in → Front Desk checks in → receipt view
7. **Walk-in & no-show** — Front Desk registers walk-in → explain 10-min release
8. **Medical history** — Doctor writes notes → patient views history → categories/chronology
9. **Pricing & treatments** — Manager sets prices → doctor adds treatments → patient sees fixed costs
10. **Manager operations** — Dashboard → appointments → users/doctors → reference data → statistics
11. **Assistant** — Show chat widget, propose booking, explain limitations

---

## Setup and Test Commands

```bash
# Prerequisites
docker compose up -d postgres          # PostgreSQL 16
cp .env.example .env                   # Set DATABASE_URL, JWT_SECRET, RESEND_API_KEY, GROQ_API_KEY

# Install & generate
npm install
npm run db:generate
npm exec --workspace backend -- prisma migrate deploy

# Development
npm run dev                            # API :4000, Frontend :5173

# Verification (no database)
npm run typecheck                      # Both workspaces
npm run build                          # Both workspaces

# Unit/component tests (mocked)
npm run test                           # Backend: 268 passed, Frontend: 151 passed (as of 2026-12-07)

# Real PostgreSQL acceptance tests (requires disposable DB)
SPRINT4_DATABASE_URL="postgresql://..." RESEND_API_KEY= GROQ_API_KEY= npm run test --workspace backend
# 20 integration cases passed (completion.integration.test.ts + sprint4.integration.test.ts)

# Seed (only on empty demo database)
npm run seed                           # Creates synthetic assessment accounts; keep credentials in private submission materials
```

**Recorded test baseline (2026-12-07, commit `1027739`):**
- Frontend: 33 files, 151 passed, 0 failed
- Backend: 18 files, 268 passed, 0 failed (incl. 20 PostgreSQL acceptance)
- Typecheck: both passed
- Build: both passed
- Migrations: 25/25 applied to disposable DB

---

## Known Limitations (Describe Accurately)

| Area | Limitation | Evidence |
|---|---|---|
| Human usability | P1 performed all four role workflows; three assisted findings and other performed tasks independent; per-story timing/log limited | [Study results](docs/final-exam/testing/08-usability-study.md) |
| **Hosted deployment** | All 300 doctors visible by owner confirmation; deployed build and external services not independently established | [`docs/final-exam/evidence/00-open-questions.md`](docs/final-exam/evidence/00-open-questions.md) |
| **External scheduler** | Not demonstrated on production | README mentions need; no config evidence |
| **Email provider** | Last tested with mocks | [`docs/final-exam/evidence/00-open-questions.md`](docs/final-exam/evidence/00-open-questions.md) |
| **Profile address reload** | Integration test saves → searches, but not profile endpoint read-back | [`submission-readiness.md`](docs/final-exam/submission-readiness.md) |
| **Legacy Parking** | `PricingKind.parking` exists but excluded from US22/US24 | [`submission-readiness.md`](docs/final-exam/submission-readiness.md) |
| **ADMIN terminology** | Stored as `ADMIN`, displayed as Manager | Schema: `MANAGER @map("ADMIN")` |
| **EX01 scope** | Sheet: Registered user; Implementation: Patient-only | [`ui-evidence/05-figma-task-map.csv`](docs/final-exam/ui-evidence/05-figma-task-map.csv) |
| **GitHub Mermaid** | Local rendering validated (CLI 11.4.0); GitHub renderer not tested | [`architecture/rendered/validation.md`](docs/final-exam/architecture/rendered/validation.md) |

---

## Key Documentation Links

| Document | Path |
|---|---|
| **Final Report (MD)** | [`docs/final-exam/final-report.md`](docs/final-exam/final-report.md) |
| **Final Report (PDF)** | [`docs/final-exam/export/HappyPatient-final-exam-draft.pdf`](docs/final-exam/export/HappyPatient-final-exam-draft.pdf) |
| **Final Report (DOCX)** | [`docs/final-exam/export/HappyPatient-final-exam-draft.docx`](docs/final-exam/export/HappyPatient-final-exam-draft.docx) |
| **Architecture** | [`docs/final-exam/architecture/03-system-architecture.md`](docs/final-exam/architecture/03-system-architecture.md) |
| **Data Model** | [`docs/final-exam/architecture/04-data-model.md`](docs/final-exam/architecture/04-data-model.md) |
| **Booking Flow Diagram** | [`docs/final-exam/architecture/03-booking-flow.mmd`](docs/final-exam/architecture/03-booking-flow.mmd) |
| **Requirements** | [`docs/final-exam/requirements/01-requirements.md`](docs/final-exam/requirements/01-requirements.md) |
| **Screen/Task Map** | [`docs/final-exam/ui-evidence/05-figma-task-map.csv`](docs/final-exam/ui-evidence/05-figma-task-map.csv) |
| **Test Baseline** | [`docs/final-exam/testing/07-current-validation.md`](docs/final-exam/testing/07-current-validation.md) |
| **Submission Readiness** | [`docs/final-exam/submission-readiness.md`](docs/final-exam/submission-readiness.md) |
| **Documentation Index** | [`docs/final-exam/DOCUMENTATION_INDEX.md`](docs/final-exam/DOCUMENTATION_INDEX.md) |
| **Repository Audit** | [`docs/REPOSITORY_AUDIT.md`](docs/REPOSITORY_AUDIT.md) |

---

*Generated for project defense. All links are relative to repository root.*
## Final documentation revision

The final report is revised on 8 December for practice group 02-P. Open [the submission PDF](docs/final-exam/export/Project%201%20documentation%20-%2002-P.pdf) or [the named-test and QA map](docs/final-exam/testing/10-story-test-and-qa-map.md). Manager time controls are documented in [manager-time-control.md](docs/manager-time-control.md). The 1027739 test totals remain a dated baseline; ongoing UI fixes require their own verification.
