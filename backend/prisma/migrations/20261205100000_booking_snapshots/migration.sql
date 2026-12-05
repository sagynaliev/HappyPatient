-- Capture the price/place legacy bookings used before new edits can affect them.
-- No users, appointments or clinical entries are removed or retimed.
WITH bookings AS (
  SELECT s.*, COALESCE((SELECT MAX(n."createdAt") FROM "Notification" n WHERE n."slotId"=s."id" AND n."userId"=s."patientId" AND n."type"='BOOKED'),s."updatedAt") AS booked
  FROM "ScheduleSlot" s WHERE s."patientId" IS NOT NULL AND s."bookedAt" IS NULL
), snapshots AS (
  SELECT b."id",b.booked,COALESCE(p."amountKzt",d."consultationFee") AS price,p."id" AS rule,
    jsonb_build_object('office',d."office",'city',d."city",'clinicName',d."clinicName",'streetAddress',d."streetAddress",'officeNumber',d."officeNumber") AS place
  FROM bookings b JOIN "Doctor" d ON d."id"=b."doctorId"
  LEFT JOIN LATERAL (
    SELECT r.* FROM "PricingRule" r WHERE r."kind"='visit'
      AND r."effectiveFrom"<=b.booked AND (r."effectiveTo" IS NULL OR r."effectiveTo">b.booked)
      AND (r."doctorId" IS NULL OR r."doctorId"=d."id") AND (r."categoryId" IS NULL OR r."categoryId"=d."categoryId")
      AND (r."consultationType" IS NULL OR string_to_array(r."consultationType",':') <@ string_to_array(COALESCE(b."consultationType",'in-person:first'),':'))
    ORDER BY (CASE WHEN r."consultationType" IS NOT NULL THEN 100+cardinality(string_to_array(r."consultationType",':')) ELSE 0 END + CASE WHEN r."doctorId" IS NOT NULL THEN 30 WHEN r."categoryId" IS NOT NULL THEN 20 ELSE 0 END) DESC,r."effectiveFrom" DESC,r."id" DESC LIMIT 1
  ) p ON true
)
UPDATE "ScheduleSlot" s SET "bookedAt"=v.booked,"consultationPriceKzt"=v.price,"consultationRuleId"=v.rule,"place"=v.place FROM snapshots v WHERE s."id"=v."id";
UPDATE "VisitTreatment" SET "unitPriceKzt"="amountKzt" WHERE "unitPriceKzt" IS NULL;
UPDATE "CancelledAppointment" a SET "place"=jsonb_build_object('office',d."office",'city',d."city",'clinicName',d."clinicName",'streetAddress',d."streetAddress",'officeNumber',d."officeNumber") FROM "Doctor" d WHERE d."id"=a."doctorId" AND a."place" IS NULL;
UPDATE "ExpiredAppointment" a SET "place"=jsonb_build_object('office',d."office",'city',d."city",'clinicName',d."clinicName",'streetAddress',d."streetAddress",'officeNumber',d."officeNumber") FROM "Doctor" d WHERE d."id"=a."doctorId" AND a."place" IS NULL;
