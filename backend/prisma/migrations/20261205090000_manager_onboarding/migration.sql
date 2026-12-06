-- Existing doctors remain approved. New doctor accounts must complete review.
CREATE TYPE "DoctorVerificationStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
ALTER TABLE "Doctor" ADD COLUMN "verificationStatus" "DoctorVerificationStatus" NOT NULL DEFAULT 'APPROVED';
ALTER TABLE "Doctor" ALTER COLUMN "verificationStatus" SET DEFAULT 'PENDING';
ALTER TABLE "Doctor" ALTER COLUMN "consultationFee" DROP NOT NULL;
CREATE TABLE "DoctorApplication" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "doctorId" TEXT NOT NULL UNIQUE REFERENCES "Doctor"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "documentName" VARCHAR(180) NOT NULL,
  "documentType" VARCHAR(40) NOT NULL,
  "documentBytes" BYTEA NOT NULL,
  "documentSize" INTEGER NOT NULL CHECK ("documentSize" BETWEEN 1 AND 5242880),
  "documentHash" VARCHAR(64) NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "reviewerId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "rejectionReason" VARCHAR(1000),
  "version" INTEGER NOT NULL DEFAULT 1
);
ALTER TABLE "ScheduleSlot" ADD COLUMN "bookedAt" TIMESTAMP(3), ADD COLUMN "consultationPriceKzt" INTEGER, ADD COLUMN "consultationRuleId" TEXT, ADD COLUMN "place" JSONB;
ALTER TABLE "CancelledAppointment" ADD COLUMN "place" JSONB;
ALTER TABLE "ExpiredAppointment" ADD COLUMN "place" JSONB;
ALTER TABLE "Notification" ADD COLUMN "deliveryPayload" JSONB, ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "nextAttemptAt" TIMESTAMP(3), ADD COLUMN "lockedUntil" TIMESTAMP(3);
CREATE INDEX "Notification_channel_status_nextAttemptAt_idx" ON "Notification"("channel","status","nextAttemptAt");
ALTER TABLE "VisitTreatment" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1 CHECK ("quantity" BETWEEN 1 AND 30), ADD COLUMN "unitPriceKzt" INTEGER;
