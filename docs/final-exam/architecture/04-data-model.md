# 04 — Data Modeling

## Baseline and notation

Inspected 2026-12-07 (Asia/Almaty), commit `1027739402ceb9d98d85d2c0a23445e6a52f7899`. The actual source contains **19 Prisma models, 7 Prisma enums and 25 migration.sql files**. The model and attribute inventories below are derived from schema.prisma; migration files supplement constraints absent from Prisma notation. Presence in source is not proof of application to a deployed database.

Source: [backend/prisma/schema.prisma](../../../backend/prisma/schema.prisma#L1).

## Entity-relationship diagram

```mermaid
%% Generated from backend/prisma/schema.prisma; baseline 1027739402ceb9d98d85d2c0a23445e6a52f7899
erDiagram
    User {
        string id PK
        string email UK
        string passwordHash
        string firstName
        string lastName
        string phone UK "nullable"
        string iin UK "nullable"
        Role role
        datetime createdAt
        datetime updatedAt
    }
    Doctor {
        string id PK
        string userId FK, UK
        string categoryId FK
        string office "nullable"
        string city "nullable"
        string locationId FK "nullable"
        string clinicName "nullable"
        string streetAddress "nullable"
        string officeNumber "nullable"
        int consultationFee "nullable"
        DoctorVerificationStatus verificationStatus
        datetime createdAt
        datetime updatedAt
    }
    DoctorApplication {
        string id PK
        string doctorId FK, UK
        string documentName
        string documentType
        bytes documentBytes
        int documentSize
        string documentHash
        datetime submittedAt
        datetime reviewedAt "nullable"
        string reviewerId FK "nullable"
        string rejectionReason "nullable"
        int version
    }
    Category {
        string id PK
        string name UK
        datetime createdAt
        boolean active
    }
    ResetToken {
        string id PK
        string userId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt "nullable"
        datetime createdAt
    }
    ScheduleSlot {
        string id PK
        string doctorId FK
        string patientId FK "nullable"
        datetime startAt
        datetime endAt
        SlotStatus status
        string visitPurpose "nullable"
        string consultationType "nullable"
        datetime bookedAt "nullable"
        int consultationPriceKzt "nullable"
        string consultationRuleId "nullable"
        json place "nullable"
        datetime checkedInAt "nullable"
        string checkedInById FK "nullable"
        datetime createdAt
        datetime updatedAt
    }
    Notification {
        string id PK
        string eventKey UK
        string userId FK
        string slotId FK "nullable"
        string type
        string channel
        string status
        string subject
        string message
        string error "nullable"
        datetime createdAt
        datetime deliveredAt "nullable"
        datetime readAt "nullable"
        json deliveryPayload "nullable"
        int attempts
        datetime nextAttemptAt "nullable"
        datetime lockedUntil "nullable"
    }
    Receipt {
        string id PK
        string slotId FK, UK
        string patientId FK
        string reference UK
        string status
        datetime createdAt
        datetime printedAt "nullable"
    }
    CancelledAppointment {
        string id PK
        string slotId FK "nullable"
        string patientId FK
        string doctorId FK
        datetime startAt
        datetime endAt
        string visitPurpose "nullable"
        string reason
        string cancelledById FK "nullable"
        Role cancelledByRole
        json place "nullable"
        datetime createdAt
    }
    ExpiredAppointment {
        string id PK
        string appointmentId
        string slotId
        string doctorId
        string patientId "nullable"
        datetime startAt
        datetime endAt
        datetime bookingVersion
        string status
        string reason
        json place "nullable"
        datetime createdAt
    }
    MedicalEntry {
        string id PK
        string patientId FK
        string doctorId FK
        string appointmentId FK "nullable"
        MedicalEntryCategory category
        string title
        string body
        json results "nullable"
        datetime createdAt
        datetime updatedAt
        int patientSequence
    }
    PricingRule {
        string id PK
        PricingKind kind
        string doctorId "nullable"
        string categoryId FK "nullable"
        string consultationType "nullable"
        string serviceCode "nullable"
        string officeId FK "nullable"
        string scopeKey
        string serviceName "nullable"
        int amountKzt
        int ratePerHourKzt "nullable"
        int freeMinutes
        ParkingRounding rounding
        int dailyCapKzt "nullable"
        datetime effectiveFrom
        datetime effectiveTo "nullable"
        boolean active
        string createdById FK "nullable"
        datetime createdAt
        string versionOfId FK "nullable"
    }
    PricingRuleAudit {
        string id PK
        string ruleId FK
        string actorId FK "nullable"
        string action
        json oldValue "nullable"
        json newValue "nullable"
        datetime createdAt
    }
    HistoryAccessAudit {
        string id PK
        string actorId FK "nullable"
        Role actorRole "nullable"
        string targetPatientId
        string endpoint
        string outcome
        datetime createdAt
    }
    ReminderSent {
        string id PK
        string appointmentId FK
        datetime bookingVersion
        string kind
        datetime sentAt
    }
    Location {
        string id PK
        string name
        LocationKind kind
        string parentId FK "nullable"
        boolean active
        datetime createdAt
    }
    ReferenceDataAudit {
        string id PK
        string actorId FK "nullable"
        string entity
        string entityId
        string action
        json oldValue "nullable"
        json newValue "nullable"
        datetime createdAt
    }
    IntegrityRun {
        string id PK
        datetime startedAt
        datetime finishedAt "nullable"
        string status
        json results "nullable"
    }
    VisitTreatment {
        string id PK
        string slotId FK
        string serviceCode "nullable"
        string serviceName
        int amountKzt
        int quantity
        int unitPriceKzt "nullable"
        string ruleId "nullable"
        string addedById "nullable"
        datetime createdAt
    }
    User ||..o| Doctor : "Doctor.userId"
    Category ||..o{ Doctor : "Doctor.categoryId"
    Location |o..o{ Doctor : "Doctor.locationId"
    Doctor ||..o| DoctorApplication : "DoctorApplication.doctorId"
    User |o..o{ DoctorApplication : "DoctorApplication.reviewerId"
    User ||..o{ ResetToken : "ResetToken.userId"
    Doctor ||..o{ ScheduleSlot : "ScheduleSlot.doctorId"
    User |o..o{ ScheduleSlot : "ScheduleSlot.patientId"
    User |o..o{ ScheduleSlot : "ScheduleSlot.checkedInById"
    User ||..o{ Notification : "Notification.userId"
    ScheduleSlot |o..o{ Notification : "Notification.slotId"
    ScheduleSlot ||..o| Receipt : "Receipt.slotId"
    User ||..o{ Receipt : "Receipt.patientId"
    ScheduleSlot |o..o{ CancelledAppointment : "CancelledAppointment.slotId"
    User ||..o{ CancelledAppointment : "CancelledAppointment.patientId"
    Doctor ||..o{ CancelledAppointment : "CancelledAppointment.doctorId"
    User |o..o{ CancelledAppointment : "CancelledAppointment.cancelledById"
    User ||..o{ MedicalEntry : "MedicalEntry.patientId"
    Doctor ||..o{ MedicalEntry : "MedicalEntry.doctorId"
    ScheduleSlot |o..o{ MedicalEntry : "MedicalEntry.appointmentId"
    Category |o..o{ PricingRule : "PricingRule.categoryId"
    User |o..o{ PricingRule : "PricingRule.createdById"
    Location |o..o{ PricingRule : "PricingRule.officeId"
    PricingRule |o..o{ PricingRule : "PricingRule.versionOfId"
    PricingRule ||..o{ PricingRuleAudit : "PricingRuleAudit.ruleId"
    User |o..o{ PricingRuleAudit : "PricingRuleAudit.actorId"
    User |o..o{ HistoryAccessAudit : "HistoryAccessAudit.actorId"
    ScheduleSlot ||..o{ ReminderSent : "ReminderSent.appointmentId"
    Location |o..o{ Location : "Location.parentId"
    User |o..o{ ReferenceDataAudit : "ReferenceDataAudit.actorId"
    ScheduleSlot ||..o{ VisitTreatment : "VisitTreatment.slotId"
```

The standalone [04-data-model.mmd](04-data-model.mmd) contains only Mermaid source. There is one edge per declared owning relation. Distinct patient, reviewer and check-in-actor relations remain separate. Dashed lines are non-identifying relations: child records have their own primary IDs. `||` means exactly one, `o|` on the right / `|o` on the left means zero or one, and `o{` means zero or more. A required FK means a child requires a parent, not that every parent must have a child. Nullable scalar attributes are labeled nullable.

PK/FK/UK label single-field primary, declared foreign and unique keys. Composite and expression-based indexes are documented separately. Enum names are attribute types, not additional database tables.

## Enum inventory

| Enum | Values and storage mapping |
|---|---|
| `Role` | `PATIENT`; `DOCTOR`; `MANAGER @map("ADMIN")`; `FRONT_DESK` |
| `SlotStatus` | `FREE`; `BOOKED`; `OCCUPIED` |
| `DoctorVerificationStatus` | `PENDING`; `APPROVED`; `REJECTED` |
| `MedicalEntryCategory` | `test`; `anamnesis`; `conclusion` |
| `PricingKind` | `visit`; `treatment`; `parking` |
| `ParkingRounding` | `per_started_hour`; `per_minute` |
| `LocationKind` | `city`; `clinic`; `floor`; `office` |

Channel, visit kind and notification status/type strings are not separate Prisma enums in this schema. In particular, SlotStatus contains only FREE, BOOKED and OCCUPIED. Completed visits are represented through occupied slots and time, not a Visit table.

## Model inventory and attributes

| Model | Purpose | Source |
|---|---|---|
| `User` | Identity, authentication fields and role. | [User](../../../backend/prisma/schema.prisma#L23) |
| `Doctor` | Doctor specialty, approval and current practice fields. | [Doctor](../../../backend/prisma/schema.prisma#L51) |
| `DoctorApplication` | Qualification document and versioned Manager review. | [DoctorApplication](../../../backend/prisma/schema.prisma#L81) |
| `Category` | Doctor specialty catalog. | [Category](../../../backend/prisma/schema.prisma#L98) |
| `ResetToken` | Hashed recovery credentials with expiry/use state. | [ResetToken](../../../backend/prisma/schema.prisma#L108) |
| `ScheduleSlot` | Availability and reusable booked/checked-in appointment state. | [ScheduleSlot](../../../backend/prisma/schema.prisma#L122) |
| `Notification` | In-app/email notice content and persisted delivery state. | [Notification](../../../backend/prisma/schema.prisma#L157) |
| `Receipt` | Unique check-in receipt for a slot. | [Receipt](../../../backend/prisma/schema.prisma#L185) |
| `CancelledAppointment` | Historical cancelled-visit snapshot. | [CancelledAppointment](../../../backend/prisma/schema.prisma#L200) |
| `ExpiredAppointment` | Historical released-visit snapshot with scalar identifiers. | [ExpiredAppointment](../../../backend/prisma/schema.prisma#L225) |
| `MedicalEntry` | Clinical note, structured results and patient chronology. | [MedicalEntry](../../../backend/prisma/schema.prisma#L247) |
| `PricingRule` | Versioned, scoped consultation/treatment pricing; legacy parking fields. | [PricingRule](../../../backend/prisma/schema.prisma#L278) |
| `PricingRuleAudit` | Pricing-change audit. | [PricingRuleAudit](../../../backend/prisma/schema.prisma#L308) |
| `HistoryAccessAudit` | Clinical-history access audit without note content. | [HistoryAccessAudit](../../../backend/prisma/schema.prisma#L320) |
| `ReminderSent` | Per-booking-version reminder deduplication. | [ReminderSent](../../../backend/prisma/schema.prisma#L331) |
| `Location` | City/clinic/floor/office tree. | [Location](../../../backend/prisma/schema.prisma#L347) |
| `ReferenceDataAudit` | Reference-data changes. | [ReferenceDataAudit](../../../backend/prisma/schema.prisma#L361) |
| `IntegrityRun` | Standalone stored integrity-check results. | [IntegrityRun](../../../backend/prisma/schema.prisma#L373) |
| `VisitTreatment` | Treatment charge line on a ScheduleSlot, with quantity and recorded price. | [VisitTreatment](../../../backend/prisma/schema.prisma#L382) |

### User

Identity, authentication fields and role.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `email` | `String` | `@unique` |
| `passwordHash` | `String` | — |
| `firstName` | `String` | — |
| `lastName` | `String` | — |
| `phone` | `String?` | `@unique` |
| `iin` | `String?` | `@unique` |
| `role` | `Role` | `@default(PATIENT)` |
| `createdAt` | `DateTime` | `@default(now())` |
| `updatedAt` | `DateTime` | `@updatedAt` |

### Doctor

Doctor specialty, approval and current practice fields.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `userId` | `String` | `@unique` |
| `categoryId` | `String` | — |
| `office` | `String?` | — |
| `city` | `String?` | — |
| `locationId` | `String?` | — |
| `clinicName` | `String?` | — |
| `streetAddress` | `String?` | — |
| `officeNumber` | `String?` | — |
| `consultationFee` | `Int?` | — |
| `verificationStatus` | `DoctorVerificationStatus` | `@default(PENDING)` |
| `createdAt` | `DateTime` | `@default(now())` |
| `updatedAt` | `DateTime` | `@updatedAt` |

### DoctorApplication

Qualification document and versioned Manager review.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `doctorId` | `String` | `@unique` |
| `documentName` | `String` | `@db.VarChar(180)` |
| `documentType` | `String` | `@db.VarChar(40)` |
| `documentBytes` | `Bytes` | — |
| `documentSize` | `Int` | — |
| `documentHash` | `String` | `@db.VarChar(64)` |
| `submittedAt` | `DateTime` | `@default(now())` |
| `reviewedAt` | `DateTime?` | — |
| `reviewerId` | `String?` | — |
| `rejectionReason` | `String?` | `@db.VarChar(1000)` |
| `version` | `Int` | `@default(1)` |

### Category

Doctor specialty catalog.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `name` | `String` | `@unique` |
| `createdAt` | `DateTime` | `@default(now())` |
| `active` | `Boolean` | `@default(true)` |

### ResetToken

Hashed recovery credentials with expiry/use state.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `userId` | `String` | — |
| `tokenHash` | `String` | `@unique` |
| `expiresAt` | `DateTime` | — |
| `usedAt` | `DateTime?` | — |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@index([userId])`; `@@index([expiresAt])`.

### ScheduleSlot

Availability and reusable booked/checked-in appointment state.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `doctorId` | `String` | — |
| `patientId` | `String?` | — |
| `startAt` | `DateTime` | — |
| `endAt` | `DateTime` | — |
| `status` | `SlotStatus` | `@default(FREE)` |
| `visitPurpose` | `String?` | `@db.VarChar(300)` |
| `consultationType` | `String?` | `@db.VarChar(40)` |
| `bookedAt` | `DateTime?` | — |
| `consultationPriceKzt` | `Int?` | — |
| `consultationRuleId` | `String?` | — |
| `place` | `Json?` | — |
| `checkedInAt` | `DateTime?` | — |
| `checkedInById` | `String?` | — |
| `createdAt` | `DateTime` | `@default(now())` |
| `updatedAt` | `DateTime` | `@updatedAt` |

Model directives: `@@unique([doctorId, startAt])`; `@@index([patientId, startAt])`; `@@index([status, startAt])`; `@@index([checkedInById])`.

### Notification

In-app/email notice content and persisted delivery state.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `eventKey` | `String` | `@unique` |
| `userId` | `String` | — |
| `slotId` | `String?` | — |
| `type` | `String` | — |
| `channel` | `String` | — |
| `status` | `String` | — |
| `subject` | `String` | — |
| `message` | `String` | — |
| `error` | `String?` | — |
| `createdAt` | `DateTime` | `@default(now())` |
| `deliveredAt` | `DateTime?` | — |
| `readAt` | `DateTime?` | — |
| `deliveryPayload` | `Json?` | — |
| `attempts` | `Int` | `@default(0)` |
| `nextAttemptAt` | `DateTime?` | — |
| `lockedUntil` | `DateTime?` | — |

Model directives: `@@index([userId, createdAt])`; `@@index([userId, readAt])`; `@@index([slotId])`; `@@index([channel,status,nextAttemptAt])`.

### Receipt

Unique check-in receipt for a slot.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `slotId` | `String` | `@unique` |
| `patientId` | `String` | — |
| `reference` | `String` | `@unique` |
| `status` | `String` | `@default("READY")` |
| `createdAt` | `DateTime` | `@default(now())` |
| `printedAt` | `DateTime?` | — |

### CancelledAppointment

Historical cancelled-visit snapshot.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `slotId` | `String?` | — |
| `patientId` | `String` | — |
| `doctorId` | `String` | — |
| `startAt` | `DateTime` | — |
| `endAt` | `DateTime` | — |
| `visitPurpose` | `String?` | `@db.VarChar(300)` |
| `reason` | `String` | `@db.VarChar(300)` |
| `cancelledById` | `String?` | — |
| `cancelledByRole` | `Role` | — |
| `place` | `Json?` | — |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@index([patientId, createdAt])`; `@@index([doctorId, createdAt])`.

### ExpiredAppointment

Historical released-visit snapshot with scalar identifiers.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `appointmentId` | `String` | — |
| `slotId` | `String` | — |
| `doctorId` | `String` | — |
| `patientId` | `String?` | — |
| `startAt` | `DateTime` | — |
| `endAt` | `DateTime` | — |
| `bookingVersion` | `DateTime` | — |
| `status` | `String` | `@default("expired")` |
| `reason` | `String` | `@default("auto_release_no_checkin")` |
| `place` | `Json?` | — |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@unique([slotId, bookingVersion])`.

### MedicalEntry

Clinical note, structured results and patient chronology.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `patientId` | `String` | — |
| `doctorId` | `String` | — |
| `appointmentId` | `String?` | — |
| `category` | `MedicalEntryCategory` | — |
| `title` | `String` | `@db.VarChar(120)` |
| `body` | `String` | `@db.VarChar(5000)` |
| `results` | `Json?` | — |
| `createdAt` | `DateTime` | `@default(now())` |
| `updatedAt` | `DateTime` | `@updatedAt` |
| `patientSequence` | `Int` | `@default(0)` |

Model directives: `@@index([patientId, createdAt, id])`; `@@index([appointmentId])`; `@@index([doctorId])`; `@@unique([patientId, patientSequence])`.

### PricingRule

Versioned, scoped consultation/treatment pricing; legacy parking fields.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `kind` | `PricingKind` | — |
| `doctorId` | `String?` | — |
| `categoryId` | `String?` | — |
| `consultationType` | `String?` | — |
| `serviceCode` | `String?` | — |
| `officeId` | `String?` | — |
| `scopeKey` | `String` | `@default("global")` |
| `serviceName` | `String?` | — |
| `amountKzt` | `Int` | `@default(0)` |
| `ratePerHourKzt` | `Int?` | — |
| `freeMinutes` | `Int` | `@default(0)` |
| `rounding` | `ParkingRounding` | `@default(per_started_hour)` |
| `dailyCapKzt` | `Int?` | — |
| `effectiveFrom` | `DateTime` | — |
| `effectiveTo` | `DateTime?` | — |
| `active` | `Boolean` | `@default(true)` |
| `createdById` | `String?` | — |
| `createdAt` | `DateTime` | `@default(now())` |
| `versionOfId` | `String?` | — |

Model directives: `@@index([kind,active,effectiveFrom])`; `@@index([versionOfId])`.

### PricingRuleAudit

Pricing-change audit.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `ruleId` | `String` | — |
| `actorId` | `String?` | — |
| `action` | `String` | — |
| `oldValue` | `Json?` | — |
| `newValue` | `Json?` | — |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@index([ruleId,createdAt])`.

### HistoryAccessAudit

Clinical-history access audit without note content.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `actorId` | `String?` | — |
| `actorRole` | `Role?` | — |
| `targetPatientId` | `String` | — |
| `endpoint` | `String` | — |
| `outcome` | `String` | — |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@index([targetPatientId,createdAt])`.

### ReminderSent

Per-booking-version reminder deduplication.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `appointmentId` | `String` | — |
| `bookingVersion` | `DateTime` | `@default(now())` |
| `kind` | `String` | — |
| `sentAt` | `DateTime` | `@default(now())` |

Model directives: `@@unique([appointmentId,bookingVersion,kind])`.

### Location

City/clinic/floor/office tree.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `name` | `String` | `@db.VarChar(120)` |
| `kind` | `LocationKind` | — |
| `parentId` | `String?` | — |
| `active` | `Boolean` | `@default(true)` |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@unique([parentId,name])`; `@@index([parentId,active])`.

### ReferenceDataAudit

Reference-data changes.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `actorId` | `String?` | — |
| `entity` | `String` | — |
| `entityId` | `String` | — |
| `action` | `String` | — |
| `oldValue` | `Json?` | — |
| `newValue` | `Json?` | — |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@index([entity,entityId,createdAt])`.

### IntegrityRun

Standalone stored integrity-check results.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `startedAt` | `DateTime` | `@default(now())` |
| `finishedAt` | `DateTime?` | — |
| `status` | `String` | `@default("running")` |
| `results` | `Json?` | — |

### VisitTreatment

Treatment charge line on a ScheduleSlot, with quantity and recorded price.

| Scalar field | Prisma type | Source directives |
|---|---|---|
| `id` | `String` | `@id @default(cuid())` |
| `slotId` | `String` | — |
| `serviceCode` | `String?` | `@db.VarChar(80)` |
| `serviceName` | `String` | `@db.VarChar(120)` |
| `amountKzt` | `Int` | — |
| `quantity` | `Int` | `@default(1)` |
| `unitPriceKzt` | `Int?` | — |
| `ruleId` | `String?` | — |
| `addedById` | `String?` | — |
| `createdAt` | `DateTime` | `@default(now())` |

Model directives: `@@index([slotId])`.

## Declared relationship inventory

Each row corresponds to one @relation with fields/references. “Not explicit” requires consulting migration SQL for the concrete database delete action; it is not a claim of absent referential integrity.

| Parent | Child and owning field | Parent per child | Children per parent | onDelete in schema |
|---|---|---|---|---|
| `User` | `Doctor.userId` | 1 | 0..1 | Cascade |
| `Category` | `Doctor.categoryId` | 1 | 0..many | Not explicit in schema |
| `Location` | `Doctor.locationId` | 0..1 | 0..many | SetNull |
| `Doctor` | `DoctorApplication.doctorId` | 1 | 0..1 | Restrict |
| `User` | `DoctorApplication.reviewerId` | 0..1 | 0..many | SetNull |
| `User` | `ResetToken.userId` | 1 | 0..many | Cascade |
| `Doctor` | `ScheduleSlot.doctorId` | 1 | 0..many | Cascade |
| `User` | `ScheduleSlot.patientId` | 0..1 | 0..many | SetNull |
| `User` | `ScheduleSlot.checkedInById` | 0..1 | 0..many | SetNull |
| `User` | `Notification.userId` | 1 | 0..many | Cascade |
| `ScheduleSlot` | `Notification.slotId` | 0..1 | 0..many | SetNull |
| `ScheduleSlot` | `Receipt.slotId` | 1 | 0..1 | Cascade |
| `User` | `Receipt.patientId` | 1 | 0..many | Cascade |
| `ScheduleSlot` | `CancelledAppointment.slotId` | 0..1 | 0..many | SetNull |
| `User` | `CancelledAppointment.patientId` | 1 | 0..many | Cascade |
| `Doctor` | `CancelledAppointment.doctorId` | 1 | 0..many | Cascade |
| `User` | `CancelledAppointment.cancelledById` | 0..1 | 0..many | SetNull |
| `User` | `MedicalEntry.patientId` | 1 | 0..many | Restrict |
| `Doctor` | `MedicalEntry.doctorId` | 1 | 0..many | Restrict |
| `ScheduleSlot` | `MedicalEntry.appointmentId` | 0..1 | 0..many | SetNull |
| `Category` | `PricingRule.categoryId` | 0..1 | 0..many | Not explicit in schema |
| `User` | `PricingRule.createdById` | 0..1 | 0..many | Not explicit in schema |
| `Location` | `PricingRule.officeId` | 0..1 | 0..many | SetNull |
| `PricingRule` | `PricingRule.versionOfId` | 0..1 | 0..many | SetNull |
| `PricingRule` | `PricingRuleAudit.ruleId` | 1 | 0..many | Restrict |
| `User` | `PricingRuleAudit.actorId` | 0..1 | 0..many | SetNull |
| `User` | `HistoryAccessAudit.actorId` | 0..1 | 0..many | SetNull |
| `ScheduleSlot` | `ReminderSent.appointmentId` | 1 | 0..many | Cascade |
| `Location` | `Location.parentId` | 0..1 | 0..many | Restrict |
| `User` | `ReferenceDataAudit.actorId` | 0..1 | 0..many | SetNull |
| `ScheduleSlot` | `VisitTreatment.slotId` | 1 | 0..many | Cascade |

### Scalar identifiers without declared foreign keys

The diagram does not invent relations for scalar identifiers. `PricingRule.doctorId` is not a declared Doctor relation. `ScheduleSlot.consultationRuleId`, `VisitTreatment.ruleId` and `VisitTreatment.addedById` are scalar fields. `HistoryAccessAudit.targetPatientId` and `ReferenceDataAudit.entityId` are scalar references. `ExpiredAppointment` has no declared relations despite its appointmentId, slotId, doctorId and patientId fields. Its uniqueness is `(slotId, bookingVersion)`. `IntegrityRun` likewise has no actor/user relation. Source: [backend/prisma/schema.prisma](../../../backend/prisma/schema.prisma#L1).

## Database rules and application rules

### Database definitions present in source

| Definition | Evidence and boundary |
|---|---|
| Primary keys, scalar/composite unique indexes and declared FKs | Model directives and relation table above; concrete DDL is in migrations. |
| VisitTreatment amountKzt >= 0 | [backend/prisma/migrations/20261114130000_visit_treatments/migration.sql](../../../backend/prisma/migrations/20261114130000_visit_treatments/migration.sql#L1) |
| VisitTreatment quantity BETWEEN 1 AND 30 | [backend/prisma/migrations/20261205090000_manager_onboarding/migration.sql](../../../backend/prisma/migrations/20261205090000_manager_onboarding/migration.sql#L1) |
| DoctorApplication documentSize BETWEEN 1 AND 5242880 bytes | Same onboarding migration. Document format/content checks also occur in application code. |
| Normalized Category name uniqueness | Expression index LOWER(BTRIM(name)); [backend/prisma/migrations/20261108120000_sprint56_reference_uniqueness/migration.sql](../../../backend/prisma/migrations/20261108120000_sprint56_reference_uniqueness/migration.sql#L1) |
| Normalized Location sibling/root name uniqueness | Expression index uses COALESCE(parentId, '') and LOWER(BTRIM(name)); same migration. This supplements Prisma's composite unique directive. |
| MedicalEntry chronology and ownership guard | Trigger installed in [backend/prisma/migrations/20261105120000_sprint56_integrity/migration.sql](../../../backend/prisma/migrations/20261105120000_sprint56_integrity/migration.sql#L1); function replaced by subsequent migrations, most recently [backend/prisma/migrations/20261110120000_app_clock_medical_entries/migration.sql](../../../backend/prisma/migrations/20261110120000_app_clock_medical_entries/migration.sql#L1). |

The chronology trigger rejects DELETE, assigns a patientSequence on INSERT using a per-patient advisory transaction lock plus MAX(sequence)+1, assigns creation time from app.now or the UTC database clock, and aligns initial updatedAt. Updates cannot change patientId, patientSequence or createdAt. When an appointment is linked, patient/doctor ownership must agree and creation cannot precede the visit. The composite unique index alone does not allocate a sequence or guarantee gap-free numbering; application of all relevant migrations is a precondition for the described trigger behavior. The 20261106120000 migration adds the ReminderSent appointment FK and replaces the function; it does not create a second chronology trigger.

### Application-enforced behavior

| Rule | Source |
|---|---|
| City → Clinic → Floor → Office chain and active ancestry | [backend/src/locations.ts](../../../backend/src/locations.ts#L1) |
| Doctor approval and role/ownership authorization | [backend/src/middleware.ts](../../../backend/src/middleware.ts#L1), [backend/src/doctorApplications.ts](../../../backend/src/doctorApplications.ts#L1) |
| Medical-history read access and visit/write/edit rules | [backend/src/medicalHistoryPolicy.ts](../../../backend/src/medicalHistoryPolicy.ts#L1), [backend/src/medicalHistory.ts](../../../backend/src/medicalHistory.ts#L1) |
| Qualification file signature/type, bounded decoded size and versioned review | [backend/src/doctorApplications.ts](../../../backend/src/doctorApplications.ts#L1) |
| Pricing applicability, active-rule loading and specificity | [backend/src/pricing.ts](../../../backend/src/pricing.ts#L1), [backend/src/bookingSnapshot.ts](../../../backend/src/bookingSnapshot.ts#L1) |
| Conditional booking and transaction-based rescheduling/check-in | [backend/src/routes.ts](../../../backend/src/routes.ts#L1) |

These application validations are not additional SQL CHECK constraints. Nor does a unique doctorId/startAt key alone prevent every possible time-range overlap.

## Booking and historical integrity

`ScheduleSlot` is both the available time record and the current appointment record. Its FREE → BOOKED → OCCUPIED transitions represent reservation and check-in. Releasing a slot makes it reusable, while CancelledAppointment and ExpiredAppointment retain historical details. Receipt has one required slot and at most one receipt can belong to each slot. It is optional before check-in.

Booking writes bookedAt, consultationPriceKzt, consultationRuleId and place JSON. Rescheduling carries the original snapshot. Historical records and receipt formatting can use saved place rather than a doctor's subsequently changed current address. See [backend/src/bookingSnapshot.ts](../../../backend/src/bookingSnapshot.ts#L1), [backend/src/routes.ts](../../../backend/src/routes.ts#L1), [backend/src/appointmentLifecycle.ts](../../../backend/src/appointmentLifecycle.ts#L1).

Consultation pricing scores `(nonempty type ? 100 : 0) + (doctor ? 30 : category ? 20 : office ? 10 : 0) + typePartCount`. Scope priority precedes the extra point from a second type part; latest effectiveFrom breaks ties. This is not 100 points per part. Generic office matching exists in the resolver, but bookingSnapshot does not supply officeId. `parking` is present as a legacy PricingKind; no new Parking product scope is established by documenting that value.

Notification eventKey uniqueness and ReminderSent's `(appointmentId, bookingVersion, kind)` uniqueness support delivery/reminder deduplication. Notification attempts, nextAttemptAt and lockedUntil persist retry state; they are not a separate message-broker service. Sources: [backend/src/emailDelivery.ts](../../../backend/src/emailDelivery.ts#L1), [backend/src/appointmentLifecycle.ts](../../../backend/src/appointmentLifecycle.ts#L1).

## Migration inventory

These are the actual directory names in lexical application order. The label identifies the source migration, not evidence of execution on a particular database.

| # | Migration directory | SQL source |
|---|---|---|
| 1 | `20260920110805_init` | [migration.sql](../../../backend/prisma/migrations/20260920110805_init/migration.sql#L1) |
| 2 | `20260926120000_schedules` | [migration.sql](../../../backend/prisma/migrations/20260926120000_schedules/migration.sql#L1) |
| 3 | `20261008120000_add_consultation_fee` | [migration.sql](../../../backend/prisma/migrations/20261008120000_add_consultation_fee/migration.sql#L1) |
| 4 | `20261014120000_structured_doctor_location` | [migration.sql](../../../backend/prisma/migrations/20261014120000_structured_doctor_location/migration.sql#L1) |
| 5 | `20261020050423_check_in_audit` | [migration.sql](../../../backend/prisma/migrations/20261020050423_check_in_audit/migration.sql#L1) |
| 6 | `20261020120000_sprint3` | [migration.sql](../../../backend/prisma/migrations/20261020120000_sprint3/migration.sql#L1) |
| 7 | `20261022120000_notification_read_state` | [migration.sql](../../../backend/prisma/migrations/20261022120000_notification_read_state/migration.sql#L1) |
| 8 | `20261022140000_cancelled_appointments` | [migration.sql](../../../backend/prisma/migrations/20261022140000_cancelled_appointments/migration.sql#L1) |
| 9 | `20261102120000_sprint4` | [migration.sql](../../../backend/prisma/migrations/20261102120000_sprint4/migration.sql#L1) |
| 10 | `20261103120000_sprint56` | [migration.sql](../../../backend/prisma/migrations/20261103120000_sprint56/migration.sql#L1) |
| 11 | `20261104120000_sprint56_completion` | [migration.sql](../../../backend/prisma/migrations/20261104120000_sprint56_completion/migration.sql#L1) |
| 12 | `20261105120000_sprint56_integrity` | [migration.sql](../../../backend/prisma/migrations/20261105120000_sprint56_integrity/migration.sql#L1) |
| 13 | `20261106120000_sprint56_database_guards` | [migration.sql](../../../backend/prisma/migrations/20261106120000_sprint56_database_guards/migration.sql#L1) |
| 14 | `20261107120000_sprint56_integrity_sequence` | [migration.sql](../../../backend/prisma/migrations/20261107120000_sprint56_integrity_sequence/migration.sql#L1) |
| 15 | `20261108120000_sprint56_reference_uniqueness` | [migration.sql](../../../backend/prisma/migrations/20261108120000_sprint56_reference_uniqueness/migration.sql#L1) |
| 16 | `20261109120000_medical_entry_updated_at` | [migration.sql](../../../backend/prisma/migrations/20261109120000_medical_entry_updated_at/migration.sql#L1) |
| 17 | `20261110120000_app_clock_medical_entries` | [migration.sql](../../../backend/prisma/migrations/20261110120000_app_clock_medical_entries/migration.sql#L1) |
| 18 | `20261111120000_load_indexes` | [migration.sql](../../../backend/prisma/migrations/20261111120000_load_indexes/migration.sql#L1) |
| 19 | `20261114120000_medical_entry_results` | [migration.sql](../../../backend/prisma/migrations/20261114120000_medical_entry_results/migration.sql#L1) |
| 20 | `20261114130000_visit_treatments` | [migration.sql](../../../backend/prisma/migrations/20261114130000_visit_treatments/migration.sql#L1) |
| 21 | `20261114140000_slot_consultation_type` | [migration.sql](../../../backend/prisma/migrations/20261114140000_slot_consultation_type/migration.sql#L1) |
| 22 | `20261117120000_location_clinic_level` | [migration.sql](../../../backend/prisma/migrations/20261117120000_location_clinic_level/migration.sql#L1) |
| 23 | `20261117121000_location_reset_floors_offices` | [migration.sql](../../../backend/prisma/migrations/20261117121000_location_reset_floors_offices/migration.sql#L1) |
| 24 | `20261205090000_manager_onboarding` | [migration.sql](../../../backend/prisma/migrations/20261205090000_manager_onboarding/migration.sql#L1) |
| 25 | `20261205100000_booking_snapshots` | [migration.sql](../../../backend/prisma/migrations/20261205100000_booking_snapshots/migration.sql#L1) |

## Documentation validation

The model/enum inventory, scalar fields, relation ownership, optionality, single-field uniqueness and 25 migration paths were checked against the inspected source. Standalone ER source and its embedded copy are generated from the same model inventory. This is source/documentation validation only; no database was contacted, migration applied, server started, build run or application test suite executed. Mermaid parser/render results are recorded below after verification.
