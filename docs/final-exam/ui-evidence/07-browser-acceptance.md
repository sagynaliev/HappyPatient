# 07 — Browser Acceptance Evidence

## 1. Execution Scope & Baseline

- **Branch / Commit:** `sprint4-6-and-cleanup` at `1027739`
- **Local URL:** `http://127.0.0.1:5179` (Vite dev server)
- **Browser & Viewports:** Playwright `1.55.0` headless Chromium at `1366×768` and `390×844`
- **Data Source:** Intercepted synthetic API responses (`**/api/**`) — **no real backend DB writes, no seeding, no migrations, no real PII**.
- **Scope Disclaimer:** This document records automated browser acceptance checks on representative UI workflows. It is **not** usability testing with human participants and does **not** claim complete coverage of all User Stories in `submissions/user-stories.tsv` (34 story IDs).

---

## 2. Acceptance Scenarios (Given / When / Then)

### BA-01 — Patient Doctor Search, Result Count, Filter Selection, Empty & Error States (`/search`)

- **Given** a `PATIENT` navigates to `/search` with 14 synthetic doctors across 8 specialties and 3 cities returned by `GET /api/doctors?timeZone=Asia%2FAlmaty`
- **When** the page loads at `1366×768` and `390×844`, then the user opens `Filters`, checks `Pediatrics`, clicks `Apply Filters`, and subsequently tests `Clear all` (intercepted empty `[]`) and an intercepted `500` error
- **Then**
  - Initial load displays `14 doctors found` with `Showing 1–9 of 14` at `1366×768` and `Showing 1–2 of 14` at `390×844` (`docScrollWidth === docClientWidth`).
  - Applying `Pediatrics` issues `GET /api/doctors?category=Pediatrics&timeZone=Asia%2FAlmaty` and updates the count to `2 doctors found` with chip `Pediatrics ×`.
  - Pressing `Escape` in the open filter dialog closes it and restores focus to `Filters (0)`.
  - Empty response renders `No doctors found matching your criteria`; HTTP `500` renders `Failed to load doctors` with `Try again`.
- **Actual Result & Status:** **PASS (with layout/UX observations)** — Functional search, filtering, pagination, keyboard dialog focus return, empty, and error states all worked. Observations: at `390×844`, the `Sort` select clips `"Recommended"` to `"Recommen"`; on both viewports the fixed assistant launcher overlaps `.fd-grid`. Synthetic counts (`14` / `2`) cannot resolve the hosted 300-versus-3 issue.
- **Evidence:** [search-patient-results-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-results-1366x768.png), [search-patient-results-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-results-390x844.png), [search-patient-filtered-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-filtered-1366x768.png), [search-patient-empty-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/search-patient-empty-1366x768.png).

---

### BA-02 — Booking Confirmation Visibility Below Sticky Header & Assistant Non-Overlap (`/book/doc-1`)

- **Given** a `PATIENT` completes Steps 1–3 (`In-person`, `2026-12-08` `09:00–09:30`, reason `"Routine pediatric checkup"`, details confirmed) and scrolls down to `Confirm Appointment` on Step 4
- **When** the user clicks `Confirm Appointment` (`POST /api/doctors/doc-1/schedule/slot-doc-1-1/book` returns synthetic `200` with `HP-2026-SYNTH-904`)
- **Then** the confirmation heading `Appointment confirmed` should scroll into view clearly below the sticky `.hp-topbar` (`bottom = 74 px`), receive focus, and neither Step 4 nor confirmation action controls should be covered by the assistant widget
- **Actual Result & Status:** **PASS (with minor text-wrap defect)** —
  - `1366×768`: `scrollY = 0`, `.hp-topbar.bottom = 74`, `h1.top = 90`, `activeElement = H1:Appointment confirmed`, `coveredByHeader = false`. Assistant is `position: static` below the flow (`overlapsConfirm = false`, `overlapsBar = false`, `overlapsViewAppts = false`).
  - `390×844`: `scrollY = 4`, `.hp-topbar.bottom = 74`, `h1.top = 82`, `activeElement = H1:Appointment confirmed`, `coveredByHeader = false`, `overlapsViewAppts = false`.
  - Defect noted (`1366×768`): `synthetic.patient@example.test` wraps mid-word as `synthetic.patient@example.t` / `est` in `.bk-review`.
- **Evidence:** [booking-confirmation-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/booking-confirmation-1366x768.png), [booking-confirmation-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/booking-confirmation-390x844.png).

---

### BA-03 — Practice Address: Change, Prefill, Cancel & Focus Management (`/profile?tab=practice`)

