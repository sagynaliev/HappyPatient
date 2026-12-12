import { consultationLabel, ScheduleSlot, User } from "../lib/api";
import { formatDateInAlmaty, formatTimeInAlmaty, slotDateInAlmaty } from "./AvailabilityCalendar";

type AppointmentSummaryData = {
  doctorName: string;
  specialty?: string;
  slot: Pick<ScheduleSlot, "startAt" | "endAt" | "status" | "consultationType" | "place">;
  patient?: Pick<User, "firstName" | "lastName" | "email" | "phone">;
  reference?: string;
  purpose?: string;
  fee?: string;
  place?: ScheduleSlot["place"];
  consultationType?: string;
  className?: string;
};

/** The same saved appointment facts in review, confirmation and My appointments. */
export function AppointmentSummary({ doctorName, specialty, slot, patient, reference, purpose, fee, place, consultationType, className = "" }: AppointmentSummaryData) {
  const type = consultationType ?? slot.consultationType;
  const consultation = consultationLabel(type) || "Consultation";
  const effectivePlace = place ?? slot.place;
  const location = effectivePlace
    ? [effectivePlace.clinicName, effectivePlace.streetAddress, effectivePlace.city, effectivePlace.officeNumber || effectivePlace.office].filter(Boolean).join(", ")
    : "";
  const time = `${formatTimeInAlmaty(slot.startAt)}–${formatTimeInAlmaty(slot.endAt)}`;
  const date = formatDateInAlmaty(slotDateInAlmaty(slot.startAt), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <dl className={`bk-review ${className}`}>
      <div><dt>Doctor</dt><dd>{doctorName}{specialty ? ` · ${specialty}` : ""}</dd></div>
      <div><dt>Consultation</dt><dd>{consultation} · 30 minutes</dd></div>
      <div><dt>Date &amp; time</dt><dd>{date} · {time}</dd></div>
      <div><dt>Timezone</dt><dd>Asia/Almaty · UTC+5</dd></div>
      {location && <div><dt>Clinic</dt><dd>{location}</dd></div>}
      {patient && <>
        <div><dt>Patient</dt><dd>{patient.firstName} {patient.lastName}</dd></div>
        <div><dt>Email</dt><dd>{patient.email}</dd></div>
        <div><dt>Phone</dt><dd>{patient.phone || "Not provided"}</dd></div>
      </>}
      {purpose && <div><dt>Visit reason</dt><dd>{purpose}</dd></div>}
      {reference && <div><dt>Booking ID</dt><dd>{reference}</dd></div>}
      {fee && <div className="bk-review-total"><dt>Total consultation fee</dt><dd>{fee}</dd></div>}
      {slot.status === "BOOKED" && <div><dt>Status</dt><dd>Booked</dd></div>}
      {slot.status === "OCCUPIED" && <div><dt>Status</dt><dd>Checked in</dd></div>}
    </dl>
  );
}

export function AppointmentSummaryCard(props: AppointmentSummaryData) {
  return (
    <section className={`bk-card ${props.className || ""}`} aria-labelledby="bk-summary-title">
      <header className="bk-card-heading">
        <h2 id="bk-summary-title">Booking details</h2>
        <p>Your appointment is booked. These are the details that were saved.</p>
      </header>
      <div className="bk-confirmed-banner">
        <span className="bk-badge bk-badge--success">Confirmed</span>
        <strong>You're all set.</strong>
      </div>
      <AppointmentSummary {...props} className="" />
    </section>
  );
}
