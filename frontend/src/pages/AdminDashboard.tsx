import { FormEvent, ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { AdminDoctorRecord, AdminMetrics, api, authApi } from "../lib/api";
import { updateAppClock } from "../lib/appClock";
import { formatInClinic } from "../lib/almaty";
import { AdminStat } from "../components/AdminStat";
import { Icon } from "../components/Icons";
import { formatOffset } from "../components/DemoTimeBadge";
import { ActionFeedback } from "../components/ActionFeedback";
import React from "react";
import "../styles/adminOperations.css";
import "../styles/adminPortal.css";

type AdminAppointment = { id: string; patient: string; doctor: string; specialty: string; date: string; status: string; purpose?: string | null };
type TimeState = { now: string; realNow: string; offsetMinutes: number; offsetMs?: number; enabled: boolean };
type TimeResult = TimeState & { released: number | null; reminders: number | null; warnings?: string[] };
type Stats = { period?: string; totalVisits: number; utilization: number | null; noShowRate: number | null; newPatients: number; returningPatients: number; timeSeries: { period: string; visits: number }[]; bySpecialty: { name: string; visits: number }[]; byOffice: { name: string; visits: number }[]; doctorWorkload: { doctorId: string; doctorName: string; specialty: string; bookedCount: number; completedCount: number; bookedMinutes: number; availableMinutes: number; utilization: number | null; averageAppointmentsPerWorkingDay: number; cancelled?: number; expired?: number }[] };
type Category = { id: string; name: string; active: boolean; _count: { doctors: number } };
type DoctorChoice = { id: string; name: string; specialty?: string; locationId: string | null; office: string | null };
type RefLocation = { id: string; name: string; city: string; address: string; active: boolean; _count: { doctors: number }; kind: "city" | "clinic" | "floor" | "office"; parentId: string | null; usage?: { doctors: number; slots: number } };
type ReferenceAudit = { id: string; entity: string; entityId: string; action: string; createdAt: string; actor: { firstName: string; lastName: string } | null; oldValue: unknown; newValue: unknown };

const TZ = "Asia/Almaty";
const dateLong = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const dayShort = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ });
const timeShort = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
const weekdayOf = (value: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: TZ }).format(new Date(value));
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const initials = (name: string) => name.replace(/^Dr\.\s*/, "").split(" ").map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase();
const money = (n: number) => new Intl.NumberFormat("en-US").format(n) + " KZT";
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const priorDay = (value: string, days: number) => { const date = new Date(value + "T12:00:00+05:00"); date.setUTCDate(date.getUTCDate() - days); return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(date); };
const isoStart = (date: string) => new Date(date + "T00:00:00+05:00").toISOString();
const show = (value: string) => formatInClinic(value, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const toLocalInput = (iso: string) => new Date(Date.parse(iso) + 5 * 3600e3).toISOString().slice(0, 16);

const timeSteps = [
  { label: "+10 min", minutes: 10, hint: "Auto-release after a missed check-in" },
  { label: "+30 min", minutes: 30, hint: "Check-in window, walk-in rule" },
  { label: "+1 hour", minutes: 60, hint: "" },
  { label: "+2 hours", minutes: 120, hint: "2-hour reminder" },
  { label: "+1 day", minutes: 1440, hint: "24-hour reminder, next day's visits" },
  { label: "−1 hour", minutes: -60, hint: "" },
];

function periodLabel(value: string, period: "day" | "week" | "month") {
  if (/^\d{4}-\d{2}$/.test(value)) return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "-01T00:00:00Z"));
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    const label = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(value.slice(0, 10) + "T00:00:00Z"));
    return period === "month" ? new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value.slice(0, 10) + "T00:00:00Z")) : label;
  }
  return value;
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

const dateTimeLabel = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", hourCycle: "h23", timeZone: "Asia/Almaty" }).format(new Date(value));

function MiniBars({ label, values }: { label: string; values: { name: string; visits: number }[] }) {
  const max = Math.max(1, ...values.map((item) => item.visits));
  if (values.length === 0) return <p className="ad-empty-state">No visits in this period.</p>;
  return <figure className="ad-mini-chart" aria-label={label}>
    <ShowMore limit={8} noun="row" items={values} render={items => <ul>{items.map(item => <li key={item.name}><span title={item.name}>{item.name}</span><span className="ad-bar-track"><span className="ad-bar" style={{ width: (item.visits / max * 100) + "%" }} /></span><strong>{item.visits}</strong></li>)}</ul>} />
  </figure>;
}