- **Given** an `APPROVED` `DOCTOR` views `/profile?tab=practice` with saved address `Almaty · Central Clinic · Floor 2 · Room 204 · Abay Ave 42`
- **When** the doctor clicks `Change address`, inspects the prefilled fields, and then clicks `Cancel`
- **Then** the editor pre-populates `City = Almaty`, `Clinic = Central Clinic`, `Floor = Floor 2`, `Office = Room 204`, `Street address = Abay Ave 42`, moves focus to `#ob-address-editor-heading`, and `Cancel` exits edit mode without saving while returning focus to `Change address`
- **Actual Result & Status:** **PASS** — Prefill values matched all 5 fields; `focusAfterOpen = "ob-address-editor-heading"`; `focusAfterCancel = "Change address"`; view restored to `Almaty / Central Clinic / Floor 2 / Room 204 / Abay Ave 42` with zero API `PUT` calls on cancel.
- **Evidence:** [doctor-profile-practice-view-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-view-1366x768.png), [doctor-profile-practice-edit-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-edit-1366x768.png), [doctor-profile-practice-edit-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-edit-390x844.png).

---

### BA-04 — Practice Address: Room/Floor Change vs City/Clinic Change & Street Handling (`/profile?tab=practice`)

- **Given** the doctor has the Practice address editor open with saved location `Almaty · Central Clinic · Floor 2 · Room 204 · Abay Ave 42`
- **When** the doctor changes `Floor` to `Floor 3` and `Office` to `Room 301` (same city & clinic), and then changes `Clinic` to `Dostyk Medical Hub` (different clinic in same city) and `City` to `Astana`
- **Then** changing floor/room within the same city and clinic preserves `Street address = "Abay Ave 42"`, while changing clinic or city clears `Street address` and displays the explanatory notice
- **Actual Result & Status:** **PASS** —
  - After `Floor 3` + `Room 301`: `streetAfterFloorRoomChange = "Abay Ave 42"`.
  - After changing clinic to `Dostyk Medical Hub`: `streetAfterClinicChange = ""` and status message `"The saved street belongs to the previous city or clinic and was cleared. Enter the street for this location."` appeared.
  - Note: Custom-mode (`Add my practice address`) street clearing was verified by code inspection (`DoctorPracticePage.tsx` lines 251–256, 404–409) and not separately executed in browser.
- **Evidence:** `measurements.json` (`interactions.practiceAddress`), [doctor-profile-practice-error-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-error-1366x768.png) (shows street notice after switching to `Astana · Left Bank Clinic` and entering `Turan Ave 18`).

---

### BA-05 — Practice Address: Failed Save & Scroll-Position Feedback Visibility (`/profile?tab=practice`)

- **Given** the doctor is scrolled down to the bottom of the Practice address editor (`Save practice address`) and `PUT /api/doctors/me/location` is intercepted to return HTTP `500`
- **When** the doctor clicks `Save practice address` at `1366×768` (`scrollY: 780`) and at `390×844` (`scrollY: 1296`)
- **Then** the editor should remain open with unsaved edits preserved and display the error message visibly at the user's current scroll position below the sticky header
- **Actual Result & Status:** **FAIL (Mobile scroll-position visibility / Desktop button displacement)** —
  - Edits remained intact and editor stayed open on both viewports.
  - **Defect at `390×844`:** At the real submit scroll position (`scrollY: 1296`, `saveBtnRect.top: 667`), the error banner rendered at the top of `<form>` (`feedbackRect.top: 39.8 px, bottom: 107.4 px`), so the top half of the alert (icon and `"Synthetic save failure: clinic location"`) was **occluded behind the `74 px` sticky `.hp-topbar`** (`feedbackVisibleBelowHeader: false`).
  - **Observation at `1366×768`:** At `scrollY: 780`, the error banner was visible at `top: 146 px`, but inserting it pushed `.pp-address-editor-actions` below the viewport (`top: 786 > 768`).
- **Evidence:** [doctor-profile-practice-error-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-error-390x844.png), [doctor-profile-practice-error-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-error-1366x768.png).

---

### BA-06 — Practice Address: Successful Save & Summary Update (`/profile?tab=practice`)

- **Given** the doctor keeps the edited fields (`Astana`, `Left Bank Clinic`, `Floor 1`, `Room 101`, `Turan Ave 18`) after the failed save
- **When** the doctor clicks `Save practice address` with intercepted `PUT /api/doctors/me/location` returning HTTP `200`
- **Then** the editor closes, `Address saved` confirmation displays, the current address table updates, and the profile summary header reflects the new address
- **Actual Result & Status:** **PASS (synthetic session)** — Current address table displayed `Astana / Left Bank Clinic / Floor 1 / Room 101 / Turan Ave 18` with `Address saved` alert, and `.pp-doctor-details` updated to `Astana, Left Bank Clinic, Turan Ave 18, Room 101`. Real database persistence is unverified (intercepted `200`).
- **Evidence:** [doctor-profile-practice-saved-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-practice-saved-1366x768.png).

