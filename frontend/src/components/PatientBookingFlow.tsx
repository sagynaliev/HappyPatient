import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AvailabilityCalendar, {
  formatDateInAlmaty,
  formatTimeInAlmaty,
  slotDateInAlmaty,
  TimeSlotGrid,
} from "./AvailabilityCalendar";
import { authApi, ConsultationChannel, DoctorProfile, ScheduleSlot, User, VisitKind } from "../lib/api";
import DoctorLocation from "./DoctorLocation";
import { doctorLocationText } from "../lib/doctorLocation";
import { Icon } from "./Icons";
import { BreadcrumbLabel } from "../lib/breadcrumbStore";
import { AppointmentSummary, AppointmentSummaryCard } from "./AppointmentSummary";

type BookingSuccess = {
  doctorName: string;
  date: string;
  time: string;
  purpose: string;
  slot: ScheduleSlot;
  reference: string;
  fee?: string;
  office?: string;
  consultationType?: string;
};

type BookingStep = 1 | 2 | 3 | 4;

type PatientBookingFlowProps = {
  doctor: DoctorProfile | null;
  doctorName: string;
  consultationFee?: number|null;
  patient: User | null;
  date: string;
  onDateChange: (date: string) => void;
  slots: ScheduleSlot[];
  selectedSlot: ScheduleSlot | null;
  onSelectSlot: (slot: ScheduleSlot) => void;
  visitPurpose: string;
  onVisitPurposeChange: (value: string) => void;
  busy: boolean;
  refreshing: boolean;
  error: string;
  bookingSuccess: BookingSuccess | null;
  rescheduleFrom?: {
    startAt: string;
    endAt: string;
    visitPurpose?: string | null;
    consultationType?: string | null;
    consultationPriceKzt?: number | null;
    consultationRuleId?: string | null;
    place?: { office: string | null; city: string | null; clinicName: string | null; streetAddress: string | null; officeNumber: string | null } | null;
    bookedAt?: string | null;
  } | null;
  onConfirm: (event: FormEvent<HTMLFormElement>) => void;
  onSlotTaken: () => void;
  /** Tells the page whether the patient chose an in-person or an online consultation. */
  onChannelChange?: (channel: ConsultationChannel) => void;
  /** Current consultation channel from parent (for URL sync) */
  channel?: ConsultationChannel;
};

const steps = ["Consultation type", "Date and time", "Patient details", "Review and confirm"] as const;
const stepIcons = ["stethoscope", "calendar", "user", "file"] as const;

function initials(firstName?: string, lastName?: string) {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toLocaleUpperCase();
}

