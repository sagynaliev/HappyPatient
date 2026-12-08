# Review of docs/final-exam/architecture/ against source

## Verification summary

| Artifact | Status |
|---|---|
| Prisma models | 19 (matches) |
| Prisma enums | 7 (matches) |
| Migration.sql files | 25 (matches) |
| Embedded diagrams vs standalone .mmd | Identical |
| No invented entities/fields/FKs/migration names | Confirmed |
| Background jobs match server.ts | Confirmed (3 timers) |
| /api/internal/jobs calls only 3 jobs | Confirmed (routes.ts:1133-1137) |
| Pricing specificity formula matches pricing.ts | Confirmed |
| Booking/check-in transaction boundaries match routes.ts | Confirmed |
| Async notifications documented correctly | Confirmed |
| Local Docker vs unverified hosted deployment distinguished | Confirmed |
| Mermaid rendering | Unverified (no parser installed) |

## Concrete remaining errors

### 1. 04-data-model.md line 775-777
Claims: "Mermaid parser/render results are recorded below after verification."
Actual: No render results follow; the file ends at that sentence.
Fix: Remove the claim or append actual verification output when a parser is run.

### 2. 03-system-architecture.md line 147
References `visitTime.ts` as a source handler file.
Actual: The import in routes.ts is `import { getWalkInSlotStatus, NO_CHECKIN_GRACE_MS } from './visitTime';` and the file exists at `backend/src/visitTime.ts`. **Verified correct.**

### 3. 03-system-architecture.md line 147
References `appointmentNotifications.ts` as a source handler file.
Actual: The import in routes.ts is `import { formatAlmaty, notifyUser, recordAppointmentNotification } from './appointmentNotifications';` and the file exists at `backend/src/appointmentNotifications.ts`. **Verified correct.**

## Items verified correct (no error)

- **Model/enum/migration counts**: 19 models, 7 enums, 25 migrations — exact match with `schema.prisma` and `prisma/migrations/` directory listing.
- **ER diagram entities/fields**: All 19 model definitions in the ER diagram (both embedded and standalone) match `schema.prisma` scalar fields, directives, and optionality.
- **ER relationships**: All 31 declared `@relation` edges appear exactly once with correct cardinality and `onDelete` annotations; scalar-only identifiers (e.g., `PricingRule.doctorId`, `ExpiredAppointment` fields, `IntegrityRun`) have no invented relations.
- **Enum inventory**: 7 enums with correct values; `SlotStatus` has only `FREE | BOOKED | OCCUPIED`; no `Visit` model exists.
- **Pricing specificity**: Formula `(parts?100:0) + (doctorId?30:categoryId?20:officeId?10:0) + parts` matches `pricing.ts:20`.
- **Booking flow**: `bookingSnapshot` called before conditional `updateMany` (FREE→BOOKED); notification recording is async; check-in uses a Prisma transaction for `updateMany` + `receipt.upsert`; notification is async after transaction. Matches `routes.ts:530-564` and `routes.ts:620-642`.
- **Background jobs**: `server.ts` registers exactly three timers (`releaseUnattendedSlots`, `sendUpcomingReminders`, `retryPendingEmails`) with overlap protection. `/api/internal/jobs` invokes only those three. No integrity checks are scheduled or called from `internal/jobs`.
- **Clock module**: commit `ef77c13` restores Manager controls. `server.ts` calls `installAppClock()` at startup; `/api/time` reports process-local platform clock state; `/api/manager/time` changes the offset/exact time and re-runs relevant jobs. `TIME_CONTROL=off` disables changes. Authentication/reset/request limits remain real-time. Details match `docs/manager-time-control.md`.
- **Docker/Nginx**: `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf` describe local development stack only; hosted Render URLs are noted as unverified.
- **Database CHECK constraints**: `VisitTreatment.quantity BETWEEN 1 AND 30` and `DoctorApplication.documentSize BETWEEN 1 AND 5242880` attributed to migration `20261205090000_manager_onboarding` — correct per migration directory name.
- **Standalone .mmd files**: Each contains only Mermaid source (no Markdown fences or prose).

## Mermaid rendering

No Mermaid CLI (`mmdc`) or parser is available in the environment. Diagram syntax has not been programmatically validated. Rendering remains unverified.

## Conclusion

Apart from the stray claim about Mermaid render output in `04-data-model.md:775-777`, the five documents accurately reflect the inspected source code at commit `1027739402ceb9d98d85d2c0a23445e6a52f7899`. No invented entities, fields, foreign keys, or migration names were found. Embedded and standalone diagrams are identical. Transaction boundaries, async notifications, pricing scoring, and background job behavior match the handlers. Local Docker configuration is clearly distinguished from unverified hosted deployment.