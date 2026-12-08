# 03 — System Architecture

## Baseline and evidence limits

Inspected 2026-12-07 (Asia/Almaty), branch `sprint4-6-and-cleanup`, commit `1027739402ceb9d98d85d2c0a23445e6a52f7899`. This document describes the current source. It does not certify a deployed build, an applied database migration, a running external scheduler, live provider delivery, or current test results. Existing staged submissions and application files are outside this documentation change.

## System boundaries and container diagram

HappyPatient has a browser SPA, a monolithic Express API, and PostgreSQL persistence. Resend provides email delivery and Groq supports the optional patient assistant. The browser is responsible for presentation; the API enforces access rules and coordinates database operations. Background workers run within the API process.

```mermaid
flowchart TB
    subgraph client[Browser]
        SPA["React 19 SPA<br/>React Router, TypeScript, CSS"]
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
    SPA -->|"REST /api, Bearer JWT for protected routes"| HTTP
    ORM -->|SQL| PG
    Email --> Resend
    AI -->|HTTPS| Groq
    AI -->|Read and propose tools| ORM
    Scheduler -.->|"Authenticated POST /api/internal/jobs"| HTTP
```

Solid arrows show implemented communication paths. The dashed scheduler arrow describes a supported deployment integration; configuration of a production caller remains unverified. Nested boxes are execution boundaries, not separate microservices. The independent diagram is [03-system-architecture.mmd](03-system-architecture.mmd).