function formatFullDate(date: string) {
  return formatDateInAlmaty(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function buildGoogleCalendarUrl(
  doctorName: string,
  slot: ScheduleSlot,
  office: string,
  consultationType: string
): string {
  const channel = consultationType?.split(":")[0] as ConsultationChannel || "in-person";
  const localDate = slotDateInAlmaty(slot.startAt).replace(/-/g, "");
  const localTime = (value: string) => formatTimeInAlmaty(value).replace(":", "") + "00";
  const title = `Appointment with ${doctorName}`;
  const details = channel === "online" ? "Online consultation" : "In-person consultation";
  const location = channel === "online"
    ? "Online · Video call"
    : office || "Clinic location not listed";
  const start = `${localDate}T${localTime(slot.startAt)}`;
  const end = `${slotDateInAlmaty(slot.endAt).replace(/-/g, "")}T${localTime(slot.endAt)}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    details: details,
    location: location,
    dates: `${start}/${end}`,
    ctz: "Asia/Almaty",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function PatientBookingFlow({
  doctor,
  doctorName,
  consultationFee,
  patient,
  date,
  onDateChange,
  slots,
  selectedSlot,
  onSelectSlot,
  visitPurpose,
  onVisitPurposeChange,
  busy,
  refreshing,
  error,
  bookingSuccess,
  rescheduleFrom,
  onConfirm,
  onSlotTaken,
  onChannelChange,
  channel: channelProp = "in-person",
}: PatientBookingFlowProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryStep = Number(searchParams.get("step"));
  // URL is the single source of truth for step
  const step = (queryStep >= 1 && queryStep <= 4 ? queryStep : 1) as BookingStep;

  // The patient's own prices: first or follow-up visit with this doctor, in person or online.
  const [pricing, setPricing] = useState<{ visitKind: VisitKind; prices: Record<ConsultationChannel, number|null> } | null>(null);
  const [pricingError, setPricingError] = useState<string | null>(null);
  useEffect(() => {
    if (!doctor?.id || !patient || rescheduleFrom) return;
    let active = true;
    setPricingError(null);
    authApi.consultationPrices(doctor.id)
      .then((result) => { if (active) setPricing(result); })
      .catch((err: unknown) => { if (active) setPricingError(err instanceof Error ? err.message : 'Failed to load pricing'); })
      .finally(() => { if (active) {} });
    return () => { active = false; };
  }, [doctor?.id, patient, rescheduleFrom]);
  const [detailsConfirmed, setDetailsConfirmed] = useState(false);
  const groupedSlots = useMemo(
    () => slots.filter((slot) => slotDateInAlmaty(slot.startAt) === date),
    [date, slots],
  );

  // Reschedule mode: use original appointment's consultation type, fee, and place
  const isReschedule = Boolean(rescheduleFrom);
  const originalChannel = isReschedule && rescheduleFrom?.consultationType
    ? (rescheduleFrom.consultationType.split(":")[0] as ConsultationChannel)
    : null;
  const originalFee = isReschedule && rescheduleFrom?.consultationPriceKzt !== undefined && rescheduleFrom?.consultationPriceKzt !== null
    ? `${rescheduleFrom.consultationPriceKzt.toLocaleString()} KZT`
    : undefined;
  const originalPlace = isReschedule ? rescheduleFrom?.place : undefined;
  const originalConsultationType = isReschedule ? rescheduleFrom?.consultationType : undefined;

  const formatFee = (value?: number|null) => typeof value === "number" ? `${new Intl.NumberFormat("en-US").format(value)} KZT` : "Price unavailable";

  // Channel derivation: in reschedule mode, lock to original; otherwise derive from URL via channelProp
  const effectiveChannel = isReschedule && originalChannel ? originalChannel : channelProp;
  const effectiveFee = isReschedule ? originalFee || "Price unavailable" : (pricing ? formatFee(pricing.prices[effectiveChannel || "in-person"]) : (effectiveChannel === "online" ? undefined : formatFee(consultationFee)));
  // For location display: in reschedule mode use the saved place object; otherwise use doctor's location fields
  const effectivePlace: ScheduleSlot["place"] = isReschedule ? originalPlace : doctor ? {
    city: doctor.city ?? null,
    clinicName: doctor.clinicName ?? null,
    streetAddress: doctor.streetAddress ?? null,
    officeNumber: doctor.officeNumber ?? null,
    office: doctor.office,
  } : undefined;
  const effectiveConsultationType = isReschedule ? originalConsultationType : (effectiveChannel ? `${effectiveChannel}:${pricing?.visitKind === "follow-up" ? "follow-up" : "first"}` : undefined);

  // Explicit channel change: delegate to parent which updates URL, causing re-render with new channelProp
  const setConsultationType = useCallback((channel: ConsultationChannel) => {
    onChannelChange?.(channel);
  }, [onChannelChange]);

  const emailValid = Boolean(patient?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patient.email));
  const patientDetailsValid = Boolean(patient?.firstName.trim() && patient.lastName.trim() && emailValid && visitPurpose.trim() && detailsConfirmed);

  function goToStep(nextStep: BookingStep) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("step", String(nextStep));
      return next;
    });
  }

  // Validate step on mount and when data changes - correct URL if step exceeds allowed progress
  useEffect(() => {
    if (bookingSuccess) return;
    const slotIsBookable = Boolean(
      selectedSlot && selectedSlot.status === "FREE" && Date.parse(selectedSlot.startAt) > Date.now(),
    );
    const furthestAllowedStep: BookingStep = !effectiveChannel
      ? 1
      : !slotIsBookable
        ? 2
        : !patientDetailsValid
          ? 3
          : 4;
    if (step > furthestAllowedStep) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.set("step", String(furthestAllowedStep));
        return next;
      });
    }
  }, [step, effectiveChannel, patientDetailsValid, selectedSlot, bookingSuccess, setSearchParams]);

  const confirmationHeadingRef = useRef<HTMLHeadingElement>(null);
  const successHandled = useRef(false);
  useEffect(() => {
    if (!bookingSuccess) { successHandled.current = false; return; }
    if (successHandled.current) return;
    successHandled.current = true;
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("step", "4");
      return next;
    }, { replace: true });
    requestAnimationFrame(() => {
      const heading = confirmationHeadingRef.current;
      if (!heading) return;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }, [bookingSuccess, setSearchParams]);

  useEffect(() => {
    if (error && /slot is no longer available|no longer available/i.test(error)) {
      goToStep(2);
      onSlotTaken();
    }
  }, [error, onSlotTaken]);

  const feeFor = (channel: ConsultationChannel) => formatFee(pricing ? pricing.prices[channel] : (channel === "in-person" ? consultationFee : undefined));
  const visitKindLabel = pricing?.visitKind === "follow-up" ? "Follow-up visit" : "First visit";
  const effectiveVisitKindLabel = isReschedule && originalConsultationType
    ? (originalConsultationType.includes(":follow-up") ? "Follow-up visit" : "First visit")
    : visitKindLabel;
  const effectiveChannelLabel = isReschedule && originalChannel
    ? (originalChannel === "online" ? "Online" : "In-person")
    : (effectiveChannel === "online" ? "Online" : "In-person");
  const consultationText = `${effectiveChannelLabel} · ${effectiveVisitKindLabel} · 30 minutes`;
  // The price of the chosen consultation; before the patient's prices load, the doctor's listed price.
  const fee = effectiveFee;
  const office = effectivePlace
    ? [effectivePlace.clinicName, effectivePlace.streetAddress, effectivePlace.city, effectivePlace.officeNumber].filter(Boolean).join(", ")
    : (doctor ? doctorLocationText(doctor, "") : "");
  const selectedDate = selectedSlot ? slotDateInAlmaty(selectedSlot.startAt) : date;
  const selectedTime = selectedSlot
    ? `${formatTimeInAlmaty(selectedSlot.startAt)}–${formatTimeInAlmaty(selectedSlot.endAt)}`
    : "";

  const summarySlot = bookingSuccess ? bookingSuccess.slot : selectedSlot;
  const summaryTime = summarySlot ? `${formatTimeInAlmaty(summarySlot.startAt)}–${formatTimeInAlmaty(summarySlot.endAt)}` : "";

  // Small progress dots inside the current step of the vertical stepper.
  const subSteps: Record<number, { label: string; done: boolean }[]> = {
    1: [{ label: "Consultation type", done: Boolean(effectiveChannel) }],
    2: [{ label: "Date", done: Boolean(date) }, { label: "Time", done: Boolean(selectedSlot) }],
    3: [
      { label: "Contact details", done: emailValid },
      { label: "Reason for visit", done: Boolean(visitPurpose.trim()) },
      { label: "Details confirmed", done: detailsConfirmed },
    ],
    4: [{ label: "Details checked", done: true }, { label: "Booking complete", done: Boolean(bookingSuccess) }],
  };
  const stepHints = [
    effectiveChannel === "online" ? "Online visit" : "In-person visit",
    summarySlot ? summaryTime : "Pick a day and time",
    "Contact and reason",
    "Check and confirm",
  ];

  const confirmationCard = bookingSuccess ? (
    <AppointmentSummaryCard
      doctorName={bookingSuccess.doctorName}
      specialty={doctor?.category.name}
      slot={bookingSuccess.slot}
      reference={bookingSuccess.reference}
      purpose={bookingSuccess.purpose}
      fee={bookingSuccess.fee}
      place={bookingSuccess.slot.place}
      consultationType={bookingSuccess.consultationType}
      patient={patient ?? undefined}
    />
  ) : null;
  const nextCards = bookingSuccess ? (
    <div className="bk-next">
              <section className="bk-card bk-next-card">
                <h2>What happens next</h2>
                <ol className="bk-next-steps">
                  <li>
                    <span className="bk-next-icon" aria-hidden="true"><Icon name="check" size={18} /></span>
                    <div><strong>Booking saved</strong><span>You'll find it in My appointments.</span></div>
                  </li>
                  <li>
                    <span className="bk-next-icon" aria-hidden="true"><Icon name="clock" size={18} /></span>
                    <div><strong>{bookingSuccess.consultationType?.split(":")[0] === "online" ? "Check in online from 30 minutes before" : "Arrive 10 minutes early"}</strong><span>{formatDateInAlmaty(slotDateInAlmaty(bookingSuccess.slot.startAt), { weekday: "short", day: "numeric", month: "short" })} · {formatTimeInAlmaty(bookingSuccess.slot.startAt)}{bookingSuccess.consultationType?.split(":")[0] === "online" ? " · Video call" : bookingSuccess.office ? ` · ${bookingSuccess.office}` : ""}</span></div>
                  </li>
                  <li>
                    <span className="bk-next-icon" aria-hidden="true"><Icon name="desk" size={18} /></span>
                    <div><strong>{bookingSuccess.consultationType?.startsWith("online") ? "Confirm your arrival" : "Check in at the front desk"}</strong><span>Check-in opens at {formatTimeInAlmaty(new Date(Date.parse(bookingSuccess.slot.startAt) - 30 * 60_000).toISOString())}. {bookingSuccess.consultationType?.startsWith("online") ? "Open My appointments to confirm your arrival." : "Give your name or IIN."}</span></div>
                  </li>
                  <li>
                    <span className="bk-next-icon" aria-hidden="true"><Icon name="file" size={18} /></span>
                    <div><strong>Get your receipt</strong><span>After check-in you can download or print it.</span></div>
                  </li>
                </ol>
              </section>
              <section className="bk-card bk-next-change">
                <span className="bk-next-icon" aria-hidden="true"><Icon name="calendar" size={18} /></span>
                <div>
                  <strong>Plans changed?</strong>
                  <span>Cancel from My appointments so the time goes back to other patients.</span>
                </div>
                <Link className="button button-outline" to="/appointments">Manage</Link>
              </section>
    </div>
  ) : null;
  const recapCard = bookingSuccess && step < 4 ? (
    <section className="bk-card" aria-labelledby="bk-recap-title">
      <header className="bk-card-heading">
        <h2 id="bk-recap-title">{step}. {steps[step - 1]}</h2>
        <p>This is what you chose. Your booking is already confirmed.</p>
      </header>
      <div className="bk-review">
        <dl>
          {step === 1 && (
            <>
              <div><dt>Consultation</dt><dd>{bookingSuccess.consultationType?.split(":")[0] === "online" ? "Online" : "In-person"} · {bookingSuccess.consultationType?.endsWith(":follow-up") ? "Follow-up visit" : "First visit"} · 30 minutes</dd></div>
              {bookingSuccess.office && <div><dt>Clinic</dt><dd>{bookingSuccess.office}</dd></div>}
              {bookingSuccess.fee && <div><dt>Price</dt><dd>{bookingSuccess.fee}</dd></div>}
            </>
          )}
          {step === 2 && (
            <>
              <div><dt>Date</dt><dd>{formatFullDate(slotDateInAlmaty(bookingSuccess.slot.startAt))}</dd></div>
              <div><dt>Time</dt><dd>{formatTimeInAlmaty(bookingSuccess.slot.startAt)}–{formatTimeInAlmaty(bookingSuccess.slot.endAt)}</dd></div>
              <div><dt>Timezone</dt><dd>Asia/Almaty · UTC+5</dd></div>
            </>
          )}
          {step === 3 && (
            <>
              <div><dt>Patient</dt><dd>{patient ? `${patient.firstName} ${patient.lastName}` : ""}</dd></div>
              <div><dt>Email</dt><dd>{patient?.email || ""}</dd></div>
              <div><dt>Phone</dt><dd>{patient?.phone || "Not provided"}</dd></div>
              <div><dt>Reason for visit</dt><dd>{bookingSuccess.purpose || visitPurpose.trim()}</dd></div>
            </>
          )}
        </dl>
      </div>
      <button className="button button-outline bk-recap-back" type="button" onClick={() => goToStep(4)}>Back to confirmation</button>
    </section>
  ) : null;

  // Determine step status for navigation
  const getStepStatus = (stepNumber: BookingStep): "completed" | "current" | "upcoming" | "unavailable" => {
    if (bookingSuccess) return "completed";
    if (stepNumber === step) return "current";
    if (stepNumber < step) return "completed";
    // Check if step is available based on current progress
    if (stepNumber === 1) return "upcoming";
    if (stepNumber === 2 && !effectiveChannel) return "unavailable";
    if (stepNumber === 3 && (!selectedSlot || selectedSlot.status !== "FREE" || Date.parse(selectedSlot.startAt) <= Date.now())) return "unavailable";
    if (stepNumber === 4 && !patientDetailsValid) return "unavailable";
    return "upcoming";
  };

  const handleStepClick = (stepNumber: BookingStep) => {
    const status = getStepStatus(stepNumber);
    if (status === "completed" || status === "current" || status === "upcoming") {
      goToStep(stepNumber);
    }
  };

  return (
    <div className="bk-page">
      <div className="bk-container">
        <BreadcrumbLabel id="doctor" label={doctor ? doctorName : undefined} />
        <BreadcrumbLabel id="bookingStage" label={bookingSuccess ? "Confirmation" : undefined} />
        {!bookingSuccess && step === 1 ? (
          <Link className="bk-back" to={`/doctors/${doctor?.id ?? ""}`}>← Back to doctor profile</Link>
        ) : null}
        <header className="bk-page-heading">
          <h1 ref={bookingSuccess ? confirmationHeadingRef : undefined} tabIndex={bookingSuccess ? -1 : undefined}>{bookingSuccess ? "Appointment confirmed" : rescheduleFrom ? "Change your appointment" : "Book your appointment"}</h1>
          {rescheduleFrom && !bookingSuccess && (
            <p className="bk-reschedule-note">Your current booking: {formatFullDate(slotDateInAlmaty(rescheduleFrom.startAt))} · {formatTimeInAlmaty(rescheduleFrom.startAt)}–{formatTimeInAlmaty(rescheduleFrom.endAt)}. It stays active until you confirm the new time.</p>
          )}
        </header>

        {doctor ? (
          <div className="bk-layout">
            <div className="bk-main">
              {/* Sticky action bar at top of booking content */}
              <div className="bk-action-bar-top" role="region" aria-label="Booking actions">
                <div className="bk-action-summary">
                  {bookingSuccess ? (
                    <>
                      {bookingSuccess.fee && <span className="bk-action-price">{bookingSuccess.fee}</span>}
                      <span className="bk-action-step-info">Booked · {bookingSuccess.reference}</span>
                    </>
                  ) : (
                    <>
                      {fee && <span className="bk-action-price">{fee}</span>}
                      <span className="bk-action-step-info">{effectiveChannel === "online" ? "Online" : "In-person"} · 30 minutes</span>
                    </>
                  )}
                </div>
                <div className="bk-action-group-top">
                  {!bookingSuccess && step > 1 && (
                    <button
                      className="button button-outline"
                      type="button"
                      onClick={() => goToStep((step - 1) as BookingStep)}
                      disabled={busy}
                    >
                      Back
                    </button>
                  )}
                  {bookingSuccess ? (
                    <>
                      <button
                        className="button button-outline"
                        type="button"
                        onClick={() => {
                          const url = buildGoogleCalendarUrl(bookingSuccess.doctorName, bookingSuccess.slot, bookingSuccess.office || office, bookingSuccess.consultationType || effectiveConsultationType || effectiveChannel);
                          window.open(url, "_blank", "noopener,noreferrer");
                        }}
                      >
                        Add to Google Calendar
                      </button>
                      <Link className="button" to="/appointments">View my appointments</Link>
                    </>
                  ) : step === 4 ? (
                    <>
                      <form className="bk-action-form" onSubmit={onConfirm}>
                        <button className="button" type="submit" disabled={busy || refreshing || !selectedSlot || !patientDetailsValid || (!isReschedule && (!pricing || pricing.prices[effectiveChannel] === null))}>
                          {busy ? "Confirming…" : "Confirm Appointment"}
                        </button>
                      </form>
                      {!patientDetailsValid && (
                        <p className="bk-requirement-hint" aria-live="polite">
                          <Icon name="info" size={14} />
                          <span>Complete your contact details and visit reason, then confirm the checkbox to proceed.</span>
                        </p>
                      )}
                      {patientDetailsValid && selectedSlot && !isReschedule && (!pricing || pricing.prices[effectiveChannel] === null) && pricingError && (
                        <p className="bk-requirement-hint" aria-live="polite">
                          <Icon name="warning" size={14} />
                          <span>Pricing unavailable: {pricingError}. <button type="button" className="text-link" onClick={() => { if (doctor?.id && patient) { setPricingError(null); authApi.consultationPrices(doctor.id).then((result) => setPricing(result)).catch((err: unknown) => setPricingError(err instanceof Error ? err.message : 'Failed to load pricing')); } }}>Retry</button></span>
                        </p>
                      )}
                      {patientDetailsValid && selectedSlot && !isReschedule && (!pricing || pricing.prices[effectiveChannel] === null) && !pricingError && (
                        <p className="bk-requirement-hint" aria-live="polite">
                          <Icon name="info" size={14} />
                          <span>Loading consultation price…</span>
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        className="button"
                        type="button"
                        disabled={
                          step === 1 ? !effectiveChannel
                          : step === 2 ? !selectedSlot
                          : !patientDetailsValid
                        }
                        onClick={() => goToStep(Math.min(4, step + 1) as BookingStep)}
                      >
                        Continue
                      </button>
                      {step === 1 && !effectiveChannel && (
                        <p className="bk-requirement-hint" aria-live="polite">
                          <Icon name="info" size={14} />
                          <span>Select a consultation type to continue.</span>
                        </p>
                      )}
                      {step === 2 && !selectedSlot && (
                        <p className="bk-requirement-hint" aria-live="polite">
                          <Icon name="info" size={14} />
                          <span>Choose a date and an available time slot to continue.</span>
                        </p>
                      )}
                      {step === 3 && !patientDetailsValid && (
                        <p className="bk-requirement-hint" aria-live="polite">
                          <Icon name="info" size={14} />
                          <span>Enter a visit reason and confirm your details are correct to continue.</span>
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              {bookingSuccess ? (step === 4 ? <>{confirmationCard}{nextCards}</> : recapCard) : (
                <section className="bk-card" aria-labelledby="bk-step-title">
                  <header className="bk-card-heading">
                    <h2 id="bk-step-title">{step}. {steps[step - 1]}</h2>
                    <p>{step === 1
                      ? "Choose how you would like to meet your doctor."
                      : step === 2
                        ? "Choose an available appointment. Unavailable times cannot be selected."
                        : step === 3
                          ? "Check your contact details so your clinic can reach you."
                          : "Please check every detail before the final confirmation."}</p>
                  </header>

                  {step === 1 && (
                    <div className="bk-consultation-options" role="radiogroup" aria-label="Consultation type">
                      {isReschedule && (
                        <div className="bk-reschedule-locked">
                          <Icon name="shield" size={18} />
                          <span>Consultation type is fixed for rescheduling: {effectiveChannelLabel} · {effectiveVisitKindLabel}</span>
                        </div>
                      )}
                      <label className={`bk-consult-option${effectiveChannel === "in-person" ? " is-selected" : ""}${isReschedule ? " is-disabled" : ""}`}>
                        <input
                          type="radio"
                          name="consultation-type"
                          value="in-person"
                          checked={effectiveChannel === "in-person"}
                          onChange={() => !isReschedule && setConsultationType("in-person")}
                          disabled={isReschedule}
                        />
                        <span className="bk-consult-icon" aria-hidden="true"><Icon name="pin" size={20} /></span>
                        <span className="bk-consult-copy">
                          <strong>In-person consultation</strong>
                          <span>{effectivePlace ? <>Visit <DoctorLocation {...doctor} city={effectivePlace.city} clinicName={effectivePlace.clinicName} streetAddress={effectivePlace.streetAddress} officeNumber={effectivePlace.officeNumber} office={effectivePlace.office} /></> : "Clinic location not listed"}</span>
                          <small>30 minutes{formatFee(isReschedule && originalFee ? Number(originalFee.replace(" KZT", "").replace(/,/g, "")) : (pricing?.prices["in-person"] ?? consultationFee)) ? ` · ${isReschedule && originalFee ? originalFee : formatFee(pricing?.prices["in-person"] ?? consultationFee)}` : ""}</small>
                        </span>
                        {effectiveChannel === "in-person" && <span className="bk-selected-label">Selected</span>}
                      </label>
                      <label className={`bk-consult-option${effectiveChannel === "online" ? " is-selected" : ""}${isReschedule ? " is-disabled" : ""}`}>
                        <input
                          type="radio"
                          name="consultation-type"
                          value="online"
                          checked={effectiveChannel === "online"}
                          onChange={() => !isReschedule && setConsultationType("online")}
                          disabled={isReschedule}
                        />
                        <span className="bk-consult-icon" aria-hidden="true"><Icon name="video" size={20} /></span>
                        <span className="bk-consult-copy">
                          <strong>Online consultation</strong>
                          <span>Video call with {doctorName} at the booked time. Check in online from 30 minutes before.</span>
                          <small>30 minutes{formatFee(isReschedule && originalFee ? Number(originalFee.replace(" KZT", "").replace(/,/g, "")) : pricing?.prices["online"]) ? ` · ${isReschedule && originalFee ? originalFee : formatFee(pricing?.prices["online"])}` : ""}</small>
                        </span>
                        {effectiveChannel === "online" && <span className="bk-selected-label">Selected</span>}
                      </label>
                      {!isReschedule && pricing && <p className="bk-visit-kind">{pricing.visitKind === "follow-up" ? `Follow-up visit: you have seen ${doctorName} before, so the follow-up price applies.` : `First visit with ${doctorName}.`}</p>}
                    </div>
                  )}

                  {step === 2 && (
                    <div className="bk-date-time">
                      <div className="bk-dt-calendar">
                        <AvailabilityCalendar
                          slots={slots}
                          selectedDate={date}
                          onDateChange={(nextDate) => {
                            onDateChange(nextDate);
                          }}
                        />
                      </div>
                      <div className="bk-dt-times">
                        {refreshing && <p className="bk-info" role="status">Refreshing appointment availability…</p>}
                        <p className="bk-selected-line">
                          {selectedDate
                            ? `Selected: ${formatDateInAlmaty(selectedDate, { weekday: "short", day: "numeric", month: "long" })} · Asia/Almaty UTC+5`
                            : "Select a date with available appointments."}
                        </p>
                        {selectedDate && <h3>{formatDateInAlmaty(selectedDate, { weekday: "long", day: "numeric", month: "long" })}</h3>}
                        <TimeSlotGrid
                          slots={groupedSlots}
                          selectedSlotId={selectedSlot?.id}
                          onSelect={onSelectSlot}
                          disabled={busy || refreshing}
                        />
                        <p className="bk-info">
                          All times use Asia/Almaty (UTC+5). {selectedTime ? `Selected: ${selectedTime}. ` : ""}
                          Your appointment is not booked until you confirm the review step.
                        </p>
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="bk-patient-details">
                      <div className="bk-patient-info-display">
                        <div className="bk-info-row">
                          <span className="bk-info-label">First Name</span>
                          <span className="bk-info-value">{patient?.firstName ?? ""}</span>
                        </div>
                        <div className="bk-info-row">
                          <span className="bk-info-label">Last Name</span>
                          <span className="bk-info-value">{patient?.lastName ?? ""}</span>
                        </div>
                        <div className="bk-info-row">
                          <span className="bk-info-label">Email Address</span>
                          <span className="bk-info-value">{patient?.email ?? ""}</span>
                          {!emailValid && <span className="bk-info-warning" aria-live="polite">A valid email address is required in your profile.</span>}
                        </div>
                        <div className="bk-info-row">
                          <span className="bk-info-label">Phone Number</span>
                          <span className="bk-info-value">{patient?.phone ?? "Not provided"}</span>
                        </div>
                      </div>
                      {isReschedule ? <div className="bk-patient-info-display">
                        <div className="bk-info-row"><span className="bk-info-label">Reason for visit</span><span className="bk-info-value">{rescheduleFrom?.visitPurpose || "Not provided"}</span></div>
                        <p className="bk-field-hint">You are changing the appointment time. Your original visit details are preserved.</p>
                      </div> : <div className="bk-field">
                        <label htmlFor="bk-visit-purpose">Reason for visit *</label>
                        <input id="bk-visit-purpose" value={visitPurpose} onChange={event => onVisitPurposeChange(event.target.value)} maxLength={300} required aria-required="true" aria-describedby="bk-reason-hint" />
                        <small className="bk-field-hint" id="bk-reason-hint">A short reason is required to submit this booking.</small>
                      </div>}
                      <label className="bk-confirm-checkbox">
                        <input
                          type="checkbox"
                          checked={detailsConfirmed}
                          onChange={(event) => setDetailsConfirmed(event.target.checked)}
                        />
                        <span>These details are correct for my appointment.</span>
                      </label>
                    </div>
                  )}

                  {step === 4 && (
                    <div className="bk-review">
                      {selectedSlot && <AppointmentSummary
                        doctorName={doctorName}
                        specialty={doctor.category.name}
                        slot={selectedSlot}
                        patient={patient ?? undefined}
                        consultationType={effectiveConsultationType ?? undefined}
                        purpose={visitPurpose.trim()}
                        fee={fee}
                        place={effectivePlace}
                      />}
                      <div className="bk-info">
                        <strong>Ready to confirm?</strong>
                        <span>Your appointment is saved only after you choose Confirm Appointment.</span>
                      </div>
                    </div>
                  )}

                  {error && step === 4 && (
                    <div className="alert error bk-booking-error" role="alert">
                      <strong>Appointment could not be confirmed.</strong>
                      <span>{error}</span>
                      <button className="text-link" type="button" onClick={(event) => {
                        const form = event.currentTarget.closest(".bk-layout")?.querySelector<HTMLFormElement>(".bk-action-form");
                        form?.requestSubmit();
                      }}>Try again</button>
                    </div>
                  )}
                  {error && step !== 4 && (
                    <div className="alert error bk-booking-error" role="alert">{error}</div>
                  )}
                </section>
              )}
            </div>

            <aside className="bk-side">
              <nav className="bk-vsteps" aria-label="Booking steps">
                <div className="bk-vsteps-head" role="progressbar" aria-label="Booking progress" aria-valuemin={1} aria-valuemax={4} aria-valuenow={bookingSuccess ? 4 : step}>
                  <span>Your progress</span>
                  <strong>Step {bookingSuccess ? 4 : step} of 4</strong>
                </div>
                <ol>
                    {steps.slice(0, 4).map((label, index) => {
                    const number = (index + 1) as BookingStep;
                    const status = getStepStatus(number);
                    const content = (
                      <>
                        <span className="bk-vstep-icon" aria-hidden="true">
                          <Icon name={status === "completed" ? "check" : stepIcons[index]} size={18} />
                        </span>
                        <span className="bk-vstep-copy">
                          <span className="bk-vstep-label">{label}</span>
                          <span className="bk-vstep-hint">
                            {status === "unavailable" ? "Complete previous steps" : status === "upcoming" ? `Step ${number}` : stepHints[index]}
                          </span>
                        </span>
                        <span className="sr-only">{status}</span>
                      </>
                    );
                    const canClick = status === "completed" || status === "upcoming";
                    return (
                      <li key={label} className={`bk-vstep is-${status}`} aria-current={status === "current" ? "step" : undefined}>
                        {canClick ? (
                          <button
                            type="button"
                            className="bk-vstep-row"
                            onClick={() => handleStepClick(number)}
                            title={status === "completed" ? `Go back to ${label}` : `Go to ${label}`}
                            disabled={!canClick}
                          >
                            {content}
                          </button>
                        ) : (
                          <div className="bk-vstep-row">{content}</div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>
              <section className="bk-summary bk-card" aria-label="Your appointment">
                <h2>Your appointment</h2>
                <div className="bk-summary-doctor">
                  <div className="bk-summary-avatar" aria-hidden="true">{initials(doctor.user?.firstName, doctor.user?.lastName)}</div>
                  <div><strong>{doctorName}</strong><span>{doctor.category.name}</span></div>
                </div>
                {summarySlot && (
                  <div className="bk-summary-time">
                    <strong>{formatFullDate(slotDateInAlmaty(summarySlot.startAt))} · {summaryTime}</strong>
                    <span>Asia/Almaty · UTC+5</span>
                  </div>
                )}
                {bookingSuccess ? (
                  <>
                    {bookingSuccess.office && <p className="bk-summary-clinic">{bookingSuccess.office}</p>}
                    {bookingSuccess.fee && <p className="bk-summary-price">{bookingSuccess.fee}</p>}
                    <p className="bk-summary-footnote">Confirmed · Booking ID {bookingSuccess.reference}</p>
                  </>
                ) : (
                  <>
                    {office && doctor && <p className="bk-summary-clinic"><DoctorLocation {...doctor} /></p>}
                    {fee && <p className="bk-summary-price">{fee}</p>}
                    <p className="bk-summary-footnote">Not confirmed yet. Review and confirm in step 4.</p>
                  </>
                )}
              </section>
            </aside>
          </div>
        ) : null}
      </div>
    </div>
  );
}