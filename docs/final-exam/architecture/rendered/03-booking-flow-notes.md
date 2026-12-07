# Booking Flow Diagram — Rendered Source and Omitted Notes

## Rendered Source File
`docs/final-exam/architecture/rendered/03-booking-flow-rendered.mmd`

This is the exact Mermaid source that successfully rendered to SVG/PNG. It was derived from `docs/final-exam/architecture/03-booking-flow.mmd` by removing all `Note` statements that triggered a mermaid parser error.

## Omitted Notes and Their Explanations

The following `Note` statements were present in the original source but omitted from the rendered version due to a parser error. Their explanations are preserved here for documentation completeness.

| Location in Sequence | Original Note | Explanation |
|---|---|---|
| Line 15 (after booking POST) | `Note over UI,API: Body contains visitPurpose and channel. Patient JWT required.` | Documents the request body structure and authentication requirement for the booking endpoint. |
| Line 32 (after successful booking) | `Note over N,E: Delivery may interleave with response; persisted state supports retry.` | Explains that email delivery (via Resend) is asynchronous and may complete after the HTTP response; the `Notification` table persists delivery state for retry. |
| Line 40 (check-in request) | `Note over UI,API: Patient, Front Desk or Manager; patients limited to their own booking.` | Documents the authorization matrix for check-in: patients can only check in their own appointments; Front Desk and Manager can check in any. |
| Line 43 (time window) | `Note over API: Opens 30 minutes before start; closes at start plus 10 minutes.` | Specifies the check-in time window: opens 30 min before appointment start, closes 10 min after start (the `NO_CHECKIN_GRACE_MS` constant). |
| Line 48 (transaction block) | `Note over API,DB: One Prisma transaction` | Indicates that the check-in `updateMany` and `receipt.upsert` execute within a single Prisma transaction for atomicity. |

## Parser Error Description

**Observed error (mermaid-cli 11.4.0 and 12.2.0):**
When a `Note over X, Y:` statement is followed by an arrow originating from participant X or Y (e.g., `N->>DB:`), the parser emits:
```
Expecting '()', 'SOLID_OPEN_ARROW', ... got 'NEWLINE'
```
at the arrow line. The error occurs at the arrow immediately following the `Note over` with multiple participants, suggesting a state reset issue in the sequence diagram parser.

**Workaround applied:**
All `Note over` and `Note right of` statements were removed from the rendered source. The sequence logic (participants, arrows, `alt`/`else` blocks, `rect` transaction block) is fully preserved.

**Note:** This is an observed parsing failure in the specific tool versions used. No authoritative bug report was consulted; the description is based on empirical testing only.