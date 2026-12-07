# 05 — UI Inventory & Representative Interface Inspection

## 1. Baseline & Test Environment

| Item | Value |
|---|---|
| Repository | `/Users/alikhansagyn/Documents/HappyPatient` |
| Branch | `sprint4-6-and-cleanup` (ahead of `origin/sprint4-6-and-cleanup` by 3 commits) |
| HEAD Commit | `1027739` (`fix(profile): unify sections and preserve address editing integrity`) |
| Relevant Staged / Uncommitted Changes | `.claude/launch.json`, `submissions/HANDOFF.md`, `submissions/demo-script-sprint5-6.md`, `submissions/user-stories.tsv`, `submissions/user-stories.xlsx` (pre-existing staged files; untouched) |
| Local Application URL | `http://127.0.0.1:5179` (local Vite `v6.4.6` frontend dev server started for inspection) |
| Viewports Inspected | `1366×768` (desktop) and `390×844` (mobile) |
| Roles Inspected | `PATIENT`, `DOCTOR`, `MANAGER`, `FRONT_DESK` |
| Browser Automation | Playwright `1.55.0` (headless Chromium `1187`) |
| Data Source | **Intercepted synthetic API responses** (`**/api/**`) with synthetic non-PII users, doctors, slots, and appointments. Local PostgreSQL (`5432`, `5433`, `55433`) was not running, and no database was started, seeded, or migrated per task restrictions. |

> **Scope & Persistence Note:** All results in this inventory come from the local frontend served at `http://127.0.0.1:5179` paired with clearly labelled intercepted synthetic API responses. Intercepted responses verify frontend UI rendering, state transitions, validation, layout, and outgoing API requests; they do **not** prove backend database persistence or hosted production behavior.

---

## 2. Representative Screens Inspected

### 2.1 Patient Doctor Search (`/search`)

- **Role & User Task:** `PATIENT` — Search and filter doctors by name, specialty, city/location, availability, time of day, and maximum consultation price; sort results and paginate to book a visit.
- **Related User Story IDs (`submissions/user-stories.tsv`):**
  - `#5` — Search doctor by category
  - `#6` — Search doctor by name
  - `#7` — Filter doctors by location
  - `#8` — View doctor's work schedule
- **Visible Controls & Behavior:**
  - Hero search bar (`DoctorSearchForm`): `Name or specialty` text input with autocomplete suggestions, `Location` city selector (`All locations`, `Almaty`, `Astana`, `Shymkent`), and `Search` submit button.
  - Results toolbar (`#fd-results-title`, `.fd-results-toolbar`): Live count heading (`14 doctors found`), `Filters (n)` dialog trigger, and `Sort` `<select>` (`Recommended`, `Earliest available`, `Lowest price`, `Highest price`, `Name A–Z`).
  - Modal filter drawer (`FindDoctorFilters`, `role="dialog"`): Specialty search input (`#find-filter-specialty-search`) + radio list (`All specialties` + categories), Availability radio group (`Any date`, `Today`, `Tomorrow`, `This week`), Time of day radio group (`Any time`, `Morning`, `Afternoon`, `Evening`), Maximum price (`KZT`) numeric input, `Reset All`, and `Apply Filters`.
  - Active filter chips (`.active-filter-chip`) with individual `×` remove buttons and `Clear all`.
  - Responsive doctor card grid (`.fd-grid`) and pagination bar (`.fd-pagination`): shows `9` cards per page (`Showing 1–9 of 14`) at `1366×768`, and `2` cards per page (`Showing 1–2 of 14`) at `390×844`.
- **Doctor Search Request & Result Count:**
  - Initial unfiltered request: `GET /api/doctors?timeZone=Asia%2FAlmaty` → **14** synthetic doctors returned and displayed (`14 doctors found`). Note: `GET /api/doctors/locations` was observed firing 4 times on mount under React `StrictMode` + shared search form mounts.
  - Filtered request (specialty `Pediatrics`): `GET /api/doctors?category=Pediatrics&timeZone=Asia%2FAlmaty` → **2** synthetic doctors returned and displayed (`2 doctors found`).
  - **Limitation:** These synthetic result counts (`14` total / `2` filtered) validate UI rendering and query-string propagation only and **cannot resolve or diagnose the hosted 300-versus-3 discrepancy**.
