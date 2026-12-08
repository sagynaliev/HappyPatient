# Story Testing and QA Evidence

**Evidence baseline:** commit `1027739`, 7 December 2026. The recorded full run passed 151 frontend and 268 backend tests, including 20 real PostgreSQL cases. This matrix extracts actual test case names from that commit. It does not rerun tests or label every acceptance condition independently covered.

**Reading the results:** each named case below belongs to a file that passed in the baseline run. QA Given/When/Then descriptions state the intended story scenario; the recorded result refers only to the listed automated assertions. End-to-end/manual replay of every complete scenario is not claimed. The P1 usability study is separate: all four role workflows were performed, three situations were assisted and the other performed tasks were independent; no per-story task log was supplied.

## US01

**Given:** An unregistered patient with unique identifiers and valid account details.
**When:** submit registration with consent.
**Then:** one account is created; invalid or duplicate details produce a clear rejection.

**Named test cases and purpose:**
- **component:** [AuthPages.test.tsx: requires explicit consent before registering](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AuthPages.test.tsx#L20).
- **unit/API:** [routes.test.ts: returns a confirmation notification after patient registration](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L488).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun. IIN rules changed in d086815; checksum-era expectations are historical.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US02

**Given:** An existing account and a correct or incorrect password.
**When:** sign in, then exercise recovery and sign-out.
**Then:** valid credentials grant only the account role; repeated incorrect attempts are limited; reset tokens are one-use.

**Named test cases and purpose:**
- **unit/API:** [auth.test.ts: hashes with scrypt, salts every hash and verifies only the right password](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/auth.test.ts#L16).
- **unit/API:** [routes.test.ts: locks sign-in for an account after ten wrong passwords from one address](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1047).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US03

**Given:** A signed-in user viewing their own profile.
**When:** save a supported contact-detail change.
**Then:** only permitted own-profile fields change and invalid/duplicate values are rejected.

**Named test cases and purpose:**
- **component:** [ProfilePage.test.tsx: saves editable contact details through the authenticated profile action](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/ProfilePage.test.tsx#L56).
- **unit/API:** [routes.test.ts: updates only the signed-in user name and phone fields](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L270).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US04

**Given:** A new doctor with a supported qualification file.
**When:** submit the account and document.
**Then:** the application is Pending, privately retrievable by authorized roles and not bookable.

**Named test cases and purpose:**
- **component:** [DoctorRegistrationPage.test.tsx: keeps password constraints when the password is visible](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorRegistrationPage.test.tsx#L36).
- **PostgreSQL integration:** [completion.integration.test.ts: registers one Pending doctor with a private qualification and authenticates it](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L24).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun. IIN rules changed in d086815; checksum-era expectations are historical.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US05

**Given:** A Manager reviewing the current Pending application version.
**When:** reject with a reason, then review a corrected resubmission.
**Then:** the decision and reason persist; repeated or stale decisions do not duplicate effects.

**Named test cases and purpose:**
- **PostgreSQL integration:** [completion.integration.test.ts: persists required rejection feedback and prevents repeated decisions](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L43).
- **PostgreSQL integration:** [completion.integration.test.ts: resubmits the corrected qualification and approves its current version once](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L50).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** The selected evidence is database integration, not a dedicated isolated Manager-review unit test.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US06

**Given:** A directory with approved providers and active practices.
**When:** combine specialty, partial-name and city filters.
**Then:** only matching eligible doctors appear and an empty result is explained.

**Named test cases and purpose:**
- **component:** [DoctorSearch.test.tsx: applies supported drawer filters and removes them as chips](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/DoctorSearch.test.tsx#L228).
- **unit/API:** [routes.test.ts: matches full doctor names, including the displayed doctor title](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L432).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US07

**Given:** A doctor with a saved practice address.
**When:** open the editor, change a room or cancel, then save a supported custom address.
**Then:** saved values prefill; cancel preserves them; a valid saved address is returned to patients.

**Named test cases and purpose:**
- **component:** [DoctorPracticePage.test.tsx: shows a saved hierarchical address before editing and Cancel restores it without saving](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorPracticePage.test.tsx#L104).
- **PostgreSQL integration:** [completion.integration.test.ts: saves a private practice only inside a supported city and shows it to patients](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L57).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US08

**Given:** An approved doctor and future working hours.
**When:** publish or remove eligible free availability.
**Then:** contiguous 30-minute slots are produced without duplicate/started conflicts; booked times are preserved.

**Named test cases and purpose:**
- **unit/API:** [schedule.test.ts: treats entered times as clinic-local (Asia/Almaty, UTC+5) and creates contiguous 30-minute slots](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/schedule.test.ts#L5).
- **PostgreSQL integration:** [completion.integration.test.ts: removes only unused free future availability and preserves booked times](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L62).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US09

**Given:** A patient and the owning doctor viewing the same schedule.
**When:** load role-specific slot details.
**Then:** patients do not receive another patient's identity/reason; authorized staff receive relevant status details.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: allows patients to view statuses without patient details](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L558).
- **component:** [DoctorSchedulePage.test.tsx: shows booked and free slots in one calendar and today's patient list](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorSchedulePage.test.tsx#L24).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US10

**Given:** A priced, free future slot and signed-in patient.
**When:** submit competing booking requests.
**Then:** only one request reserves the slot and its price/place; a competing request receives a conflict.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: lets a patient book a free slot using their authenticated identity](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L592).
- **PostgreSQL integration:** [completion.integration.test.ts: rejects missing prices, then books a priced slot once under simultaneous requests](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L66).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US11

**Given:** An eligible own future booking.
**When:** cancel with a reason or reschedule to a free time of the same doctor.
**Then:** history and notifications are retained; failed rescheduling preserves the original booking.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: cancels a future booked appointment, frees the slot and records a notification](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L140).
- **PostgreSQL integration:** [completion.integration.test.ts: rolls back an unavailable reschedule and moves a valid booking without losing its original charge](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L82).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US12

**Given:** An eligible Booked appointment within its arrival window.
**When:** confirm arrival as the patient or Front Desk.
**Then:** the appointment becomes Occupied; ownership and cutoff restrictions still apply.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: lets a patient confirm their own arrival and blocks other patients](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L117).
- **PostgreSQL integration:** [completion.integration.test.ts: enforces the same 10-minute check-in and release cutoff and reuses a released running slot cleanly](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L88).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US13

**Given:** Front Desk, a new or existing patient and an eligible free time.
**When:** look up by IIN and register/book the selected time.
**Then:** patient duplication is prevented; the appropriate Booked/Occupied state and reference are returned.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: registers a new walk-in patient by IIN and names the doctor in the notification](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L166).
- **component:** [WalkInSlotPicker.test.tsx: lists doctors with free times and selects a doctor and time in one tap](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/WalkInSlotPicker.test.tsx#L27).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US14

**Given:** An unchecked booking exactly at the ten-minute cutoff.
**When:** run competing no-show release workers.
**Then:** the booking is released once with missed history; occupied or already checked-in visits are preserved.

**Named test cases and purpose:**
- **unit/API:** [appointmentLifecycle.test.ts: releases at exactly 10:00 and audits the expired visit](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/appointmentLifecycle.test.ts#L24).
- **PostgreSQL integration:** [sprint4.integration.test.ts: two real transactions expire the same booking only once, preserving occupied and checked-in slots](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L27).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US15

**Given:** An authorized user and a checked-in visit.
**When:** view, generate or retry receipt delivery.
**Then:** one valid receipt/PDF uses persisted visit data; email failure does not undo check-in.

**Named test cases and purpose:**
- **unit/API:** [registrationReceipt.test.ts: is a valid PDF with actual data, Cyrillic names and Almaty check-in time](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/registrationReceipt.test.ts#L17).
- **PostgreSQL integration:** [completion.integration.test.ts: creates one receipt for arrival and shows recoverable email state without undoing check-in](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L96).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US16

**Given:** The treating doctor and an Occupied visit within the correction window.
**When:** create or edit a clinical note.
**Then:** the correct patient/visit is used; outside-window or unauthorized writes are refused.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: only accepts notes until 24 hours after the visit ends](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L24).
- **unit/API:** [medicalHistory.test.ts: lets the author change category, title and text within the note window](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L81).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US17

**Given:** Permitted medical records in several categories.
**When:** apply a category filter and retrieve categorized notes.
**Then:** counts and records respect the patient/visit scope and supported category.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: paginates, counts categories and lists specialties](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L37).
- **PostgreSQL integration:** [sprint4.integration.test.ts: creates and reads a real categorized note and keeps other patients out](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L83).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US18

**Given:** Two patients and a treating doctor with records.
**When:** request list, detail or export as each role.
**Then:** only permitted records are returned and unauthorized individual access is denied.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: policy-checks export and derives the patient from the authenticated session](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L71).
- **PostgreSQL integration:** [completion.integration.test.ts: protects individual clinical records across list/detail/export and preserves edited chronology](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L111).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US19

**Given:** A treating doctor and current plus earlier visit records.
**When:** switch between This visit and Earlier visits.
**Then:** the scopes remain separate and switching does not move or create notes.

**Named test cases and purpose:**
- **unit/API:** [medicalHistory.test.ts: scopes the list and counts to one visit or to everything except it](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/medicalHistory.test.ts#L55).
- **component:** [DoctorVisitPage.test.tsx: shows only this visit's notes and switches to earlier visits](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/DoctorVisitPage.test.tsx#L44).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US20

**Given:** Visit-linked notes with recorded dates and sequence.
**When:** change sort order and attempt a chronology edit/delete.
**Then:** display order follows clinical dates; database chronology guards reject prohibited changes.

**Named test cases and purpose:**
- **component:** [MedicalHistory.test.tsx: switches sort order and expands long notes](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/MedicalHistory.test.tsx#L19).
- **PostgreSQL integration:** [sprint4.integration.test.ts: orders linked history by clinical visit time and the database rejects chronology edits/deletes](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L38).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US21

**Given:** A Manager and effective-dated consultation rules.
**When:** set a doctor/specialty/type fee and resolve competing rules.
**Then:** the most specific effective rule applies; saved booking charges remain unchanged.

**Named test cases and purpose:**
- **unit/API:** [pricing.test.ts: uses most specific rule then latest effective date](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/pricing.test.ts#L3).
- **component:** [AdminOperationsPage.test.tsx: saves a searched doctor and places the success message beside its price](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L18).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 needed assistance locating Manager Pricing; completion of every price-rule action is not separately logged.

## US22

**Given:** A Manager and treatment catalog entry.
**When:** enter service code/name/specialty or deactivate a rule.
**Then:** the catalog preserves supported fields and versions; failed changes retain clear feedback.

**Named test cases and purpose:**
- **component:** [AdminOperationsPage.test.tsx: collects treatment name code and applicable specialty](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L12).
- **component:** [AdminOperationsPage.test.tsx: keeps a failed deactivation and its error inside the same dialog](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L44).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 needed assistance locating Manager Pricing; completion of every price-rule action is not separately logged.

## US23

**Given:** A treating doctor, eligible visit and priced treatment.
**When:** add an allowed positive treatment quantity.
**Then:** quantity and fixed unit/line amounts persist; later deactivation does not rewrite the charge.

**Named test cases and purpose:**
- **component:** [VisitTreatments.test.tsx: adds treatments from a searchable list with quantities, groups the doctor's specialty first, and removes them](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/VisitTreatments.test.tsx#L25).
- **PostgreSQL integration:** [completion.integration.test.ts: records an exact positive treatment quantity and protects price totals after deactivation](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L104).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US24

**Given:** A patient visit with consultation and treatment lines.
**When:** open itemized visit costs.
**Then:** the total uses saved charges and quantity; valid zero differs from missing price and Parking is excluded.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: shows treatments as lines in the patient price breakdown and in the total](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1137).
- **unit/API:** [pricing.test.ts: preserves a valid zero price and uses a fallback only when no rule exists and reports rule ids](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/pricing.test.ts#L3).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US25

**Given:** An active future booking within a reminder window.
**When:** run repeated or concurrent reminder workers.
**Then:** the same booking/window is recorded once; obsolete or cancelled reminders are not delivered.

**Named test cases and purpose:**
- **unit/API:** [appointmentLifecycleReminder.test.ts: does not duplicate the same booking window on repeated job runs](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/appointmentLifecycleReminder.test.ts#L41).
- **PostgreSQL integration:** [sprint4.integration.test.ts: sends a booking-window reminder once under concurrent database workers](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L53).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US26

**Given:** A Manager opening operational clinic views.
**When:** load the dashboard and follow an appointment link.
**Then:** operational status data are shown without medical-note content; a dedicated dashboard scenario remains a coverage gap.

**Named test cases and purpose:**
- **unit/API:** [routes.test.ts: uses the same Booked / Checked in wording as the doctor screens](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1024).
- **PostgreSQL integration:** [completion.integration.test.ts: keeps Manager views operational and supports combined doctor and date filters](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L120).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** No dedicated AdminDashboard component test exists in the baseline; related operational tests are partial evidence.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US27

**Given:** A Manager and appointments on different dates/doctors.
**When:** combine date and doctor filters.
**Then:** only matching operational appointments appear without clinical-note disclosure.

**Named test cases and purpose:**
- **component:** [AdminAppointmentsPage.test.tsx: shows aligned appointment filters and applies the searchable doctor filter](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminAppointmentsPage.test.tsx#L12).
- **PostgreSQL integration:** [completion.integration.test.ts: keeps Manager views operational and supports combined doctor and date filters](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/completion.integration.test.ts#L120).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US28

**Given:** A Manager browsing the patient/doctor directory.
**When:** search and inspect account and verification information.
**Then:** permitted directory details are clear and no technical role editor or clinical notes are exposed.

**Named test cases and purpose:**
- **component:** [AdminUsersPage.test.tsx: labels internal walk-in email placeholders and stacks doctor specialty with verification](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminUsersPage.test.tsx#L14).
- **unit/API:** [routes.test.ts: does not expose a technical role editor to Managers](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/routes.test.ts#L1055).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.

## US29

**Given:** A Manager and a city/clinic/floor/office hierarchy.
**When:** rename or deactivate a reference and assign a doctor location.
**Then:** valid changes are audited; inactive references disappear from choices while history is preserved.

**Named test cases and purpose:**
- **component:** [ReferenceLocations.test.tsx: confirms a location rename in its own hierarchy column](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/components/ReferenceLocations.test.tsx#L45).
- **PostgreSQL integration:** [sprint4.integration.test.ts: manages reference hierarchy, audits changes and removes inactive references from doctor search](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/sprint4.integration.test.ts#L61).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 needed assistance changing a doctor practice location as Manager.

## US30

**Given:** A Manager and a defined Asia/Almaty reporting period.
**When:** request utilization/no-show/workload statistics.
**Then:** cancellations are excluded appropriately; a zero denominator is explained and totals contain no patient identifiers.

**Named test cases and purpose:**
- **component:** [AdminOperationsPage.test.tsx: shows an honest empty denominator and correct Almaty date boundaries](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/frontend/src/pages/AdminOperationsPage.test.tsx#L14).
- **unit/API:** [adminOperations.test.ts: calculates utilization, working-day average, first-time and returning patient totals without patient identifiers](https://github.com/sagynaliev/HappyPatient/blob/1027739402ceb9d98d85d2c0a23445e6a52f7899/backend/src/adminOperations.test.ts#L29).

**Recorded result:** The named automated cases passed in the recorded baseline; the complete manual QA scenario was not separately logged.
**Coverage limit:** Assertions cover the named paths, not every acceptance condition or a hosted rerun.
**Human observation:** P1 performed the relevant role workflow; this story has no individual timed outcome log.
