import { FormEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, authApi, FrontDeskAppointment, Receipt } from "../lib/api";
import WalkInSlotPicker, { PickedSlot } from "../components/WalkInSlotPicker";
import "../styles/frontDesk.css";
import { isValidPhone } from "../lib/iin";
import { ReceiptDialog } from "../components/ReceiptView";
import { ActionFeedback } from "../components/ActionFeedback";
import { SearchableSelect } from "../components/SearchableSelect";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" }).format(new Date());
const dateText = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Almaty" }).format(new Date(value));
const shortDay = (day: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Almaty" }).format(new Date(`${day}T12:00:00+05:00`));
/** Moves a YYYY-MM-DD day by whole days in Almaty time. */
const shiftDay = (day: string, days: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" }).format(new Date(Date.parse(`${day}T12:00:00+05:00`) + days * 86_400_000));
type StatusFilter = "all" | "BOOKED" | "OCCUPIED";
const timeText = (value: string) => new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: "Asia/Almaty" }).format(new Date(value));

/** Check-in opens 30 minutes before the visit and closes when it ends (same rule as the API). */
const checkInOpen = (appointment: FrontDeskAppointment, now = Date.now()) =>
  Date.parse(appointment.startAt) - now <= 30 * 60_000 && Date.parse(appointment.endAt) > now;

type FrontDeskView = "appointments" | "walk-in";