- **States Inspected:**
  - **Success (populated):** Verified at `1366×768` ([search-patient-results-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-results-1366x768.png)) and `390×844` ([search-patient-results-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-results-390x844.png)), plus filtered state ([search-patient-filtered-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-filtered-1366x768.png)).
  - **Empty:** Intercepted `{"doctors":[]}` rendered `.fd-empty-state` ("No doctors found matching your criteria") with `Reset filters` button ([search-patient-empty-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-empty-1366x768.png)).
  - **Error:** Intercepted HTTP `500` rendered `.fd-error-state` ("Failed to load doctors" + `Try again` button).
  - **Loading:** Skeleton cards (`.fd-grid[aria-busy="true"]`) exist in code (`Search.tsx` lines 349–352) but were not captured as a standalone frozen state.
- **Visual & Layout Observations:**
  - Zero page-level horizontal overflow at both `1366×768` (`scrollWidth: 1366`) and `390×844` (`scrollWidth: 390`).
  - At `390×844`, the `Sort` `<select>` text `"Recommended"` visually truncates to `"Recommen"` inside its narrow box alongside the `Filters (0)` button (`search-patient-results-390x844.png`).
  - Because `.hp-assistant` is `position: fixed` on `/search`, the floating assistant launcher (`56×56` at `1366×768`, `52×52` at `390×844`) overlaps the `.fd-grid` container (`overlapsAssistant: true`), hovering over the bottom-right corner of the doctor card area while scrolling.

---

### 2.2 Completed Booking Confirmation (`/book/:doctorId`)

- **Role & User Task:** `PATIENT` — Complete the 4-step appointment booking flow (`Consultation type` → `Date and time` → `Patient details` → `Review and confirm`) and inspect the immediate post-booking confirmation screen.
- **Related User Story IDs (`submissions/user-stories.tsv`):**
  - `#8` — View doctor's work schedule
  - `#14` — Book appointment online
  - `#25` — Booking/cancellation notification
- **Visible Controls & Behavior:**
  - Top breadcrumb updates to `Home > Find a doctor > Dr. Amina Suleimenova > Confirmation`.
  - Main heading `<h1>Appointment confirmed</h1>` receives programmatic focus (`activeElement: H1:Appointment confirmed`) and scrolls into view via `requestAnimationFrame`.
  - Confirmation card (`role="status"`, `aria-live="polite"`): `Confirmed` badge, greeting (`You're all set, Alina.`), summary grid (Doctor, Consultation, Date & time, Timezone `Asia/Almaty · UTC+5`, Clinic, Patient, Email, Phone, Visit reason, Booking ID `HP-2026-SYNTH-904`, Status `Booked`, Total consultation fee `8,000 KZT`).
  - Right/top stepper (`Step 4 of 4`) marks all 4 steps completed (clickable to view recap cards).
  - Action bar (`.bk-action-bar.is-confirmed`) at bottom of main column: `Booked · HP-2026-SYNTH-904`, `Add to calendar` (`.ics` download), and `View my appointments` link (`/appointments`).
  - `What happens next` 4-step checklist and `Plans changed?` (`Manage` link) cards.
- **States Inspected:**
  - **Success (immediately after `Confirm Appointment`):** Verified at `1366×768` ([booking-confirmation-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/booking-confirmation-1366x768.png)) and `390×844` ([booking-confirmation-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/booking-confirmation-390x844.png)).
  - **Loading / Error / Empty:** Step 4 booking error alert (`bk-booking-error`) and empty slot message exist in code (`PatientBookingFlow.tsx`) but were not separately triggered during this capture.
- **Visual & Layout Observations:**
  - **Sticky header clearance:** Immediately after clicking `Confirm Appointment` (even when scrolled to the bottom of Step 4 prior to submit), `<h1>Appointment confirmed</h1>` rendered clearly below the `74 px` sticky `.hp-topbar` at both `1366×768` (`h1.top = 90`, `scrollY = 0`) and `390×844` (`h1.top = 82`, `scrollY = 4`).
  - **Assistant non-overlap:** On `.bk-page`, `.hp-assistant` switches to `position: static` in document flow (`assistant.css` line 206), so the assistant button sits below the main flow and **does not** overlap `Confirm Appointment` or the `.bk-action-bar.is-confirmed` buttons at either viewport.
  - **Text wrapping defect (`1366×768`):** Inside the 2-column `.bk-review` definition list on desktop (`booking-confirmation-1366x768.png`), the synthetic email `synthetic.patient@example.test` broke mid-word across lines as `synthetic.patient@example.t` / `est`.

