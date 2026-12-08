# Manager time control

Open **Manager → Demo time** (`/manager/time`). Only an authenticated Manager can change platform time. Patient, Doctor and Front Desk requests are denied by the API as well as the route guard.

## Controls

- Move forward by 10/30 minutes, 1/2 hours or 1 day, or backwards by 1 hour.
- Set an exact date/time in Asia/Almaty (UTC+5).
- Reset to real time. The offset is limited to 366 days either side of real time.
- Read the platform time, real time and active shift. A contextual result appears next to the action used.

The backend uses the existing `TIME_CONTROL` switch: unset or `on` enables the classroom feature; `TIME_CONTROL=off` disables changes and returns real time. An existing hosted `off` setting must be changed separately for the controls to work there.

The offset is process-local and resets when the API restarts or is redeployed. It is shared by users of that API instance, not isolated per Manager. Refresh other already-open pages after changing time. Several independent API instances would require a shared clock store; this implementation does not provide one.

## Effects

The server installs the platform clock at startup. Business rules use shifted time, including scheduling, booking/check-in eligibility, missed-visit release, reminders and medical-note windows. On a Manager change, the API immediately runs missed-visit release, reminder processing and pending email retries. Existing background timers continue to run.

Resetting time does not undo bookings already released, recorded reminders, delivered messages or medical records. Use dedicated assessment records when demonstrating these effects. Printed dates in existing booking snapshots are preserved.

JWT issue/expiry checks, password-reset validity/cooldown and request limits continue to use real time. Moving the platform clock must not sign users out or revive an expired token.

If a background operation fails after the clock changed, the API returns the actual new time with a warning. A failed operation's count is unknown (`null`), not a claimed zero. A processed reminder is not proof of arrival in an external mailbox.

## API

- `GET /api/time`: uncached `now`, `realNow`, `offsetMs`, `offsetMinutes`, `enabled`.
- `POST /api/manager/time`: exactly one of `{ "offsetMinutes": 10 }` or `{ "at": "2026-12-09T10:00:00+05:00" }`.
- Overlapping Manager changes are rejected while the previous change is processing.

## Verification

Regression coverage is in `backend/src/clock.test.ts`, `backend/src/managerTime.test.ts`, `frontend/src/lib/appClock.test.ts` and `frontend/src/pages/AdminTimePage.test.tsx`, plus navigation coverage. It checks role restrictions, forward/backwards/reset/exact time, disabled mode, invalid input, real-time authentication/reset checks and failure feedback.

Local Chromium checks used intercepted synthetic API responses at 1366×768 and 390×844. They verified controls, UTC+5 input, reset, contextual feedback visibility, disabled mode and no page-level horizontal overflow. These browser checks did not change a live database and are not hosted-deployment or human-usability evidence. Database acceptance cases require a separately configured disposable database.
