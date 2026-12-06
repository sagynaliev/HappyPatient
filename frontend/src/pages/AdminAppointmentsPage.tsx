import { useCallback, useEffect, useMemo, useState } from "react";
import { authApi } from "../lib/api";
import { Icon } from "../components/Icons";
import { SearchableSelect } from "../components/SearchableSelect";
import "../styles/adminOperations.css";

type Appointment = {reference?:string;doctorId?:string;endAt?:string;location?:string;checkedInAt?:string|null; id: string; patient: string; doctor: string; specialty: string; date: string; status: string; purpose?: string | null };
type SortKey = "patient" | "doctor" | "specialty" | "date" | "status";
const columns: Array<{ key: SortKey; label: string }> = [
  { key: "patient", label: "Patient" },
  { key: "doctor", label: "Doctor" },
  { key: "specialty", label: "Specialty" },
  { key: "date", label: "Date" },
  { key: "status", label: "Status" },
];
const dateText = (value: string) => new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Almaty", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export default function AdminAppointmentsPage() {
  const [doctors,setDoctors]=useState<Array<{id:string;name:string}>>([]);
  const [doctorId,setDoctorId]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[expanded,setExpanded]=useState<string|null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "Booked" | "Checked in">("all");
  const [when, setWhen] = useState<"all" | "upcoming" | "past">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "asc" });
  const [page,setPage]=useState(1);
  const pageSize=12;

  const load=useCallback(async()=>{setLoading(true);setError('');try{const query=new URLSearchParams({...from?{from}:{},...to?{to}:{},...doctorId?{doctorId}:{},...status!=='all'?{status:status==='Booked'?'BOOKED':'OCCUPIED'}:{}});const r=await authApi.adminAppointments(query.toString());setAppointments(r.appointments);}catch(e){setError(e instanceof Error?e.message:'Could not load appointments.');}finally{setLoading(false);}},[from,to,doctorId,status]);
  useEffect(()=>{void load();},[load]);
  const loadDoctors=useCallback(async()=>{setDoctorsLoading(true);setDoctorsError('');try{setDoctors((await authApi.adminDoctors()).doctors);}catch(cause){setDoctorsError(cause instanceof Error?cause.message:'Could not load doctors.');}finally{setDoctorsLoading(false);}},[]);
  useEffect(()=>{void loadDoctors();},[loadDoctors]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const now = Date.now();
    return appointments
      .filter((item) => status === "all" || item.status === status)
      .filter((item) => when === "all" || (when === "upcoming" ? Date.parse(item.date) >= now : Date.parse(item.date) < now))
      .filter((item) => !needle || [item.patient, item.doctor, item.specialty, item.purpose ?? ""].some((field) => field.toLowerCase().includes(needle)))
      .sort((a, b) => {
        const result = sort.key === "date" ? Date.parse(a.date) - Date.parse(b.date) : String(a[sort.key]).localeCompare(String(b[sort.key]));
        return sort.dir === "asc" ? result : -result;
      });
  }, [appointments, search, status, when, sort]);
  const pageCount=Math.max(1,Math.ceil(visible.length/pageSize));
  const currentPage=Math.min(page,pageCount);
  const visiblePage=visible.slice((currentPage-1)*pageSize,currentPage*pageSize);
  useEffect(()=>{setPage(1);},[search,status,when,doctorId,from,to,sort]);
  useEffect(()=>{if(page>pageCount)setPage(pageCount);},[page,pageCount]);

  const toggleSort = (key: SortKey) => setSort((current) => ({ key, dir: current.key === key && current.dir === "asc" ? "desc" : "asc" }));
  const filtered = Boolean(search.trim()) || status !== "all" || when !== "all" || Boolean(doctorId || from || to);

  return (
    <div className="admin-page manager-appointments-page">
      <header className="admin-header-panel">
        <div>
          <p className="admin-eyebrow">Care activity</p>
          <h1>Appointments</h1>
        </div>
      </header>

      <section className="admin-panel admin-table-panel">
        <div className="ad-appts-toolbar" role="search" aria-label="Find appointments">
          <label className="ad-appts-search"><span>Search appointments</span><span className="ad-appts-search-control"><Icon name="search" size={16} /><input aria-label="Search patient, doctor, specialty or purpose" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, doctor or purpose" /></span></label>
          <label className="ad-appts-select"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="all">All statuses</option><option value="Booked">Booked</option><option value="Checked in">Checked in</option></select></label>
          <label className="ad-appts-select"><span>Date range</span><select value={when} onChange={(event) => setWhen(event.target.value as typeof when)}><option value="all">Any date</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select></label>
          <div className="ad-appts-doctor"><SearchableSelect label="Doctor" value={doctorId} options={[{ value: "", label: "All doctors" }, ...doctors.map(d => ({ value: d.id, label: d.name }))]} onChange={setDoctorId} placeholder={doctorsLoading ? "Loading doctors…" : "All doctors"} searchPlaceholder="Search doctors…" disabled={doctorsLoading || (!doctors.length && Boolean(doctorsError))}/>{doctorsError&&<p className="ad-appts-filter-error" role="alert">Doctor filter unavailable. <button type="button" onClick={()=>void loadDoctors()}>Retry</button></p>}</div>
          <label className="ad-appts-select"><span>From</span><input aria-label="From date" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="ad-appts-select"><span>To</span><input aria-label="To date" type="date" min={from||undefined} value={to} onChange={e=>setTo(e.target.value)}/></label>
          <span className="ad-appts-count" aria-live="polite">{loading ? "" : filtered ? `${visible.length} of ${appointments.length}` : `${appointments.length} appointments`}</span>
        </div>
        <div className="table-wrap"><table className="admin-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} aria-sort={sort.key === column.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" className={`ad-sort${sort.key === column.key ? " is-active" : ""}`} onClick={() => toggleSort(column.key)}>
                    {column.label}<span aria-hidden="true">{sort.key === column.key ? (sort.dir === "asc" ? " ↑" : " ↓") : " ↕"}</span>
                  </button>
                </th>
              ))}
              <th>Location</th><th>Details</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7}>Loading appointments…</td></tr>
            ) : error ? (
              <tr><td colSpan={7}><span role="alert">{error}</span> <button className="ad-mini" onClick={()=>void load()}>Retry</button></td></tr>
            ) : appointments.length === 0 ? (
              <tr><td colSpan={7}>No appointments have been booked yet.</td></tr>
            ) : visible.length === 0 ? (
              <tr><td colSpan={7}>No appointments match these filters.</td></tr>
            ) : (
              visiblePage.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.patient}</strong><small className="ad-booking-reference">Booking ref: {item.reference || item.id}</small></td>
                  <td>{item.doctor}</td>
                  <td>{item.specialty}</td>
                  <td>{dateText(item.date)}</td>
                  <td><span className={`admin-status ${item.status === "Checked in" ? "admin-status-active" : "admin-status-booked"}`}>{item.status}</span></td>
                  <td>{item.location||'Not set'}</td><td><button className="ad-mini" aria-expanded={expanded===item.id} onClick={()=>setExpanded(expanded===item.id?null:item.id)}>{expanded===item.id?'Hide details':'View details'}</button>{expanded===item.id&&<dl className="mp-appt-details"><dt>Booking ID</dt><dd>{item.reference}</dd><dt>Visit reason</dt><dd>{item.purpose||'Not provided'}</dd><dt>Time · Asia/Almaty</dt><dd>{dateText(item.date)}{item.endAt?' – '+dateText(item.endAt):''}</dd><dt>Arrival</dt><dd>{item.checkedInAt?dateText(item.checkedInAt):'Not checked in'}</dd></dl>}</td>
                </tr>
              ))
            )}
          </tbody>
        </table></div>
        {!loading&&!error&&visible.length>0&&<nav className="hp-pagination" aria-label="Appointment pages"><span>{(currentPage-1)*pageSize+1}–{Math.min(currentPage*pageSize,visible.length)} of {visible.length}</span><div><button type="button" className="ad-mini" disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Previous</button><span>Page {currentPage} of {pageCount}</span><button type="button" className="ad-mini" disabled={currentPage===pageCount} onClick={()=>setPage(currentPage+1)}>Next</button></div></nav>}
      </section>
    </div>
  );
}