---

### 2.3 Doctor Profile — Personal, Practice Address, Verification (`/profile`, `/profile?tab=practice`, `/profile?tab=verification`)

- **Role & User Task:** `DOCTOR` — Review and edit personal contact details, manage practice location (existing clinic hierarchy or custom address), and inspect/resubmit verification status.
- **Related User Story IDs (`submissions/user-stories.tsv`):**
  - `#2` — Doctor login (doctor workspace access)
  - `#34` — Manage system reference data ("As a doctor, I want to choose my office from the clinic's list, so that patients see the correct place for my visits.")
  - Personal profile editing and qualification verification resubmission have no standalone story IDs in `submissions/user-stories.tsv`.
- **Visible Controls & Behavior:**
  - Shared header & summary card (`.pp-summary`): `← Back to dashboard`, `My Profile`, segmented tabs (`Personal`, `Practice address`, `Verification`), avatar initials, `Doctor` / `Signed in` badges, Specialty, Practice address summary, and `✎ Edit Profile` button.
  - **Personal tab (`/profile`):** Read-only/editable inputs for `First Name`, `Last Name`, masked `IIN` (always read-only), `Email Address` (always read-only), and `Phone Number`; `Cancel` and `Save changes` in edit mode.
  - **Practice address tab (`/profile?tab=practice`):** `Open schedule` link, `Current practice address` summary list, and `Change address` button. Clicking `Change address` opens `#ob-address-editor-heading` with focus, shows `Current saved address` reference card, mode toggle (`Choose an existing address` vs `Add my practice address`), cascading `SearchableSelect` comboboxes (`City`, `Clinic`, `Floor`, `Office`), `Street address`, `Cancel`, and `Save practice address`.
  - **Verification tab (`/profile?tab=verification`):** `Refresh status` button, status card (`Approved`, `Pending review`, or `Action required` with `Manager's feedback` and `Update and resubmit` flow), 4-step progress checklist, and `Application details` card (`Specialty`, `Submitted`, `Document`, `View submitted document`).
- **States Inspected:**
  - **Personal (view):** `1366×768` ([doctor-profile-personal-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-personal-1366x768.png)) and `390×844` ([doctor-profile-personal-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-personal-390x844.png)).
  - **Practice address (view, edit/prefill, failed save, saved):**
    - View: [doctor-profile-practice-view-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-view-1366x768.png), [doctor-profile-practice-view-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-view-390x844.png).
    - Edit (prefilled): [doctor-profile-practice-edit-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-edit-1366x768.png) (`scrollY: 281` due to focus on `#ob-address-editor-heading`), [doctor-profile-practice-edit-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-edit-390x844.png) (`scrollY: 543`).
    - Failed save (controlled intercepted HTTP `500`): [doctor-profile-practice-error-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-error-1366x768.png) (`scrollY: 780`), [doctor-profile-practice-error-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-error-390x844.png) (`scrollY: 1296`).
    - Successful save (`PUT /api/doctors/me/location` intercepted `200`): [doctor-profile-practice-saved-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-saved-1366x768.png) (page remained scrolled down near Practice address card).
  - **Verification (`APPROVED` and `REJECTED`):** [doctor-profile-verification-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-verification-1366x768.png), [doctor-profile-verification-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-verification-390x844.png), [doctor-profile-verification-rejected-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-verification-rejected-1366x768.png).
  - **Loading / Pending:** Loading skeletons and `PENDING` verification state were not captured separately.
- **Visual & Layout Observations:**
  - **Scroll-position error feedback defect (`390×844` and `1366×768`):** The save error `ActionFeedback` renders at the top of `<form>` above `City`, while `Save practice address` sits at the bottom of the form. At `390×844` (`scrollY: 1296`), triggering a failed save leaves the error banner at `top: 39.8 px` — **partially covered behind the `74 px` sticky `.hp-topbar`** (`doctor-profile-practice-error-390x844.png`). At `1366×768` (`scrollY: 780`), the newly inserted error banner pushes the `Cancel` / `Save practice address` row slightly below the bottom of the viewport (`top: 786 > 768`).
  - **Cross-tab `Edit Profile` control mismatch:** `.pp-summary` displays `✎ Edit Profile` on `Practice address` and `Verification` tabs (`ProfilePage.tsx` lines 135–140), even though the personal edit form only mounts on `doctorTab === "personal"` (`ProfilePage.tsx` line 149). Clicking `Edit Profile` while on `Practice address` or `Verification` hides the button without showing an edit form.
  - **Rejected-doctor sidebar card:** When verification status switched to `REJECTED` (`doctor-profile-verification-rejected-1366x768.png`), the main sidebar links updated to `Application status` / `My profile`, while the bottom `SidebarCard` still showed `Today · 0 visits · 3 free slots left today · Open schedule`.