---

### BA-07 — Doctor Profile Personal & Verification Tabs (`/profile`, `/profile?tab=verification`)

- **Given** a `DOCTOR` opens `/profile` and `/profile?tab=verification`
- **When** inspecting Personal view (`1366×768`, `390×844`) and Verification in `APPROVED` (`1366×768`, `390×844`) and `REJECTED` (`1366×768` via `Refresh status`) states
- **Then** Personal fields, Verification status, progress checklist, and application metadata should render cleanly without clipping or misleading actions
- **Actual Result & Status:** **PASS (with minor UI consistency observations)** — Personal and Verification cards rendered cleanly with `0` horizontal overflow at both viewports; `REJECTED` state displayed manager feedback `"Please upload a clearer scan showing the license registration number and expiry date."` and switched sidebar links to `Application status` / `My profile`. Observations: `✎ Edit Profile` stays visible in `.pp-summary` on `Practice address` and `Verification` tabs even though personal fields are hidden there; `SidebarCard` continued displaying `Open schedule` when `REJECTED`.
- **Evidence:** [doctor-profile-personal-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-personal-1366x768.png), [doctor-profile-personal-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-personal-390x844.png), [doctor-profile-verification-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-verification-1366x768.png), [doctor-profile-verification-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-verification-390x844.png), [doctor-profile-verification-rejected-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/doctor-profile-verification-rejected-1366x768.png).

---

### BA-08 — Manager Appointments Filters, Table & Searchable Doctor Filter (`/manager/appointments`)

- **Given** a `MANAGER` navigates to `/manager/appointments` with 15 synthetic appointments and 14 synthetic doctors
- **When** the page loads at `1366×768` and `390×844`, and the manager clicks the `Doctor` `SearchableSelect`, types `"Amina"`, presses `ArrowDown`, and presses `Enter`
- **Then** `GET /api/manager/appointments?doctorId=doc-1` fires, the table filters to Dr. Amina Suleimenova's 3 appointments (`3 of 3`), and toolbar/table controls should display cleanly without unintended clipping
- **Actual Result & Status:** **PARTIAL / FAIL ON DESKTOP TOOLBAR & TABLE CLIPPING** —
  - Searchable Doctor filter keyboard interaction (`type` + `ArrowDown` + `Enter`) and filtering (`3 of 3`) **passed**. Page-level horizontal overflow was `0` at both `1366×768` and `390×844`.
  - **Defect (`1366×768`):** `.ad-appts-toolbar` overflowed (`1042 px > 1008 px`), clipping the `"s"` off `"15 appointments"` at the right panel edge; `.admin-table` (`1321 px`) overflowed `.table-wrap` (`1008 px`), pushing `Details` (`View details` buttons) off-screen at `1366×768`; selected doctor input truncated `"Dr. Amina Suleimenova"` to `"Dr. Amina Sule"`.
- **Evidence:** [manager-appointments-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-1366x768.png), [manager-appointments-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-390x844.png), [manager-appointments-doctor-filter-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/manager-appointments-doctor-filter-1366x768.png).

---

### BA-09 — Front-Desk Specialty Search Filter (`/front-desk`)

- **Given** a `FRONT_DESK` user navigates to `/front-desk` with 5 daily synthetic appointments and 8 active clinic specialties
- **When** the user inspects `1366×768` and `390×844`, then opens the `Specialty` `SearchableSelect`, types `"Ped"`, and selects `Pediatrics` via `ArrowDown` + `Enter`
- **Then** typing `"Ped"` filters options to matching specialties (`Orthopedics · 0 visits`, `Pediatrics · 2 visits`), selecting `Pediatrics` updates the list to 2 appointments, updates status pill counts to `All 2`, `Waiting 2`, `Checked in 0`, and reveals `Clear filters` without layout overflow
- **Actual Result & Status:** **PASS** — Searchable specialty dropdown, keyboard selection, count updates, and responsive stacking (`1366×768` and `390×844`) all passed with `0` horizontal overflow and no clipped controls.
- **Evidence:** [front-desk-specialty-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-1366x768.png), [front-desk-specialty-390x844.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-390x844.png), [front-desk-specialty-open-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-open-1366x768.png), [front-desk-specialty-filtered-1366x768.png](file:///Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence/screenshots/front-desk-specialty-filtered-1366x768.png).