function ShowMore<T>({ items, limit, noun, render }: { items: T[]; limit: number; noun: string; render: (items: T[]) => ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  return <>
    {render(shown)}
    {items.length > limit && <button className="ad-mini ad-show-more" type="button" aria-expanded={all} onClick={() => setAll(v => !v)}>{all ? "Show fewer" : `Show all ${plural(items.length, noun)}`}</button>}
  </>;
}

function DataTable({ headings, rows, renderRows, wide }: { headings: string[]; rows: string[][]; renderRows?: ReactNode; wide?: boolean }) {
  return <div className={`table-wrap${wide ? " ad-scroll" : ""}`}><table className={`admin-table${wide ? " is-wide" : ""}`}><thead><tr>{headings.map(item => <th key={item}>{item}</th>)}</tr></thead><tbody>{renderRows ?? rows.map((row, index) => <tr key={index}>{row.map((value, cell) => <td key={cell}>{value}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <p className="ad-empty-state">No records available.</p>}</div>;
}

const initialsFn = (name: string) => name.replace(/^Dr\.\s*/, "").split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "?";
function Badge({ text, tone = "blue" }: { text: string; tone?: "blue" | "violet" | "green" | "amber" | "pink" | "grey" }) {
  return <span className={`ad-badge is-${tone}`} aria-hidden="true">{text}</span>;
}

type TimelineItem = { id: string; at: string; tone: "green" | "red" | "blue" | "amber" | "grey"; chip?: string; title: ReactNode; meta: string; change?: ReactNode };
function Timeline({ items }: { items: TimelineItem[] }) {
  return <ol className="ad-timeline">{items.map(item => <li key={item.id} className={`is-${item.tone}`}>
    <span className="ad-timeline-mark" aria-hidden="true">{item.chip ?? ""}</span>
    <div className="ad-timeline-body"><p className="ad-timeline-title">{item.title}</p><p className="ad-timeline-meta">{item.meta}</p>{item.change && <p className="ad-timeline-change">{item.change}</p>}</div>
  </li>)}</ol>;
}

function ChangeText({ text }: { text: string }) {
  const [before, after] = text.split(" → ");
  return after !== undefined ? <> <span className="ad-old">{before.replace(/^Price: /, "")}</span> <span aria-hidden="true">→</span> <span className="sr-only">to</span> <strong>{after}</strong></> : <>{text}</>;
}

function referenceChange(oldValue: unknown, newValue: unknown) {
  const read = (value: unknown) => { if (!value || typeof value !== "object") return ""; const record = value as { name?: unknown; active?: unknown }; return [record.name !== undefined ? String(record.name) : "", record.active !== undefined ? (record.active ? "active" : "inactive") : ""].filter(Boolean).join(", "); };
  const before = read(oldValue); const after = read(newValue);
  return before ? before + " → " + after : after;
}

function referenceAction(action: string, entity: string) {
  if (entity === "doctor-office") return action === "chosen-by-doctor" ? "chose their own office" : "assigned a doctor's office";
  const thing = entity === "category" ? "a specialty" : entity === "location" ? "a location" : entity;
  const verb = ({ created: "added", renamed: "renamed", moved: "moved", updated: "updated", deactivated: "deactivated", reactivated: "reactivated" } as Record<string, string>)[action] ?? action;
  return verb + " " + thing;
}

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Single source of truth: tab state derived from URL
  const queryTab = searchParams.get("tab");
  const tab = (queryTab === "statistics" || queryTab === "time" ? queryTab : "overview") as "overview" | "statistics" | "time";

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [appointments, setAppointments] = useState<AdminAppointment[]>([]);
  const [doctors, setDoctors] = useState<AdminDoctorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Statistics state
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsError, setStatsError] = useState("");
  const [statsBusy, setStatsBusy] = useState(false);
  const [from, setFrom] = useState(priorDay(today(), 6));
  const [to, setTo] = useState(today());
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const [workloadSort, setWorkloadSort] = useState<"bookedMinutes" | "utilization" | "doctorName">("bookedMinutes");
  const [workloadPage, setWorkloadPage] = useState(1);
  const getWorkloadPageSize = () => typeof window !== "undefined" && window.innerWidth <= 640 ? 4 : 8;
  const [workloadPageSize, setWorkloadPageSize] = useState(getWorkloadPageSize);

  // Time control state
  const [timeState, setTimeState] = useState<TimeState | null>(null);
  const [timeBusy, setTimeBusy] = useState(false);
  const [exact, setExact] = useState("");
  const [timeError, setTimeError] = useState("");
  const [timeMessage, setTimeMessage] = useState("");
  const [timeWarnings, setTimeWarnings] = useState<string[]>([]);
  const [activeAction, setActiveAction] = useState<"header" | "steps" | "exact">("header");
  const feedbackRef = useRef<HTMLDivElement>(null);
  const receivedAt = useRef(performance.now());

  // Reference data state
  const [categories, setCategories] = useState<Category[]>([]);
  const [referenceDoctors, setReferenceDoctors] = useState<DoctorChoice[]>([]);
  const [locations, setLocations] = useState<RefLocation[]>([]);
  const [referenceAudits, setReferenceAudits] = useState<ReferenceAudit[]>([]);
  const [refError, setRefError] = useState("");
  const [refBusy, setRefBusy] = useState(false);
  const [refTab, setRefTab] = useState<"categories" | "locations" | "doctors">("categories");
  const [categoryName, setCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [categoryNotice, setCategoryNotice] = useState<{ id: string; message: string; error?: boolean } | null>(null);
  const categoryEditorInput = useRef<HTMLInputElement>(null);

  // Load overview data
  useEffect(() => {
    void (async () => {
      try {
        setLoading(true);
        setError("");
        const [metricResult, appointmentResult, doctorResult] = await Promise.all([
          authApi.adminMetrics(),
          authApi.adminAppointments().catch(() => ({ appointments: [] })),
          authApi.adminDoctors().catch(() => ({ doctors: [] })),
        ]);
        setMetrics(metricResult);
        setAppointments(appointmentResult.appointments);
        setDoctors(doctorResult.doctors);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load platform metrics.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Load statistics when tab is active
  const loadStats = useCallback(async () => {
    if (!from || !to) { setStatsError("Choose both dates."); return; }
    setStatsBusy(true);
    setStatsError("");
    try {
      const end = new Date(to + "T00:00:00+05:00"); end.setUTCDate(end.getUTCDate() + 1);
      const result = await api<Stats>("/manager/statistics?from=" + encodeURIComponent(isoStart(from)) + "&to=" + encodeURIComponent(end.toISOString()) + "&period=" + period);
      setStats(result);
    } catch {
      setStatsError("Could not load statistics. Retry.");
    } finally { setStatsBusy(false); }
  }, [from, to, period]);

  useEffect(() => { if (tab === "statistics") void loadStats(); }, [loadStats, tab]);
  useEffect(() => { setWorkloadPage(1) }, [workloadSort, from, to, period, workloadPageSize]);

  // Load time state
  useEffect(() => {
    if (tab !== "time") return;
    api<TimeState>("/time").then((value) => {
      receivedAt.current = performance.now();
      updateAppClock(value);
      setTimeState(value);
      setExact(toLocalInput(value.now));
    }).catch(() => setTimeError("Could not read the server time."));
  }, [tab]);

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (tab !== "time") return;
    const timer = window.setInterval(() => { setTick(t => t + 1); }, 1000);
    return () => window.clearInterval(timer);
  }, [tab]);

  // Load reference data when tab is active
  const loadReference = useCallback(async () => {
    setRefBusy(true);
    setRefError("");
    try {
      const [c, l, d, a] = await Promise.all([
        api<{ categories: Category[] }>("/manager/reference/categories"),
        api<{ locations: RefLocation[] }>("/manager/reference/locations"),
        api<{ doctors: DoctorChoice[] }>("/manager/doctors"),
        api<{ audits: ReferenceAudit[] }>("/manager/reference/audit"),
      ]);
      setCategories(c.categories);
      setLocations(l.locations);
      setReferenceDoctors(d.doctors);
      setReferenceAudits(a.audits);
    } catch {
      setRefError("Could not load this information. Retry.");
    } finally { setRefBusy(false); }
  }, []);

  useEffect(() => { if (tab === "statistics") void loadReference(); }, [loadReference, tab]);

  // Time control functions
  async function applyTime(body: { offsetMinutes: number } | { at: string }, label: string, action: "header" | "steps" | "exact" = "steps") {
    setActiveAction(action);
    setTimeBusy(true);
    setTimeError("");
    setTimeMessage("");
    setTimeWarnings([]);
    try {
      const result = await api<TimeResult>("/manager/time", { method: "POST", body: JSON.stringify(body) });
      receivedAt.current = performance.now();
      updateAppClock(result);
      setTimeState(result);
      setExact(toLocalInput(result.now));
      setTimeWarnings(result.warnings ?? []);
      const effects = [result.released && `${result.released} unconfirmed ${result.released === 1 ? "booking" : "bookings"} released`, result.reminders && `${result.reminders} ${result.reminders === 1 ? "reminder" : "reminders"} processed`].filter(Boolean).join(" · ");
      setTimeMessage(`${label}. ${effects || `Platform time is now ${show(result.now)}.`}`);
    } catch (caught) {
      setTimeError(caught instanceof Error ? caught.message : "The time could not be changed.");
    } finally { setTimeBusy(false); }
  }

  function setExactTime(event: FormEvent) {
    event.preventDefault();
    if (!exact) return;
    const at = Date.parse(`${exact}+05:00`);
    if (!Number.isFinite(at)) { setActiveAction("exact"); setTimeError("Choose a valid date and time."); return; }
    void applyTime({ at: new Date(at).toISOString() }, "Time set", "exact");
  }

  const timeOffset = timeState?.offsetMinutes ?? 0;
  const live = (value: string) => new Date(Date.parse(value) + performance.now() - receivedAt.current);
  const timeDisabled = timeBusy || !timeState?.enabled;
  const timeFeedback = (action: typeof activeAction) => activeAction === action && (
    <div ref={feedbackRef} style={{ scrollMarginTop: 96 }}>
      {timeMessage && <ActionFeedback>{timeMessage}</ActionFeedback>}
      {timeWarnings.length > 0 && <div className="admin-alert ad-ops-alert" role="alert">{timeWarnings.join(" ")}</div>}
      {timeError && <div className="admin-alert ad-ops-alert" role="alert"><span>{timeError}</span></div>}
    </div>
  );

  // Reference data functions
  async function saveCategory(event: FormEvent) {
    event.preventDefault();
    setCategoryBusy(true);
    setCategoryError("");
    setCategoryNotice(null);
    const name = categoryName.trim();
    try {
      const { category } = await api<{ category: Category }>(
        editingCategory ? "/manager/reference/categories/" + encodeURIComponent(editingCategory.id) : "/manager/reference/categories",
        { method: editingCategory ? "PATCH" : "POST", body: JSON.stringify({ name }) }
      );
      setCategories(current => [...current.filter(item => item.id !== category.id), { ...category, _count: current.find(item => item.id === category.id)?._count ?? { doctors: 0 } }].sort((a, b) => a.name.localeCompare(b.name)));
      const message = editingCategory ? "Category renamed to " + name + "." : name + " added to doctor categories.";
      setCategoryName("");
      setEditingCategory(null);
      await loadReference();
      setCategoryNotice({ id: category.id, message });
    } catch (caught) {
      setCategoryError(caught instanceof Error ? caught.message : "Category could not be saved. Please retry.");
    } finally { setCategoryBusy(false); }
  }

  async function toggleCategory(item: Category) {
    if (!window.confirm((item.active ? "Deactivate" : "Reactivate") + " " + item.name + "? " + item._count.doctors + " doctor profiles are linked.")) return;
    setCategoryBusy(true);
    setCategoryNotice(null);
    try {
      await api("/manager/reference/categories/" + encodeURIComponent(item.id), { method: "PATCH", body: JSON.stringify({ active: !item.active }) });
      await loadReference();
      setCategoryNotice({ id: item.id, message: item.name + (item.active ? " deactivated. It is hidden from doctor search." : " reactivated. Patients can find it in doctor search.") });
    } catch (caught) {
      setCategoryNotice({ id: item.id, message: caught instanceof Error ? caught.message : "Category could not be updated.", error: true });
    } finally { setCategoryBusy(false); }
  }

  function editCategory(item: Category) {
    setEditingCategory(item);
    setCategoryName(item.name);
    setCategoryError("");
    setCategoryNotice(null);
  }

  useEffect(() => {
    if (editingCategory) {
      const input = categoryEditorInput.current;
      input?.focus({ preventScroll: true });
      const tableWrap = input?.closest<HTMLElement>(".table-wrap");
      if (tableWrap) tableWrap.scrollLeft = 0;
    }
  }, [editingCategory]);

  const perWeekday = useMemo(() => {
    const counts = new Map(WEEKDAYS.map((day) => [day, 0]));
    appointments.filter(item => item.status === "Booked" && Date.parse(item.date) >= Date.now()).forEach((item) => counts.set(weekdayOf(item.date), (counts.get(weekdayOf(item.date)) ?? 0) + 1));
    return WEEKDAYS.map((day) => ({ day, value: counts.get(day) ?? 0 }));
  }, [appointments]);
  const maxPerDay = Math.max(1, ...perWeekday.map((item) => item.value));
  const todayLabel = weekdayOf(new Date().toISOString());
  const upcoming = appointments.filter(item => Date.parse(item.date) >= Date.now() - 30 * 60000);
  const verifiedDoctors = doctors.filter((doctor) => doctor.status === "APPROVED").length;

  const maxVisits = Math.max(1, ...(stats?.timeSeries ?? []).map(item => item.visits));
  const sortedWorkload = stats?.doctorWorkload.slice().sort((a, b) => workloadSort === "doctorName" ? a.doctorName.localeCompare(b.doctorName) : Number(b[workloadSort]) - Number(a[workloadSort])) ?? [];
  const workloadPageCount = Math.max(1, Math.ceil(sortedWorkload.length / workloadPageSize));
  const currentWorkloadPage = Math.min(workloadPage, workloadPageCount);
  const pagedWorkload = sortedWorkload.slice((currentWorkloadPage - 1) * workloadPageSize, currentWorkloadPage * workloadPageSize);

  const tabs = [
    { id: "overview", label: "Overview", icon: "home" },
    { id: "statistics", label: "Statistics", icon: "chart" },
    { id: "time", label: "Time control", icon: "clock" },
  ] as const;

  return (
    <div className="admin-page ad-page ad-manager-dashboard ad-ops">
      <header className="ad-head">
        <div>
          <h1>Dashboard</h1>
          <p>{dateLong.format(new Date())} · activity across all practices.</p>
        </div>
        <div className="ad-head-actions">
          <Link className="ad-button ad-button-outline" to="/manager/appointments"><Icon name="calendar" size={18} /> Appointments</Link>
          <Link className="ad-button" to="/front-desk"><Icon name="user" size={18} /> Register patient</Link>
        </div>
      </header>

      <nav className="ad-tabs ad-segment" role="tablist" aria-label="Dashboard sections" onKeyDown={event => {
        const focusedTab = (event.target as HTMLElement).closest<HTMLButtonElement>("[role=tab]");
        const index = tabs.findIndex(item => `tab-${item.id}` === focusedTab?.id);
        if (index < 0) return;
        const next = event.key === "ArrowRight" ? (index + 1) % tabs.length
          : event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length
          : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
        if (next < 0) return;
        event.preventDefault();
        setSearchParams(current => { const params = new URLSearchParams(current); params.set("tab", tabs[next].id); return params; });
        event.currentTarget.querySelector<HTMLButtonElement>(`#tab-${tabs[next].id}`)?.focus();
      }}>
        {tabs.map(t => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            tabIndex={tab === t.id ? 0 : -1}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            className={`ad-tab${tab === t.id ? " is-active" : ""}`}
            onClick={() => setSearchParams(current => { const params = new URLSearchParams(current); params.set("tab", t.id); return params; })}
          >
            <Icon name={t.icon} size={16} /> {t.label}
          </button>
        ))}
      </nav>

      {error && <div className="admin-alert" role="alert">{error}</div>}
      {statsError && <div className="admin-alert ad-ops-alert" role="alert"><span>{statsError}</span><button className="ad-mini" type="button" onClick={() => void loadStats()}>Retry</button></div>}
      {timeError && tab === "time" && <div className="admin-alert ad-ops-alert" role="alert"><span>{timeError}</span></div>}
      {refError && <div className="admin-alert ad-ops-alert" role="alert"><span>{refError}</span><button className="ad-mini" type="button" onClick={() => void loadReference()}>Retry</button></div>}

      {/* Overview Tab */}
      <section id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" hidden={tab !== "overview"}>
        <section className="admin-metrics-grid ad-stats" aria-label="Platform metrics">
          <AdminStat icon="users" tone="is-blue" label="Total users" value={loading ? "—" : metrics?.totalUsers ?? 0} note={metrics ? `${metrics.patients} patients · ${metrics.managers} managers` : "Loading user totals…"} />
          <AdminStat icon="user" tone="is-violet" label="Patients" value={loading ? "—" : metrics?.patients ?? 0} note="Patient accounts" />
          <AdminStat icon="stethoscope" tone="is-green" label="Doctors" value={loading ? "—" : metrics?.doctors ?? 0} note={`${verifiedDoctors} approved · ${metrics?.pendingReviews ?? 0} pending review`} />
          <AdminStat icon="calendar" tone="is-pink" label="Booked visits" value={loading ? "—" : metrics?.appointments ?? 0} note="Currently booked appointments" />
        </section>

        <section className="ad-grid">
          <article className="admin-panel ad-panel ad-appointments">
            <div className="admin-panel-header">
              <div><h2>Upcoming appointments</h2><p className="ad-muted">Next booked visits across all doctors</p></div>
              <Link to="/manager/appointments">View all</Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="ad-empty">{loading ? "Loading appointments…" : "No upcoming appointments."}</p>
            ) : (
              <ul className="ad-appointment-list">
                {upcoming.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <span className="ad-avatar" aria-hidden="true">{initials(item.patient)}</span>
                    <div><strong>{item.patient}</strong><small>{item.doctor} · {item.specialty}</small></div>
                    <span className="ad-time"><Icon name="clock" size={15} /> {dayShort.format(new Date(item.date))}, {timeShort.format(new Date(item.date))}</span>
                    <span className={`admin-status ${item.status === "Checked in" ? "admin-status-active" : "admin-status-booked"}`}>{item.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="admin-panel ad-panel">
            <div className="admin-panel-header"><div><h2>Bookings by weekday</h2><p className="ad-muted">Upcoming booked visits</p></div></div>
            <div className="admin-chart ad-chart" role="img" aria-label={`Booked visits per weekday: ${perWeekday.map((item) => `${item.day} ${item.value}`).join(", ")}`}>
              {perWeekday.map((item) => (
                <div key={item.day} className="admin-chart-bar-wrap">
                  <span className="ad-bar-value">{item.value}</span>
                  <span className="admin-chart-bar" style={{ height: `${Math.max(4, (item.value / maxPerDay) * 100)}%` }} data-active={item.day === todayLabel} />
                  <small>{item.day}</small>
                </div>
              ))}
            </div>
          </article>
        </section>

        <section className="ad-grid ad-grid-even">
          <article className="admin-panel ad-panel">
            <div className="admin-panel-header"><h2>New users</h2><Link to="/manager/users">View all users</Link></div>
            <ul className="admin-list">
              {metrics?.recentUsers.length ? metrics.recentUsers.map((user) => (
                <li key={user.id}>
                  <span className="ad-avatar" aria-hidden="true">{`${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase()}</span>
                  <div><strong>{user.firstName} {user.lastName}</strong><small>{user.email}</small></div>
                  <span className="admin-status admin-status-muted">{user.role.replace("_", " ").toLowerCase()}</span>
                </li>
              )) : (
                <li><div><strong>No users yet</strong><small>New accounts will appear here.</small></div></li>
              )}
            </ul>
          </article>

          <article className="admin-panel ad-panel">
            <div className="admin-panel-header"><h2>Doctors</h2><Link to="/manager/doctors">Review doctors</Link></div>
            <ul className="admin-list">
              {doctors.length ? doctors.slice(0, 5).map((doctor) => (
                <li key={doctor.id}>
                  <span className="ad-avatar" aria-hidden="true">{initials(doctor.name)}</span>
                  <div><strong>{doctor.name}</strong><small>{doctor.specialty}{doctor.office ? ` · ${doctor.office}` : ""}</small></div>
                  <span className={`admin-status ${doctor.status === "APPROVED" ? "admin-status-active" : "admin-status-pending"}`}>{doctor.status === "APPROVED" ? "Approved" : doctor.status === "PENDING" ? "Pending review" : "Needs update"}</span>
                </li>
              )) : (
                <li><div><strong>{loading ? "Loading doctors…" : "No doctors yet"}</strong><small>Doctor accounts will appear here.</small></div></li>
              )}
            </ul>
          </article>
        </section>
      </section>

      {/* Statistics Tab */}
      <section id="panel-statistics" role="tabpanel" aria-labelledby="tab-statistics" hidden={tab !== "statistics"}>
        <section className="admin-panel ad-panel ad-range">
          <div className="ad-segment" role="group" aria-label="Quick ranges">
            <button type="button" aria-pressed={from === priorDay(today(), 6) && to === today()} onClick={() => { setFrom(priorDay(today(), 6)); setTo(today()); }}>Last 7 days</button>
            <button type="button" aria-pressed={from === priorDay(today(), 29) && to === today()} onClick={() => { setFrom(priorDay(today(), 29)); setTo(today()); }}>Last 30 days</button>
            <button type="button" aria-pressed={from === priorDay(today(), 89) && to === today()} onClick={() => { setFrom(priorDay(today(), 89)); setTo(today()); }}>Last 90 days</button>
          </div>
          <div className="ad-filters"><label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label><label>Group by<select value={period} onChange={e => setPeriod(e.target.value as typeof period)}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></select></label></div>
        </section>
        {!stats && !statsBusy && <p className="ad-empty-state">No statistics available for this range.</p>}
        {stats && <>
          <section className="admin-metrics-grid ad-stats" aria-label="Visit summary">
            <AdminStat icon="calendar" tone="is-blue" label="Total visits" value={stats.totalVisits} note="Booked or checked in" />
            <AdminStat icon="chart" tone="is-green" label="Utilization" value={stats.utilization === null ? "—" : Math.round(stats.utilization * 100) + "%"} note="Occupied visit minutes / scheduled minutes" />
            <AdminStat icon="clock" tone="is-pink" label="No-show rate" value={stats.noShowRate === null ? "—" : Math.round(stats.noShowRate * 100) + "%"} note="Missed / eligible past visits · — means no eligible visits" />
            <AdminStat icon="users" tone="is-violet" label="New / returning" value={stats.newPatients + " / " + stats.returningPatients} note="Patients in this period" />
          </section>
          <details className="admin-panel ad-panel ad-chart-panel ad-mobile-secondary">
            <summary>Visits chart</summary>
            <div>
              <div className="admin-panel-header"><div><h2>Visits by {period}</h2><p className="ad-muted">{stats.totalVisits} visits in this period</p></div></div>
              {stats.totalVisits === 0 ? <p className="ad-empty-state">No visits in the selected period.</p> : <div className="ad-bars" role="img" aria-label={"Visits by " + period + ": " + stats.timeSeries.map(point => point.period + " " + point.visits).join(", ")}>{stats.timeSeries.map(point => <div key={point.period} className="ad-bars-col"><span className="ad-bars-value">{point.visits}</span><span className="ad-bars-bar" style={{ height: Math.max(4, 120 * point.visits / maxVisits) + "px" }} /><span className="ad-bars-label">{periodLabel(point.period, period)}</span></div>)}</div>}
              {stats.totalVisits > 0 && <details className="ad-details"><summary>Show as a table</summary><DataTable headings={[period === "day" ? "Date" : period === "week" ? "Week of" : "Month", "Visits"]} rows={stats.timeSeries.map(row => [periodLabel(row.period, period), String(row.visits)])} /></details>}
            </div>
          </details>
          <section className="admin-panel ad-panel">
            <div className="admin-panel-header"><div><h2>Doctor workload</h2><p className="ad-muted">{sortedWorkload.length} doctors</p></div><div className="ad-filters"><label>Sort by<select value={workloadSort} onChange={event => setWorkloadSort(event.target.value as typeof workloadSort)}><option value="bookedMinutes">Occupied minutes</option><option value="utilization">Utilization</option><option value="doctorName">Name</option></select></label></div></div>
            <DataTable headings={["Doctor", "Utilization", "Booked", "Completed", "Occupied / available min", "Per working day", "Cancelled", "No-show"]} rows={pagedWorkload.map(row => [row.doctorName])} wide renderRows={pagedWorkload.map(row => { const percent = Math.round((row.utilization ?? 0) * 100); return <tr key={row.doctorId}>
              <td><span className="ad-cell-with-badge"><Badge text={initialsFn(row.doctorName)} tone="blue" /><span><strong>{row.doctorName}</strong><small>{row.specialty}</small></span></span></td>
              <td><span className="ad-meter"><span className="ad-meter-track"><span className={`ad-meter-fill${percent >= 90 ? " is-high" : percent < 30 ? " is-low" : ""}`} style={{ width: Math.min(100, percent) + "%" }} /></span><strong>{percent}%</strong></span></td>
              <td>{row.bookedCount}</td><td>{row.completedCount}</td><td>{row.bookedMinutes} / {row.availableMinutes}</td><td>{row.averageAppointmentsPerWorkingDay.toFixed(1)}</td><td>{row.cancelled ?? 0}</td><td className={(row.expired ?? 0) > 0 ? "ad-num-warn" : undefined}>{row.expired ?? 0}</td>
            </tr>; })} />
            {sortedWorkload.length > workloadPageSize && <nav className="hp-pagination" aria-label="Doctor workload pages"><span>{(currentWorkloadPage - 1) * workloadPageSize + 1}–{Math.min(currentWorkloadPage * workloadPageSize, sortedWorkload.length)} of {sortedWorkload.length}</span><div><button type="button" className="ad-mini" disabled={currentWorkloadPage === 1} onClick={() => setWorkloadPage(currentWorkloadPage - 1)}>Previous</button><span>Page {currentWorkloadPage} of {workloadPageCount}</span><button type="button" className="ad-mini" disabled={currentWorkloadPage === workloadPageCount} onClick={() => setWorkloadPage(currentWorkloadPage + 1)}>Next</button></div></nav>}
          </section>
          <details className="ad-mobile-secondary">
            <summary>By specialty and office</summary>
            <section className="ad-grid ad-grid-even">
              <section className="admin-panel ad-panel"><div className="admin-panel-header"><div><h2>By specialty</h2></div></div><MiniBars label="Visits by specialty" values={stats.bySpecialty} /></section>
              <section className="admin-panel ad-panel"><div className="admin-panel-header"><div><h2>By office</h2></div></div><MiniBars label="Visits by office or location" values={stats.byOffice} /></section>
            </section>
          </details>
        </>}
      </section>

      {/* Time Control Tab */}
      <section id="panel-time" role="tabpanel" aria-labelledby="tab-time" hidden={tab !== "time"}>
        <header className="ad-head">
          <div><h1>Time control</h1><p>Move the platform clock to show time-based rules without waiting. Time changes apply across this API server. Refresh other open pages after a change. A server restart returns to real time.</p></div>
          <div className="ad-head-actions">
            <button className="ad-button ad-button-outline" type="button" disabled={timeDisabled || !timeOffset} onClick={() => void applyTime({ offsetMinutes: 0 }, "Back to real time", "header")}><Icon name="clock" size={18} /> Reset to real time</button>
          </div>
        </header>
        {timeFeedback("header")}
        {timeState && !timeState.enabled && <div className="admin-alert ad-ops-alert" role="alert"><span>Time control is turned off on this server (TIME_CONTROL=off).</span></div>}

        <section className="admin-metrics-grid ad-stats ad-stats-3" aria-label="Clock">
          <AdminStat icon="clock" tone={timeOffset ? "is-amber" : "is-green"} label="Platform time" value={timeState ? formatInClinic(live(timeState.now), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "—"} note={timeState ? formatInClinic(live(timeState.now), { weekday: "long", day: "numeric", month: "long" }) : "Loading…"} />
          <AdminStat icon="calendar" tone="is-blue" label="Real time" value={timeState ? formatInClinic(live(timeState.realNow), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "—"} note={timeState ? formatInClinic(live(timeState.realNow), { weekday: "long", day: "numeric", month: "long" }) : "Asia/Almaty"} />
          <AdminStat icon="spark" tone="is-violet" label="Shift" value={timeOffset ? formatOffset(timeOffset) : "None"} note={timeOffset ? "Demo time is on" : "Using real time"} />
        </section>

        <section className="admin-panel ad-panel">
          <div className="admin-panel-header"><div><h2>Adjust platform time</h2><p className="ad-muted">Each step adds to the current shift. Due bookings and reminders are processed immediately. Resetting time does not undo those changes.</p></div></div>
          <div className="ad-time-steps">
            {timeSteps.map((step) => (
              <button key={step.label} type="button" className="ad-time-step" disabled={timeDisabled} onClick={() => void applyTime({ offsetMinutes: timeOffset + step.minutes }, `Time moved ${step.label}`)}>
                <strong>{step.label}</strong>{step.hint && <small>{step.hint}</small>}
              </button>
            ))}
          </div>
          {timeFeedback("steps")}
        </section>

        <form className="admin-panel ad-panel ad-form" onSubmit={setExactTime}>
          <div className="admin-panel-header"><div><h2>Set an exact time</h2><p className="ad-muted">Asia/Almaty. Choose a time within 366 days of real time. For example 10 minutes after a booked visit starts.</p></div></div>
          <div className="ad-form-grid"><label>Date and time<input type="datetime-local" value={exact} onChange={(event) => setExact(event.target.value)} required /></label></div>
          {timeFeedback("exact")}
          <div className="ad-form-actions"><button className="ad-button" type="submit" disabled={timeDisabled}>Set time</button></div>
        </form>

        <section className="admin-panel ad-panel">
          <div className="admin-panel-header"><div><h2>What to show</h2></div></div>
          <ul className="ad-audit-list">
            <li><span className="ad-audit-date">Auto-release</span><span>Book a visit, don't check in, then set the time to 10 minutes after it starts. The slot becomes free again.</span></li>
            <li><span className="ad-audit-date">Reminders</span><span>Book a visit for tomorrow, then move the time so it is less than 24 hours (or 2 hours) away. The reminder appears under the bell.</span></li>
            <li><span className="ad-audit-date">Check-in</span><span>Move the time to 30 minutes before a visit: the Check in button opens for the patient and the front desk.</span></li>
            <li><span className="ad-audit-date">Notes</span><span>After check-in, move past the visit start: the doctor can write medical notes.</span></li>
          </ul>
        </section>
      </section>

      {/* Reference Data Tab - only shown when statistics tab is active but as a sub-tab */}
      {tab === "statistics" && (
        <ReferenceDataPanel
          categories={categories}
          locations={locations}
          doctors={referenceDoctors}
          audits={referenceAudits}
          refTab={refTab}
          setRefTab={setRefTab}
          loadReference={loadReference}
          categoryName={categoryName}
          setCategoryName={setCategoryName}
          editingCategory={editingCategory}
          setEditingCategory={setEditingCategory}
          categoryBusy={categoryBusy}
          categoryError={categoryError}
          setCategoryError={setCategoryError}
          categoryNotice={categoryNotice}
          setCategoryNotice={setCategoryNotice}
          categoryEditorInput={categoryEditorInput}
          saveCategory={saveCategory}
          toggleCategory={toggleCategory}
          editCategory={editCategory}
        />
      )}
    </div>
  );
}

// Import reference components lazily to avoid circular dependencies
const LocationColumns = React.lazy(() => import("../components/ReferenceLocations").then(m => ({ default: m.LocationColumns })));
const DoctorOffices = React.lazy(() => import("../components/ReferenceLocations").then(m => ({ default: m.DoctorOffices })));

interface ReferenceDataPanelProps {
  categories: Category[];
  locations: RefLocation[];
  doctors: DoctorChoice[];
  audits: ReferenceAudit[];
  refTab: "categories" | "locations" | "doctors";
  setRefTab: (tab: "categories" | "locations" | "doctors") => void;
  loadReference: () => Promise<void>;
  categoryName: string;
  setCategoryName: (name: string) => void;
  editingCategory: Category | null;
  setEditingCategory: (category: Category | null) => void;
  categoryBusy: boolean;
  categoryError: string;
  setCategoryError: (error: string) => void;
  categoryNotice: { id: string; message: string; error?: boolean } | null;
  setCategoryNotice: (notice: { id: string; message: string; error?: boolean } | null) => void;
  categoryEditorInput: React.RefObject<HTMLInputElement | null>;
  saveCategory: (event: FormEvent) => Promise<void>;
  toggleCategory: (item: Category) => Promise<void>;
  editCategory: (item: Category) => void;
}

function ReferenceDataPanel({
  categories,
  locations,
  doctors,
  audits,
  refTab,
  setRefTab,
  loadReference,
  categoryName,
  setCategoryName,
  editingCategory,
  setEditingCategory,
  categoryBusy,
  categoryError,
  setCategoryError,
  categoryNotice,
  setCategoryNotice,
  categoryEditorInput,
  saveCategory,
  toggleCategory,
  editCategory,
}: ReferenceDataPanelProps) {
  return (
    <>
      <nav className="ad-sub-tabs ad-segment" role="tablist" aria-label="Reference data">
        <button type="button" role="tab" aria-selected={refTab === "categories"} aria-pressed={refTab === "categories"} onClick={() => setRefTab("categories")}>Doctor categories</button>
        <button type="button" role="tab" aria-selected={refTab === "locations"} aria-pressed={refTab === "locations"} onClick={() => setRefTab("locations")}>Clinic places</button>
        <button type="button" role="tab" aria-selected={refTab === "doctors"} aria-pressed={refTab === "doctors"} onClick={() => setRefTab("doctors")}>Doctor offices</button>
      </nav>
      {refTab === "categories" && (
        <section className="admin-panel ad-panel ad-reference-categories" aria-label="Doctor categories">
          <div className="admin-panel-header"><div><h2>Doctor categories</h2><p className="ad-muted">{categories.filter(item => item.active).length} active · inactive ones are hidden from doctor search</p></div>
            {!editingCategory && <div className="ad-category-form"><form className="ad-inline-form" onSubmit={saveCategory}><label className="sr-only" htmlFor="ad-category-add-name">New category</label><input id="ad-category-add-name" value={categoryName} onChange={event => { setCategoryName(event.target.value); setCategoryError(""); }} minLength={2} maxLength={80} required placeholder="New category name" disabled={categoryBusy} /><button className="ad-button" type="submit" disabled={categoryBusy}>{categoryBusy ? "Saving…" : "Add category"}</button></form>
            {categoryError && <ActionFeedback variant="error">{categoryError}</ActionFeedback>}</div>}
          </div>
          {categoryNotice && !categories.some(item => item.id === categoryNotice.id) && <div className="ad-category-feedback"><ActionFeedback variant={categoryNotice.error ? "error" : "success"} onDismiss={() => setCategoryNotice(null)}>{categoryNotice.message}</ActionFeedback></div>}
          <div className="table-wrap"><table className="admin-table"><thead><tr><th>Category</th><th>Doctors</th><th>Status</th><th aria-label="Actions"/></tr></thead><tbody>{categories.map(item => (
            <React.Fragment key={item.id}>
              <tr className={`${item.active ? undefined : "is-ended"}${editingCategory?.id === item.id ? " is-editing" : ""}`}>
                <td><span className="ad-cell-with-badge"><Badge text={item.name[0]?.toUpperCase() ?? "?"} tone={item.active ? "violet" : "grey"} /><span><strong>{item.name}</strong>{editingCategory?.id === item.id && <span className="ad-editing-label">Editing</span>}</span></span></td>
                <td>{plural(item._count.doctors, "doctor")}</td>
                <td>{item.active ? <span className="admin-status admin-status-active ad-dot">Active</span> : <span className="admin-status admin-status-muted ad-dot">Inactive</span>}</td>
                <td className="ad-row-actions">{editingCategory?.id === item.id ? null : (
                  <>
                    <button className="ad-mini" type="button" disabled={categoryBusy} onClick={() => editCategory(item)}>Edit</button>
                    <button className={"ad-mini" + (item.active ? " is-danger" : "")} type="button" disabled={categoryBusy} onClick={() => void toggleCategory(item)}>{item.active ? "Deactivate" : "Reactivate"}</button>
                  </>
                )}</td>
              </tr>
              {editingCategory?.id === item.id && (
                <tr className="ad-category-editor-row">
                  <td colSpan={4}><form className="ad-inline-form" onSubmit={saveCategory}><label htmlFor={"ad-category-edit-" + item.id}><span className="sr-only">Editing category name</span><input ref={categoryEditorInput} id={"ad-category-edit-" + item.id} aria-invalid={Boolean(categoryError)} aria-describedby={categoryError ? "ad-category-edit-error-" + item.id : undefined} value={categoryName} onChange={event => { setCategoryName(event.target.value); setCategoryError(""); }} minLength={2} maxLength={80} required disabled={categoryBusy} /></label><button className="ad-button" type="submit" disabled={categoryBusy || categoryName.trim() === item.name}>{categoryBusy ? "Saving…" : "Save"}</button><button className="ad-button ad-button-outline" type="button" disabled={categoryBusy} onClick={() => { setEditingCategory(null); setCategoryError(""); }}>Cancel</button>{categoryError && <span id={"ad-category-edit-error-" + item.id} className="field-error">{categoryError}</span>}</form></td>
                </tr>
              )}
            </React.Fragment>
          ))}</tbody></table></div>
        </section>
      )}
      {refTab === "locations" && (
        <Suspense fallback={<p className="skeleton" role="status">Loading…</p>}>
          <LocationColumns locations={locations} onSaved={loadReference} />
        </Suspense>
      )}
      {refTab === "doctors" && (
        <Suspense fallback={<p className="skeleton" role="status">Loading…</p>}>
          <DoctorOffices doctors={doctors} locations={locations} onSaved={loadReference} />
        </Suspense>
      )}
      <details className="admin-panel ad-panel ad-reference-audit">
        <summary><span><strong>Recent reference changes</strong><small>Audit trail for categories and locations</small></span></summary>
        <ReferenceAuditList audits={audits} />
      </details>
    </>
  );
}

function ReferenceAuditList({ audits }: { audits: ReferenceAudit[] }) {
  if (audits.length === 0) return <p className="ad-empty-state">No changes recorded yet.</p>;
  const timelineItems: TimelineItem[] = audits.map(audit => {
    const actorName = audit.actor ? audit.actor.firstName + " " + audit.actor.lastName : "Manager";
    const changeText = referenceChange(audit.oldValue, audit.newValue);
    const tone: TimelineItem["tone"] = audit.action === "deactivated" ? "red" : audit.action === "created" ? "green" : "blue";
    return {
      id: audit.id,
      at: audit.createdAt,
      tone,
      chip: audit.entity === "category" ? "S" : audit.entity === "location" ? "L" : "D",
      title: (
        <>
          <strong>{actorName}</strong> {referenceAction(audit.action, audit.entity)}
        </>
      ),
      meta: dateTimeLabel(audit.createdAt),
      change: changeText ? <ChangeText text={changeText} /> : undefined,
    };
  });
  function renderTimeline(items: TimelineItem[]) {
    return <Timeline items={items} />;
  }
  return <ShowMore<TimelineItem> limit={3} noun="change" items={timelineItems} render={renderTimeline} />;
}