---

### 2.4 Manager Appointments Filters & Table (`/manager/appointments`)

- **Role & User Task:** `MANAGER` — Filter, search, sort, and inspect clinic-wide booked and checked-in appointments across doctors and dates.
- **Related User Story IDs (`submissions/user-stories.tsv`):**
  - No standalone Manager appointment-table story exists in `submissions/user-stories.tsv` (operational supervision complements `#10`, `#16`, `#32`).
- **Visible Controls & Behavior:**
  - Top manager sub-navigation (`Dashboard`, `Pricing`, `Statistics`, `Specialties & locations`).
  - Toolbar (`.ad-appts-toolbar`): `Search appointments` input (`Name, doctor or purpose`), `Status` select (`All statuses`, `Booked`, `Checked in`), `Date range` select (`Any date`, `Upcoming`, `Past`), searchable `Doctor` combobox (`SearchableSelect`, `All doctors`), `From` and `To` date inputs, and live result count (`.ad-appts-count`).
  - Sortable 7-column table (`Patient`, `Doctor`, `Specialty`, `Date`, `Status`, `Location`, `Details` with expandable `View details` disclosure) inside `.table-wrap` (`overflow-x: auto`).
  - Pagination footer (`.hp-pagination`): 12 rows per page (`1–12 of 15`, `Previous`, `Page 1 of 2`, `Next`).
- **States Inspected:**
  - **Success (15 synthetic appointments, paginated):** `1366×768` ([manager-appointments-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-1366x768.png)) and `390×844` ([manager-appointments-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-390x844.png)).
  - **Filtered by Doctor (`SearchableSelect`):** Selected `Dr. Amina Suleimenova` via typing + `ArrowDown` + `Enter` → `GET /api/manager/appointments?doctorId=doc-1` → `3 of 3` ([manager-appointments-doctor-filter-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-doctor-filter-1366x768.png)).
  - **Loading / Empty / Error:** Code paths verified in `AdminAppointmentsPage.tsx`; not separately captured.
- **Visual & Layout Observations:**
  - **Toolbar right-edge clipping (`1366×768`):** `.ad-appts-toolbar` had `scrollWidth: 1042 > clientWidth: 1008` (`clippedX: true`). The count label `"15 appointments"` extended past the right card boundary (`right: 1353` vs container `1319`), visually clipping the trailing `"s"` in `manager-appointments-1366x768.png`.
  - **Desktop table horizontal overflow (`1366×768`):** `.admin-table` measured `1321 px` wide inside a `1008 px` `.table-wrap`, pushing the `Location` text edge and the entire `Details` (`View details`) column off-screen until horizontally scrolled inside `.table-wrap`.
  - **Doctor combobox value truncation (`1366×768`):** When `Dr. Amina Suleimenova` was selected, the narrow input clipped the visible text to `"Dr. Amina Sule"`.
  - **Page-level overflow:** `0` (`docScrollWidth === docClientWidth` at both `1366` and `390`).

---

### 2.5 Front-Desk Specialty Search (`/front-desk`)

- **Role & User Task:** `FRONT_DESK` — View daily clinic appointments, filter by date, arrival status (`All`, `Waiting`, `Checked in`), and specialty, search by patient/reference/IIN, and perform check-ins or open walk-in registration.
- **Related User Story IDs (`submissions/user-stories.tsv`):**
  - `#5` — Search doctor by category (front-desk specialty filtering)
  - `#10` — View schedule with slot statuses
  - `#16` — Confirm presence at front desk