| Boundary | Responsibilities | Source |
|---|---|---|
| Browser SPA | Role-specific routes, forms, search, booking, Profile tabs, schedule and record views; React 19, Router 7, TypeScript and CSS | [frontend/src/main.tsx](../../../frontend/src/main.tsx#L1), [frontend/package.json](../../../frontend/package.json#L1) |
| API process | Express routing, JWT middleware, role checks, validation, business rules and three workers | [backend/src/app.ts](../../../backend/src/app.ts#L1), [backend/src/server.ts](../../../backend/src/server.ts#L1) |
| Persistence | Prisma Client against PostgreSQL; database constraints and triggers supplied by migrations | [backend/prisma/schema.prisma](../../../backend/prisma/schema.prisma#L1), [backend/src/prisma.ts](../../../backend/src/prisma.ts#L1) |
| Providers | Resend email and optional Groq assistant API | [backend/src/emailDelivery.ts](../../../backend/src/emailDelivery.ts#L1), [backend/src/assistant.ts](../../../backend/src/assistant.ts#L1) |

## Application components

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

Public search/authentication routes coexist with protected patient, doctor, Manager and Front Desk operations. Frontend guards support navigation; server middleware and route-specific ownership checks enforce authorization. Sources: [frontend/src/components/RouteGuards.tsx](../../../frontend/src/components/RouteGuards.tsx#L1), [backend/src/middleware.ts](../../../backend/src/middleware.ts#L1), [backend/src/routes.ts](../../../backend/src/routes.ts#L1), [backend/src/doctorApplications.ts](../../../backend/src/doctorApplications.ts#L1), [backend/src/medicalHistory.ts](../../../backend/src/medicalHistory.ts#L1).

### Identity and authorization

The actual role enum is `PATIENT`, `DOCTOR`, `MANAGER`, `FRONT_DESK`. Prisma maps `MANAGER` to stored `ADMIN`; token verification normalizes legacy `ADMIN` roles. The login flow verifies password hashes and issues signed JWTs; protected requests send `Authorization: Bearer ...`. Current hashes use Node crypto scrypt with a random salt; legacy bcrypt verification and upgrade are supported. Doctor scheduling can additionally require approved status. These are implemented controls, not evidence of a completed security audit. Sources: [backend/src/auth.ts](../../../backend/src/auth.ts#L1), [backend/src/middleware.ts](../../../backend/src/middleware.ts#L1), [backend/src/routes.ts](../../../backend/src/routes.ts#L50).

Medical-history policy permits a patient to read their own history and a doctor with an `OCCUPIED` or future `BOOKED` relationship to the patient. Manager and Front Desk roles do not gain access through that policy. `OCCUPIED` represents checked-in visits, including completed visits; there is no separate Visit table or COMPLETED SlotStatus. Source: [backend/src/medicalHistoryPolicy.ts](../../../backend/src/medicalHistoryPolicy.ts#L1).

## Booking, check-in and historical snapshots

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

The conditional FREE-to-BOOKED update protects a slot against concurrent booking. Pricing resolution and snapshot preparation precede that update; the entire booking handler is not one database transaction. Check-in updates and receipt upsert do share a transaction. Notification recording is initiated asynchronously, so response order must not be interpreted as guaranteed email delivery. The separate sequence is [03-booking-flow.mmd](03-booking-flow.mmd).

Source handlers: [backend/src/routes.ts](../../../backend/src/routes.ts#L530), [backend/src/routes.ts](../../../backend/src/routes.ts#L620), [backend/src/bookingSnapshot.ts](../../../backend/src/bookingSnapshot.ts#L1), [backend/src/appointmentNotifications.ts](../../../backend/src/appointmentNotifications.ts#L1), [backend/src/visitTime.ts](../../../backend/src/visitTime.ts#L1).

Rescheduling conditionally takes a future free slot, frees the old booking and records its cancellation within one transaction. Original bookedAt, consultation price/rule and place are transferred. Cancellation/expiry records retain historical place snapshots; later doctor-address changes do not rewrite a recorded snapshot. Source: [backend/src/routes.ts](../../../backend/src/routes.ts#L589), [backend/src/appointmentLifecycle.ts](../../../backend/src/appointmentLifecycle.ts#L1).

### Search eligibility and pricing

Public search filters approved doctors by active category and eligible location, with optional text/category/city/office/availability/time-of-day criteria. It returns a doctor collection with current display prices and at most one next free slot per doctor. Client pagination must not be confused with API eligibility. The project owner confirmed that all 300 doctors now appear; this task did not independently recontact the hosted API or verify the deployed dataset/build. Source: [backend/src/routes.ts](../../../backend/src/routes.ts#L219).

Pricing filters applicable kind, dates, consultation-type parts and optional scope identifiers, then sorts by:

```text
(nonempty consultation type ? 100 : 0)
+ (doctor scope ? 30 : category scope ? 20 : office scope ? 10 : 0)
+ number of consultation-type parts
```

Thus presence of a type outranks no type; doctor/category/office scope outranks the extra single point from a second type part. Latest effectiveFrom breaks equal scores. Callers load active rules. The booking call does not pass an officeId argument to resolvePricingRule, so the generic resolver's office support is not evidence that office-scoped consultation rules participate in that call. Sources: [backend/src/pricing.ts](../../../backend/src/pricing.ts#L18), [backend/src/bookingSnapshot.ts](../../../backend/src/bookingSnapshot.ts#L1).

## Background work, providers and inactive modules

`server.ts` registers exactly three recurring workers: releaseUnattendedSlots, sendUpcomingReminders and retryPendingEmails. The helper runs each immediately and on an interval while skipping an overlapping invocation within that timer. This is process-local protection, not a distributed queue. Default release/reminder/retry intervals are 60 seconds. No-show release uses the 10-minute grace period; configured reminder windows default to 24 and 2 hours. Notification delivery state, attempts and retry leases live in PostgreSQL. Sources: [backend/src/server.ts](../../../backend/src/server.ts#L1), [backend/src/config.ts](../../../backend/src/config.ts#L1), [backend/src/appointmentLifecycle.ts](../../../backend/src/appointmentLifecycle.ts#L1), [backend/src/emailDelivery.ts](../../../backend/src/emailDelivery.ts#L1).

`POST /api/internal/jobs` checks a bearer JOBS_SECRET and invokes those three jobs. It does not run integrity checks. `runAndStoreIntegrity` and `runDailyIntegrityIfDue` exist in adminOperations.ts, but no runtime caller was found in the inspected backend source. `IntegrityRun` is a standalone results model, not evidence of a running schedule. Sources: [backend/src/routes.ts](../../../backend/src/routes.ts#L1133), [backend/src/adminOperations.ts](../../../backend/src/adminOperations.ts#L1).

Commit `ef77c13` (2026-12-08) restored Manager platform-time controls. `server.ts` calls `installAppClock()` at startup, and `/api/time` reports the process-local shifted state. `/api/manager/time` changes an offset or exact Asia/Almaty time, immediately runs missed-visit/reminder/email processing, and rejects overlapping changes. `TIME_CONTROL=off` disables changes and reports real time; unset or `on` enables the classroom feature. JWT/auth/reset validity and request limits use real time, while scheduling, visit, reminder and medical-note business rules use platform time. The offset resets on restart/redeploy and is not shared across independent API instances. Source: [backend/src/clock.ts](../../../backend/src/clock.ts#L1), [backend/src/server.ts](../../../backend/src/server.ts#L1), [backend/src/routes.ts](../../../backend/src/routes.ts#L1137), [docs/manager-time-control.md](../../manager-time-control.md).

The optional assistant requires patient authentication and a configured Groq key to serve model responses. Its daily limiter runs before the missing-key check. It can propose a booking for confirmation; it does not automatically execute a booking. Provider quotas, actual model availability and inbox delivery were not verified. Source: [backend/src/assistant.ts](../../../backend/src/assistant.ts#L1).

## Deployment configuration

The checked-in Docker Compose stack defines separate postgres, backend and frontend services. PostgreSQL uses the 16-alpine image. Both application Dockerfiles build from node:22-alpine with npm install. The backend generates Prisma Client and compiles source; its start script applies migrations before starting dist/server.js. The frontend builds Vite assets and serves them with nginx:1.27-alpine. These are repository configuration facts, not a verified hosted topology. Sources: [docker-compose.yml](../../../docker-compose.yml#L1), [backend/Dockerfile](../../../backend/Dockerfile#L1), [backend/package.json](../../../backend/package.json#L1), [frontend/Dockerfile](../../../frontend/Dockerfile#L1).

The frontend Nginx configuration proxies `/api/` to `http://backend:4000/api/` and uses `try_files $uri $uri/ /index.html` for SPA routes. This is the local Docker Compose configuration only. The Vite development server instead proxies `/api` to localhost:4000. The Vite build also copies index.html to 404.html as a static-host fallback. Sources: [frontend/nginx.conf](../../../frontend/nginx.conf#L1), [frontend/vite.config.ts](../../../frontend/vite.config.ts#L1).

Project documents name `https://happypatient-f.onrender.com` and `https://happypatient.onrender.com/api`. Neither deployment was contacted in this repair. Sleeping hosts pause process timers; an external job caller is a proposed operational integration until independently demonstrated. See [repository evidence](../evidence/00-project-facts.md).

## Limits and validation

- No message broker or separate worker service is established by the inspected source.
- Neither an active demo clock nor an automatic daily integrity job is established by current call sites.
- Parking remains in legacy schema/code; README excludes it from the active product scope. This document does not approve new scope.
- Database migrations, scheduler configuration and provider delivery remain unverified in deployed environments.
- Validation for this documentation repair is recorded at the end of [04-data-model.md](04-data-model.md). No application tests, builds or database commands were run.