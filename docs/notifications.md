# Notifications and receipts

Appointment booking confirmation reserves a time; arrival confirmation means the patient has checked in. They have different subjects, text and status labels. A registration receipt is issued only after successful check-in and is not a payment receipt.

## Configuration

Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `FRONTEND_URL` on the API. With no provider key, messages are recorded in-app. Use a sender authorized by the provider for the intended recipients. The development sender has recipient restrictions; tests use a mocked provider.

The API runs release, reminder and delivery workers every configured interval. On a sleeping free host, configure an external scheduler to call `POST /api/internal/jobs` with `Authorization: Bearer <JOBS_SECRET>`. Use a random secret of at least 24 characters, never a frontend variable. An unauthenticated call is refused. No end-user screen exposes these operations.

## Delivery and recovery

A persisted notification contains its retry payload, attempt count, next attempt time and a two-minute worker lease. A worker conditionally claims it before contacting the provider. Transient failures retain a generic failure message and retry with backoff, up to eight automatic attempts. Retries reuse the same provider idempotency key. Notification API responses exclude payloads and provider details.

`DELIVERED` means the provider accepted the request. It does not prove that the destination inbox received it. The receipt screen says this explicitly. A patient or permitted Front Desk/Manager can retry a failed/not-sent receipt email; the existing receipt and check-in remain intact. A delivered receipt is not automatically sent again.

Reminder identity includes the booking version and window. The 24-hour and 2-hour reminders are separate messages. A short-notice booking gets the applicable last window, without replaying the missed larger window. Before sending, delivery checks that the slot is still booked for the same patient/version and has not started. Cancellation, arrival and rescheduling make an old reminder obsolete.

Reminder claim and delivery payload are saved in the same database transaction. Missed-visit release also records a recoverable delivery payload with its history item. A restart can resume queued work. Ordinary appointment notifications are created after the business transaction; once persisted they use the same retry worker. Delivery errors never undo a booking or arrival.

## Receipt access

A receipt is unique per checked-in slot. Patient access is limited to its owner; Front Desk/Manager have operational receipt access. Downloads and prints use the saved visit identifiers and check-in time. The backend emails an A4 PDF; the browser also supports a thermal-format registration receipt. Neither is a fiscal/payment document.

Check-in is valid from 30 minutes before the visit until strictly before start + 10 minutes. Repeated check-in returns a conflict and does not create another receipt.

## Verification

`appointmentNotifications.test.ts` checks branded subjects, valid PDF attachment, recipient keys and failures. `emailDelivery.test.ts` checks concurrent claims, stable retry keys, failed delivery recovery and obsolete reminders. Database acceptance checks concurrent reminder workers, no-show release, receipt ownership and clinical record access. No real email is sent by acceptance tests.