- **Visible Controls & Behavior:**
  - Banner with daily counters (`Today's visits`, `Waiting to check in`, `Checked in`).
  - `+ Walk-in` link (`/front-desk/walk-in`), search input (`Patient, reference, or IIN`) + `Search` button.
  - Toolbar (`.fdk-toolbar`): Day stepper (`‹`, date picker, `›`), status filter pills (`All 5`, `Waiting 3`, `Checked in 2`), searchable `Specialty` combobox (`SearchableSelect` listing every active clinic specialty with visit counts, including `0 visits`), and `Clear filters` button when filtered.
  - Appointment rows with patient avatar, doctor, date/time, booking reference, status pill (`Booked` / `Checked in`), and `Check in` or `Receipt` action.
- **States Inspected:**
  - **Success (default daily list):** `1366×768` ([front-desk-specialty-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-1366x768.png)) and `390×844` ([front-desk-specialty-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-390x844.png)).
  - **Specialty search dropdown open (`"Ped"` query):** [front-desk-specialty-open-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-open-1366x768.png) (`Orthopedics · 0 visits`, `Pediatrics · 2 visits`, `2 results`).
  - **Specialty filtered (`Pediatrics` selected):** [front-desk-specialty-filtered-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-filtered-1366x768.png) (`All 2`, `Waiting 2`, `Checked in 0`, `Clear filters` visible).
- **Visual & Layout Observations:**
  - Toolbar, `SearchableSelect` popup, and appointment cards aligned cleanly with zero page-level or container clipping at both `1366×768` and `390×844`.
  - In `front-desk-specialty-open-1366x768.png`, the open specialty listbox intentionally overlays the `DATE & TIME` / `REFERENCE` text of the top two rows while open (`z-index` popup behavior) and closes cleanly on selection or `Escape`.

---

## 3. Summary of Reproducible UI / UX Findings (Recorded Without Modifying Code)

| ID | Route | Role | Viewport | Finding | Evidence |
|---|---|---|---|---|---|
| **UI-DEF-01** | `/profile?tab=practice` | `DOCTOR` | `390×844` (also affects `1366×768` action row) | Failed save error `ActionFeedback` renders at the top of `<form>`. When scrolled down to click `Save practice address` (`scrollY: 1296`), the error banner renders at `top: 39.8 px` and is **partially hidden behind the `74 px` sticky `.hp-topbar`**. At `1366×768` (`scrollY: 780`), inserting the error banner pushes `.pp-address-editor-actions` below the viewport (`top: 786 > 768`). | [doctor-profile-practice-error-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-error-390x844.png), [doctor-profile-practice-error-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-error-1366x768.png) |
| **UI-DEF-02** | `/manager/appointments` | `MANAGER` | `1366×768` | `.ad-appts-toolbar` overflows horizontally (`1042 px` vs `1008 px` container), clipping the `"s"` off `"15 appointments"` on the right edge; `.admin-table` (`1321 px`) overflows `.table-wrap` (`1008 px`), hiding `Details` (`View details`) off-screen at `1366×768`; selected doctor name truncates (`"Dr. Amina Sule"`). | [manager-appointments-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-1366x768.png), [manager-appointments-doctor-filter-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-doctor-filter-1366x768.png) |
| **UI-DEF-03** | `/book/:doctorId` | `PATIENT` | `1366×768` | In the 2-column confirmation `.bk-review` grid, the email `synthetic.patient@example.test` wraps mid-word as `synthetic.patient@example.t` / `est`. | [booking-confirmation-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/booking-confirmation-1366x768.png) |
| **UI-DEF-04** | `/search` | `PATIENT` | `390×844` & `1366×768` | At `390×844`, the `Sort` `<select>` clips `"Recommended"` to `"Recommen"`. On both viewports, the `position: fixed` assistant launcher overlaps the `.fd-grid` region while scrolling. | [search-patient-results-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-results-390x844.png), [search-patient-results-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-results-1366x768.png) |
| **UI-DEF-05** | `/profile?tab=practice` & `/profile?tab=verification` | `DOCTOR` | `1366×768` & `390×844` | Summary card renders `✎ Edit Profile` on non-personal tabs (`ProfilePage.tsx` line 137) even though personal fields only render on `doctorTab === "personal"` (line 149); also `SidebarCard` continues showing `0 visits · 3 free slots left today · Open schedule` when verification status is `REJECTED`. | [doctor-profile-practice-view-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-view-1366x768.png), [doctor-profile-verification-rejected-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-verification-rejected-1366x768.png) |