export default function FrontDeskPage({ view = "appointments" }: { view?: FrontDeskView }) {
  const [query, setQuery] = useState("");
  const [appointments, setAppointments] = useState<FrontDeskAppointment[]>([]);
  const [day, setDay] = useState(today);
  const [dayList, setDayList] = useState<FrontDeskAppointment[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [specialty, setSpecialty] = useState("");
  const [clinicSpecialties, setClinicSpecialties] = useState<string[]>([]);
  const [specialtiesError, setSpecialtiesError] = useState("");
  const [specialtiesRetry, setSpecialtiesRetry] = useState(0);
  // Every active specialty is offered, also ones with no visits on the chosen day.
  useEffect(() => {
    if (view !== "appointments") return;
    let active = true;
    setSpecialtiesError("");
    api<{ categories: Array<{ name: string }> }>("/categories")
      .then((result) => { if (active) setClinicSpecialties(result.categories.map((item) => item.name)); })
      .catch((cause: unknown) => { if (active) setSpecialtiesError(cause instanceof Error ? cause.message : "Could not load specialties."); });
    return () => { active = false; };
  }, [view, specialtiesRetry]);
  const [selected, setSelected] = useState<FrontDeskAppointment | null>(null);
  const [patient, setPatient] = useState<{ firstName: string; lastName: string; iin: string; email: string; phone: string | null }>({ firstName: "", lastName: "", iin: "", email: "", phone: "" });
  const [picked, setPicked] = useState<PickedSlot | null>(null);
  const [pickerRefresh, setPickerRefresh] = useState(0);
  const [purpose, setPurpose] = useState("Walk-in consultation");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [message, setMessage] = useState("");
  const [walkInConfirmation, setWalkInConfirmation] = useState<{ patientName: string; doctorName: string; specialty: string; office: string; startAt: string; endAt: string; status: string; reference: string; slotId: string } | null>(null);
  const [error, setError] = useState("");
  const [iinError, setIinError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [appointmentFeedback, setAppointmentFeedback] = useState<{ id: string; variant: "success" | "error"; message: string } | null>(null);
  const [confirmationError, setConfirmationError] = useState("");
  const walkInCard = useRef<HTMLElement>(null);
  // The walk-in card ends at the bottom of the window, whatever the screen height, so nothing needs page scrolling.
  useLayoutEffect(() => {
    const card = walkInCard.current;
    if (view !== "walk-in" || !card) return;
    // 16px matches the content padding left under the card on this page.
    const fit = () => card.style.setProperty("--walkin-h", `${Math.max(420, Math.floor(window.innerHeight - (card.getBoundingClientRect().top + window.scrollY) - 16))}px`);
    fit();
    const frame = requestAnimationFrame(fit);
    // Content above the card (banner, alerts) can settle after the first paint; refit whenever it moves.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    const page = card.closest(".front-desk-page");
    if (observer && page) Array.from(page.children).forEach((child) => { if (child !== card.parentElement) observer.observe(child); });
    window.addEventListener("resize", fit);
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener("resize", fit); };
  }, [view, message, error]);
  const [busy, setBusy] = useState(false);

  const loadAppointments = useCallback(async () => {
    const search = query.trim();
    try {
      const result = (await authApi.frontDeskAppointments(search, day)).appointments;
      setAppointments(result);
      // The banner numbers always describe the chosen day, also while a search shows other dates.
      if (!search) setDayList(result);
      setError("");
    }
    catch (cause: unknown) { setError(cause instanceof Error ? cause.message : "Unable to load appointments."); }
  }, [query, day]);
  const searching = Boolean(query.trim());
  const specialties = Array.from(new Set([...clinicSpecialties, ...appointments.map((item) => item.doctor.specialty)])).sort((a, b) => a.localeCompare(b));
  const specialtyCount = (name: string) => appointments.filter((item) => item.doctor.specialty === name && (statusFilter === "all" || item.status === statusFilter)).length;
  const bySpecialty = appointments.filter((item) => !specialty || item.doctor.specialty === specialty);
  const visible = bySpecialty.filter((item) => statusFilter === "all" || item.status === statusFilter);
  const statusCount = (status: StatusFilter) => bySpecialty.filter((item) => status === "all" || item.status === status).length;
  const isToday = day === today();

  useEffect(() => { void loadAppointments(); }, [loadAppointments]);

  async function lookup(event?: FormEvent) {
    event?.preventDefault(); setError(""); setMessage("");
    setIinError("");
    if (!/^\d{12}$/.test(patient.iin)) { setIinError("IIN must contain exactly 12 digits."); return; }
    setBusy(true);
    try { const result = await authApi.frontDeskLookup(patient.iin); setPatient((current) => ({ ...current, ...result.patient })); setMessage("Existing patient found. Their record will be reused."); }
    catch (cause: unknown) { if (cause instanceof Error && /not found/i.test(cause.message)) setMessage("No existing patient found. Complete the form to register a new patient."); else {setMessage("");setError(cause instanceof Error?cause.message:"Patient lookup failed.");} }
    finally { setBusy(false); }
  }

  async function register(event: FormEvent) {
    event.preventDefault();
    setWalkInConfirmation(null); setConfirmationError("");
    if (!picked) { setError("Choose a free time with a doctor first."); return; }
    setPhoneError("");
    if (patient.phone && !isValidPhone(patient.phone)) { setPhoneError("Enter a valid phone number."); return; }
    setBusy(true); setError(""); setMessage(""); setReceipt(null);
    try {
      const result = await authApi.frontDeskWalkIn({ ...patient, phone: patient.phone || undefined, doctorId: picked.doctorId, slotId: picked.slotId, visitPurpose: purpose });
      setWalkInConfirmation({ patientName: `${patient.firstName} ${patient.lastName}`, doctorName: picked.doctorName, specialty: picked.specialty, office: picked.office || "Location not listed", startAt: picked.startAt, endAt: picked.endAt, status: result.slot.status, reference: result.reference, slotId: result.slot.id });
      setPicked(null);
      setPickerRefresh((value) => value + 1);
      setPatient({ firstName: "", lastName: "", iin: "", email: "", phone: "" });
      setPurpose("Walk-in consultation");
      await loadAppointments();
      if (result.slot.status === "OCCUPIED") setReceipt((await authApi.receipt(result.slot.id)).receipt);
    } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : "Walk-in registration failed."); }
    finally { setBusy(false); }
  }

  async function checkIn(appointment: FrontDeskAppointment) {
    setBusy(true); setError(""); setMessage(""); setAppointmentFeedback(null); setReceipt(null);
    try { const result = await authApi.checkInAppointment(appointment.id); setAppointmentFeedback({id:appointment.id,variant:"success",message:`Check-in confirmed for ${result.reference}.`}); setReceipt((await authApi.receipt(appointment.id)).receipt); await loadAppointments(); }
    catch (cause: unknown) { setAppointmentFeedback({id:appointment.id,variant:"error",message:cause instanceof Error?cause.message:"Check-in failed."}); }
    finally { setBusy(false); }
  }

  async function openReceipt(appointment: FrontDeskAppointment) {
    setError(""); setAppointmentFeedback(null);
    try { setReceipt((await authApi.receipt(appointment.id)).receipt); }
    catch (cause: unknown) { setAppointmentFeedback({id:appointment.id,variant:"error",message:cause instanceof Error?cause.message:"Receipt is not available."}); }
  }

  async function openWalkInReceipt() {
    if (!walkInConfirmation) return;
    if (walkInConfirmation.status !== "OCCUPIED") { setConfirmationError("The receipt is available after check-in."); return; }
    setConfirmationError("");
    try { setReceipt((await authApi.receipt(walkInConfirmation.slotId)).receipt); }
    catch (cause: unknown) { setConfirmationError(cause instanceof Error?cause.message:"Receipt is not available."); }
  }

  return <main className={`front-desk-page${view === "walk-in" ? " is-walkin" : ""}`}>
    <header className={`front-desk-heading fdk-banner${view === "walk-in" ? " is-slim" : ""}`}>
      <div className="fdk-banner-copy">{view === "walk-in" ? <><h1>Walk-in registration</h1><p>Register a patient who arrived without a booking and give them the next free time.</p></> : <><h1>Front desk</h1><p>Find appointments and confirm arrivals.</p></>}</div>
      {view === "walk-in" ? <Link className="fdk-banner-link" to="/front-desk">Today’s appointments</Link> : <dl className="fdk-stats">
        <div><dt>{isToday ? "Today’s visits" : `Visits · ${shortDay(day)}`}</dt><dd>{dayList.length}</dd></div>
        <div><dt>Waiting to check in</dt><dd>{dayList.filter((item) => item.status === "BOOKED").length}</dd></div>
        <div><dt>Checked in</dt><dd>{dayList.filter((item) => item.status === "OCCUPIED").length}</dd></div>
      </dl>}
    </header>
    {message && view === "appointments" && <div className="front-desk-alert success" role="status">{message}</div>}
    {error && view !== "walk-in" && <div id="fd-form-error" className="front-desk-alert alert error" role="alert">{error}</div>}
    <div className={view === "walk-in" ? "fdk-walkin-layout" : "fdk-appointments-layout"}>
      {view === "appointments" && <section className="front-desk-card"><div className="fdk-section-head"><h2>Appointments</h2><Link className="fdk-walkin-link" to="/front-desk/walk-in">+ Walk-in</Link></div><p className="front-desk-muted">{searching ? "Matches from all dates, newest first." : `Booked and checked-in visits for ${isToday ? "today" : shortDay(day)}, in time order.`}</p><form className="front-desk-search" onSubmit={(event) => { event.preventDefault(); void loadAppointments(); }}><input aria-label="Search appointments" placeholder="Patient, reference, or IIN" value={query} onChange={(event) => setQuery(event.target.value)} /><button className="button" type="submit">Search</button></form>
        <div className="fdk-toolbar">
          {searching
            ? <button type="button" className="fdk-today" onClick={() => setQuery("")}>← Back to {isToday ? "today" : shortDay(day)}</button>
            : <div className="fdk-day" role="group" aria-label="Day">
              <button type="button" className="fdk-day-step" aria-label="Previous day" onClick={() => setDay((value) => shiftDay(value, -1))}>‹</button>
              <label className="sr-only" htmlFor="fdk-day">Day</label>
              <input id="fdk-day" type="date" value={day} onChange={(event) => { if (event.target.value) setDay(event.target.value); }} />
              <button type="button" className="fdk-day-step" aria-label="Next day" onClick={() => setDay((value) => shiftDay(value, 1))}>›</button>
              {!isToday && <button type="button" className="fdk-today" onClick={() => setDay(today())}>Today</button>}
            </div>}
          <div className="fdk-status-filter" role="group" aria-label="Status">
            {([["all", "All"], ["BOOKED", "Waiting"], ["OCCUPIED", "Checked in"]] as Array<[StatusFilter, string]>).map(([key, label]) => <button type="button" key={key} aria-pressed={statusFilter === key} onClick={() => setStatusFilter(key)}>{label} <span>{statusCount(key)}</span></button>)}
          </div>
          <div className="fdk-specialty">
            <SearchableSelect label="Specialty" value={specialty} options={[{ value: "", label: "All specialties" }, ...specialties.map(name => ({ value: name, label: name, description: `${specialtyCount(name)} visits` }))]} onChange={setSpecialty} placeholder="All specialties" searchPlaceholder="Search specialties…" />
            {specialtiesError&&<p className="fdk-filter-error" role="alert">The full specialty list is unavailable. <button type="button" onClick={()=>setSpecialtiesRetry(value=>value+1)}>Retry</button></p>}
          </div>
          {(specialty || statusFilter !== "all") && <button type="button" className="fdk-today" onClick={() => { setSpecialty(""); setStatusFilter("all"); }}>Clear filters</button>}
        </div>
        {visible.length > 0 && <div className="fdk-list-head" aria-hidden="true"><span /><span>Patient</span><span>Doctor</span><span>Date &amp; time</span><span>Reference</span><span>Status</span></div>}
        <div className="front-desk-list">{visible.length ? visible.map((appointment) => <article className={`front-desk-appointment${selected?.id === appointment.id ? " selected" : ""}`} key={appointment.id} onClick={() => {setSelected(appointment);if(selected?.id!==appointment.id)setAppointmentFeedback(null);}}>
          <span className="fdk-avatar" aria-hidden="true">{(appointment.patient?.name ?? "?").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span>
          <div className="fdk-info">
            <strong>{appointment.patient?.name ?? "Unknown patient"}</strong>
            <span className="fdk-meta">{appointment.doctor.name}</span>
            <span className="fdk-when">{dateText(appointment.startAt)} · {timeText(appointment.startAt)}</span>
            <span className="fdk-ref">{appointment.reference}</span>
          </div>
          <div className="fdk-actions">
            <b className={`front-desk-status ${appointment.status.toLowerCase()}`}>{appointment.status === "OCCUPIED" ? "Checked in" : appointment.status === "BOOKED" ? "Booked" : appointment.status}</b>
            {appointment.status === "OCCUPIED" && <button className="fdk-receipt-btn" type="button" disabled={busy} onClick={(event) => { event.stopPropagation(); void openReceipt(appointment); }}>Receipt</button>}
            {appointment.status === "BOOKED" && (checkInOpen(appointment)
              ? <button className="fdk-checkin" type="button" disabled={busy} onClick={(event) => { event.stopPropagation(); void checkIn(appointment); }}>Check in</button>
              : Date.parse(appointment.endAt) <= Date.now()
                ? <span className="fdk-checkin-later">Missed</span>
                : <span className="fdk-checkin-later">Check-in from {timeText(new Date(Date.parse(appointment.startAt) - 30 * 60_000).toISOString())}</span>)}
          </div>
          {appointmentFeedback?.id===appointment.id&&<ActionFeedback variant={appointmentFeedback.variant}>{appointmentFeedback.message}</ActionFeedback>}
        </article>) : <p className="front-desk-empty">{appointments.length ? "No visits match these filters." : searching ? "No appointments match this search." : `No booked or checked-in visits ${isToday ? "today" : `on ${shortDay(day)}`}.`}</p>}</div>
      </section>}
      {view === "walk-in" && !walkInConfirmation && <section ref={walkInCard} className="front-desk-card fdk-walkin" aria-label="Register walk-in patient">
        <form onSubmit={register} className="front-desk-form" aria-describedby={error ? "fd-form-error" : undefined}>
          {error&&<div id="fd-form-error"><ActionFeedback variant="error">{error}</ActionFeedback></div>}
          {/* The card fills one screen: Patient on top, Confirm at the bottom, only the doctor list scrolls. */}
          <div className="fdk-walkin-side">
          <fieldset className="fdk-step is-patient">
            <legend className="sr-only">Patient</legend>
            <h3 className="fdk-step-title" aria-hidden="true"><span className="fdk-step-number">1</span>Patient</h3>
            <div className="front-desk-inline"><label>IIN<input required inputMode="numeric" maxLength={12} placeholder="12 digits — finds an existing patient" value={patient.iin} aria-invalid={Boolean(iinError)} aria-describedby={iinError?"fd-iin-error":undefined} onChange={(event) => {setIinError("");setPatient({ ...patient, iin: event.target.value.replace(/\D/g, "").slice(0, 12) });}} />{iinError&&<small id="fd-iin-error" className="field-error" role="alert">{iinError}</small>}</label><button className="button button-outline" type="button" disabled={busy} onClick={() => void lookup()}>Find patient</button></div>
            {message&&<ActionFeedback>{message}</ActionFeedback>}
            <div className="front-desk-two"><label>First name<input required value={patient.firstName} onChange={(event) => setPatient({ ...patient, firstName: event.target.value })} /></label><label>Last name<input required value={patient.lastName} onChange={(event) => setPatient({ ...patient, lastName: event.target.value })} /></label></div>
            <div className="front-desk-two is-stacked"><label>Email<input type="email" value={patient.email} onChange={(event) => setPatient({ ...patient, email: event.target.value })} /></label><label>Phone<input value={patient.phone ?? ""} aria-invalid={Boolean(phoneError)} aria-describedby={phoneError?"fd-phone-error":undefined} onChange={(event) => {setPhoneError("");setPatient({ ...patient, phone: event.target.value });}} />{phoneError&&<small id="fd-phone-error" className="field-error" role="alert">{phoneError}</small>}</label></div>
          </fieldset>
          <fieldset className="fdk-step is-confirm">
            <legend className="sr-only">Confirm</legend>
            <h3 className="fdk-step-title" aria-hidden="true"><span className="fdk-step-number">3</span>Confirm</h3>
            {picked ? (
              <div className="fdk-picked">
                <span className="fdk-picked-time">{timeText(picked.startAt)}</span>
                <div><strong>{picked.doctorName}</strong><small>{picked.specialty}{picked.office ? ` · ${picked.office}` : ""} · {dateText(picked.startAt)}</small></div>
                <button type="button" className="fdk-picked-clear" onClick={() => setPicked(null)}>Change</button>
              </div>
            ) : null}
            <label className="fdk-purpose">Visit purpose<textarea required value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={300} rows={1} /></label>
            <button className="button" disabled={busy || !picked}>{busy ? "Saving…" : picked ? `Register and book ${timeText(picked.startAt)}` : "Register and book"}</button>
          </fieldset>
          </div>
          <fieldset className="fdk-step is-doctor">
            <legend className="sr-only">Doctor and time</legend>
            <h3 className="fdk-step-title" aria-hidden="true"><span className="fdk-step-number">2</span>Doctor and time</h3>
            <WalkInSlotPicker value={picked} onChange={setPicked} refreshKey={pickerRefresh} disabled={busy} />
          </fieldset>
        </form></section>}
      {walkInConfirmation && view === "walk-in" && <section className="front-desk-card fdk-walkin-result" aria-labelledby="fdk-walkin-result-title">
        <ActionFeedback><strong id="fdk-walkin-result-title">Walk-in registered</strong><p>{walkInConfirmation.patientName} · {walkInConfirmation.doctorName} · {dateText(walkInConfirmation.startAt)} at {timeText(walkInConfirmation.startAt)} · {walkInConfirmation.reference}</p></ActionFeedback>
        {confirmationError&&<ActionFeedback variant="error">{confirmationError}</ActionFeedback>}
        <div className="fdk-walkin-result-actions"><button className="button button-outline" type="button" onClick={()=>void openWalkInReceipt()}>View receipt</button><button className="button" type="button" onClick={()=>{setWalkInConfirmation(null);setConfirmationError("");}}>Register another</button></div>
      </section>}
    </div>
    {receipt && <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />}
  </main>;
}
