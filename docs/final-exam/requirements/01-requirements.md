# 1. Requirements

## 1.1 Purpose and actual actors

HappyPatient is a platform for finding and booking doctors, recording and reviewing permitted care, and supporting clinic operations. The project-owner-designated backlog identifies the following actors:

- **Patient**
- **Doctor**
- **Manager**
- **Front Desk / clinic staff member**
- **Registered user** for account-level and optional AI Assistant behavior

The operational product also preserves the stored `ADMIN` role as the Manager implementation value.

**Source designation.** The backlog source is the project-owner-designated Google Sheet [Project1_Practice02P_Presprint_info__UserStory](https://docs.google.com/spreadsheets/d/1T4sKiobygMw9dQnKSm25fZMHiWmfR87ZMZ3aGHAnljA/edit?gid=1960400302#gid=1960400302), inspected 2026-12-07 on the `main` tab. The Sheet lists US01–US30 across six sprints plus EX01. This is not a claim of independent instructor approval.

The old staged TSV/XLSX files are **historical conflicting sources**: they contain 34 numeric IDs, use Administrator terminology, and include Parking. They must not be renumbered or cross-mapped onto US01–US30 without a separate owner decision.

## 1.2 User stories

Sheet statuses below are recorded backlog statuses. “Pass” is not a new acceptance-test result; it is a recorded value in the designated source.

| ID | Sprint | Feature | Actor | Story | Acceptance/Included scope from designated Sheet |
|---|---|---|---|---|---|
| US01 | Sprint 1 | Account Management | Patient | Register an account and receive a registration confirmation. | Register with name, email, phone, IIN and password; validate formats and reject duplicates. Success creates one patient account and invalid submissions create no partial account. Send one registration confirmation, while keeping account creation separate from email verification. |
| US02 | Sprint 1 | Account Management | Registered user | Sign in, sign out and recover a forgotten password. | Support Patient, Doctor, Front Desk and Manager. Staff credentials are provisioned; pending/rejected doctors may access application status but not bookable slots. Use a one-use email reset code expiring in 10 minutes and limit repeated attempts. Sign-out ends the active session. |
| US03 | Sprint 1 | Account Management | Registered user | View and update profile. | Display the owner's profile and role-appropriate details; allow supported name/contact edits with format and uniqueness checks; do not change role, verification decision or another person's profile. |
| US04 | Sprint 1 | Account Management | Doctor | Register and submit/correct a qualification document. | Collect account details, specialty and qualification document; create a Pending application; only applicant and Manager may access the document; show Pending/Approved/Rejected and rejection reason; permit resubmission. Pending/rejected doctors are not visible or bookable. |
| US05 | Sprint 1 | Account Management | Manager | Review and approve/reject doctor applications. | List and review details/document; approve Pending or reject with required reason; show the decision and send one notification; only approved doctors publish availability; repeated decisions do not duplicate notifications. |
| US06 | Sprint 2 | Doctor Search & Booking | Patient or Front Desk staff | Find doctors by specialty, name and location. | Combine specialty, partial/case-insensitive name and supported location filters. Patient search shows approved doctors at active practices and active specialties only, with consultation information and a clear no-results state. |
| US07 | Sprint 2 | Schedule Management | Doctor | Select or add/update a practice address. | Offer existing practice or own clinic/private-practice address; use an existing supported city; clinic name is optional; save street/address and relevant office details; display the selected location to patients. |
| US08 | Sprint 2 | Schedule Management | Approved doctor | Create/update working times. | Create future 30-minute slots on selected working days/hours; skip/report started or overlapping times and avoid duplicates; only eligible free future slots may be changed/removed; preserve booked/occupied visits. |
| US09 | Sprint 2 | Schedule Management | Patient or clinic staff | View schedules and role-appropriate slot details. | Show free, booked and occupied states to staff. Patients receive bookable availability without other identities/reasons. Treating doctors see the booked patient's name, reason, place and arrival status. Changes remain reflected and empty schedules are clear. |
| US10 | Sprint 2 | Doctor Search & Booking | Patient | Book an available appointment and receive confirmation. | Select a free future slot, reason and supported consultation type; reserve for one patient and prevent concurrent duplicate success; show booking/place in My appointments and doctor's schedule; notify patient and doctor once. |
| US11 | Sprint 3 | Doctor Search & Booking | Patient or Doctor | Reschedule/cancel upcoming appointments. | Patients move their own future booked visit to another free time of the same doctor or cancel. Doctors cancel with a required reason. Failed reschedule preserves original; success releases old time. Keep actor/reason history and notify affected parties once. Past/occupied/unrelated visits cannot change. |
| US12 | Sprint 3 | Patient Arrival & Front Desk | Patient or Front Desk | Record arrival and notify the doctor. | Check in the correct visit within the agreed arrival window. Record arrival, change Booked to Occupied and show it in the doctor's schedule. Record one notification per recipient and prevent duplicates. Reject wrong patient/free/invalid-time checks and apply US14's 10-minute cutoff. |
| US13 | Sprint 3 | Patient Arrival & Front Desk | Front Desk | Register a walk-in patient. | Find by IIN or register a new visitor without duplication. Search suitable doctors/free current/future slots without taking another booking. Occupy a running free slot or a slot starting in under 30 minutes; later slots remain Booked. Link existing-account history when available. |
| US14 | Sprint 3 | Patient Arrival & Front Desk | Patient | Release unattended bookings. | Release a Booked unchecked visit 10 minutes after start; never release Occupied; consistently handle arrival/release races. Retain missed-visit history and notify the patient once. Reuse the released slot without previous patient data. |
| US15 | Sprint 3 | Visit Receipt | Patient or Front Desk | Obtain/download/print a visit receipt. | Create one receipt after check-in with booking, patient, doctor, date, time and place. Patient and permitted Front Desk can view/download/print. Email a PDF; delivery failure does not undo check-in and is visible for recovery. Repeat access/check-in reuses the receipt. |
| US16 | Sprint 4 | Medical Records & History | Doctor | Write/correct visit notes. | Add tests, anamnesis and conclusions to the correct checked-in visit/patient. Only the treating doctor writes/edits until 24 hours after visit end. Show Edited, preserve creation time and associations, disallow deletion/backdating and unauthorized disclosure. |
| US17 | Sprint 4 | Medical Records & History | Doctor or Patient | Categorize/filter medical records. | Each new doctor note has exactly one supported category. Permitted users can filter and cannot expose unpermitted records; patients cannot recategorize. Show labels/counts and useful empty-filter results. |
| US18 | Sprint 4 | Medical Records & History | Patient | View own medical history. | Show only the signed-in patient's visits/notes, including permitted details/test results. Support search, specialty, period and category filters and clear empty states. Other patients, Manager and Front Desk cannot read clinical content. |
| US19 | Sprint 4 | Medical Records & History | Doctor | Switch between this visit and earlier visits. | The treating doctor reviews permitted patient history in visit context. Separate This visit and Earlier visits with earlier dates/notes/results. This-visit notes stay attached; switching cannot create/move notes. Unrelated doctors/non-clinical roles cannot read it. |
| US20 | Sprint 4 | Medical Records & History | Patient or Doctor | View history chronologically. | Order visits by when they happened; support oldest-first/newest-first. Within a visit use note creation time plus a stable tie-break. Editing preserves creation time/order; sorting never changes stored timestamps. |
| US21 | Sprint 5 | Treatments & Pricing | Manager | Set consultation prices and effective dates. | Manager manages all-clinic consultation prices, with doctor/specialty/consultation-type scopes and non-negative KZT amounts. Preserve effective dates/history and previously fixed charges. Show applicable price before booking. |
| US22 | Sprint 5 | Treatments & Pricing | Manager | Manage treatment catalog/prices/availability. | Create/update treatments with name, service code and specialty. Manage non-negative KZT prices, effective dates and active/inactive availability across clinics. Preserve versions/actor history; deactivation preserves historical charges. No parking services/rates. |
| US23 | Sprint 5 | Treatments & Pricing | Doctor | Record visit treatments. | Select eligible priced treatments for the visit specialty and a positive quantity. Show applicable price; arbitrary unit price is prohibited. Record name, quantity and fixed unit/line charge. Permit corrections in the allowed workflow and update totals, not clinical notes. Missing price is explained rather than inferred as zero. |
| US24 | Sprint 5 | Treatments & Pricing | Patient | View itemized fixed visit costs. | Show consultation, quantity × unit price for each treatment and KZT total. Use booking-time rules so later prices do not change fixed visit charges. Distinguish missing price from valid zero and never guess a total. No parking estimate/charge; viewing is not payment. |
| US25 | Sprint 5 | Notifications & Reminders | Patient | Receive non-duplicate visit reminders. | Send 24-hour and 2-hour reminders for active bookings, plus one short-notice reminder for a booking inside the final window. Deduplicate by booking/version/window/channel. Cancel obsolete reminders after cancellation/reschedule. Retain failed delivery for retry and distinguish queued/accepted delivery from inbox arrival. |
| US26 | Sprint 6 | Clinic Management & Reporting | Manager | View clinic activity overview. | Show business totals and today's/upcoming appointments across clinics. Link to appointment/doctor lists and use consistent date/status definitions. No database accuracy, integrity/security-log or demo-clock panels and no medical-note content. |
| US27 | Sprint 6 | Clinic Management & Reporting | Manager | Find/filter appointments. | Filter by date, doctor and status. Show required operational appointment details and no medical note content. |
| US28 | Sprint 6 | Clinic Management & Reporting | Manager | Find patients and doctors. | Search patient/doctor records and show permitted contact/practice/verification information. Do not expose technical role editing or sensitive clinical content. |
| US29 | Sprint 6 | Clinic Management & Reporting | Manager | Manage specialties and practice locations. | Add/rename/deactivate specialties, cities and practice locations and manage clinic/office details. Assign/update doctor's practice location and keep patient-facing information accurate. Doctors may select addresses or add private addresses only within Manager-supported cities. Hide inactive options while preserving historical visits and maintain a business change history. |
| US30 | Sprint 6 | Clinic Management & Reporting | Manager | View visits/no-shows/workload statistics. | Select date range and day/week/month grouping using Asia/Almaty boundaries. Show visits, missed visits and workload by doctor, specialty and office. Workload is occupied minutes / available scheduled minutes; no-show rate is missed eligible bookings / eligible bookings; explain zero denominators. Separate cancellations, show empty periods and reveal no clinical notes/results. |

## 1.3 Functional requirements

These are implementation-derived groupings of the designated story requirements, not additional user stories.

| Requirement | Stories | Implementation-derived scope |
|---|---|---|
| Identity and access | US01–US05 | Accounts, profile, doctor qualification review, role authorization and approval-gated capabilities. |
| Discovery and practice | US06–US07 | Doctor search, active provider/location eligibility and practice-address selection/custom address rules. |
| Schedule and visit lifecycle | US08–US14 | 30-minute availability, role-specific schedules, booking, cancellation/reschedule, check-in, walk-in and no-show release. |
| Medical records | US16–US20 | Clinical note creation/editing, categories/filtering, patient privacy, treating-doctor context and chronology. |
| Receipt, pricing and reminders | US15, US21–US25 | Fixed prices/treatment lines/cost totals, receipt delivery/recovery and non-duplicate reminders. |
| Manager operations | US26–US30 | Dashboard, appointment filtering, directories, reference data and workload/statistics reporting. |

## 1.4 Non-functional requirements

The Sheet specifies privacy, chronology, timing and usability behavior inside stories but no separate numeric NFR/SLO section was found. The following are implementation-derived constraints or proposed targets:

| Area | Source requirement or implementation constraint | Verification/target status |
|---|---|---|
| Privacy and authorization | US04 limits application documents to applicant/Manager; US18 and US19 restrict clinical access; US26–US30 forbid clinical note content in Manager views. Server-side role and ownership checks implement these boundaries. | Security acceptance and audit/retention policy remain to be confirmed. |
| Record integrity | US16 disallows deletion/backdating; US20 preserves chronology; US11, US21, US24 and US29 preserve booking/price/location history. | Real PostgreSQL transaction/snapshot evidence is available in the local disposable-DB suite; hosted persistence remains unresolved. |
| Timing | US12/US14 use a 10-minute cutoff and US16 allows correction until 24 hours after visit end. US25 and US30 specify timing/day-boundary behavior. | Asia/Almaty is used in scheduling/statistics logic; external scheduler execution is not yet verified for deployment. |
| Usability/accessibility | US01–US30 require understandable states and role workflows. The UI evidence reports synthetic browser geometry checks, not a human study. | Proposed target: no unintended page-level horizontal overflow and no degradation of readability; keyboard/accessibility coverage remains limited; the conducted one-participant study is documented in testing/08-usability-study.md. |
| Reliability/delivery | US15 requires visible email-recovery state; US25 requires deduplication/retry and distinguishes delivery state from inbox arrival. | Provider and hosted retry acceptance are still unverified; live-provider testing needs approved synthetic accounts. |
| Maintainability | The 34-ID backlog, legacy Parking code and old `ADMIN` terminology are not silently reconciled with US01–US30. | Owner must confirm scope decisions and legacy cleanup. |

## 1.5 Transition requirements

Transition requirements are implementation-derived proposals, not criteria stated by the designated Sheet.

1. Apply reviewed migrations to the release database and verify compatibility, backup/rollback and the exact application commit.
2. Provision database, authentication and only the external providers that are enabled; keep secrets out of repository documents.
3. Configure and monitor the external scheduled job for no-show release, reminders and email retry if the host may sleep.
4. Preserve historical bookings, clinical chronology and active address snapshots during data migration.
5. Train and provide role guidance for Patient, Doctor, Manager and Front Desk workflows.
6. Perform approved acceptance against US01–US30 while separately recording unit/component, mocked, PostgreSQL, browser and human usability evidence.

## 1.6 Owner decisions remaining

- Confirm whether the designated Google Sheet is the only approved backlog source and whether any older 34-ID list is superseded.
- Retain the established Manager mapping `MANAGER @map("ADMIN")`; a storage-name migration is not a required feature or an open defect.
- Confirm that Parking remains outside US22/US24 and approve any legacy cleanup.
- Confirm numeric NFR targets, audit/retention rules and release acceptance ownership.
- Retain the completed, owner-reviewed Figma design and the conducted P1 study; complete per-story observation records where the video supports them.
