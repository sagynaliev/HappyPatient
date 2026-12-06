import { FormEvent, ReactNode, useEffect, useMemo, useId, useRef, useState } from "react";
import { api } from "../lib/api";
import { ActionFeedback } from "./ActionFeedback";
import { SearchableSelect } from "./SearchableSelect";
import { Icon } from "./Icons";

/** The clinic's place tree: city -> clinic -> floor -> office. */
export type LocationLevel = "city" | "clinic" | "floor" | "office";
export type RefLocation = { id: string; name: string; kind: LocationLevel; parentId: string | null; active: boolean; usage?: { doctors: number; slots: number } };
export type OfficeDoctor = { id: string; name: string; specialty?: string; locationId: string | null };

const LEVELS: LocationLevel[] = ["city", "clinic", "floor", "office"];
const LEVEL_TITLE: Record<LocationLevel, string> = { city: "Cities", clinic: "Clinics", floor: "Floors", office: "Offices" };
const LEVEL_NAME: Record<LocationLevel, string> = { city: "city", clinic: "clinic", floor: "floor", office: "office" };
const LEVEL_EXAMPLE: Record<LocationLevel, string> = { city: "e.g. Almaty", clinic: "e.g. Central Clinic", floor: "e.g. Floor 2", office: "e.g. Room 204" };
/** "a clinic", "an office". */
const withArticle = (noun: string) => `${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun}`;
const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
const errorText = (caught: unknown, fallback: string) => (caught instanceof Error && caught.message ? caught.message : fallback);

/** "Almaty › Central Clinic › Floor 2 › Room 204". */
export function locationPath(item: Pick<RefLocation, "name" | "parentId">, locations: RefLocation[]) {
  const parts = [item.name];
  for (let parentId = item.parentId; parentId; ) {
    const parent = locations.find((location) => location.id === parentId);
    if (!parent) break;
    parts.unshift(parent.name);
    parentId = parent.parentId;
  }
  return parts.join(" › ");
}

/** An office patients can be sent to: it and every level above it are active. */
export function isSelectableOffice(item: RefLocation, locations: RefLocation[]) {
  if (item.kind !== "office") return false;
  for (let node: RefLocation | undefined = item; node; node = node.parentId ? locations.find((location) => location.id === node!.parentId) : undefined) {
    if (!node.active) return false;
    if (node.kind === "city") return true;
  }
  return false;
}

export function AdminDialog({ title, description, onClose, children, className = "" }: { title: string; description?: ReactNode; onClose: () => void; children: ReactNode; className?: string }) {
  const ref=useRef<HTMLDivElement>(null);const titleId=useId();const closeRef=useRef(onClose);closeRef.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    const focusable=()=>Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]')??[]).filter(e=>e.getAttribute('aria-hidden')!=='true');
    const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();closeRef.current();}if(event.key==='Tab'){const items=focusable(),first=items[0],last=items[items.length-1];if(!first)return;if(event.shiftKey&&(document.activeElement===first||document.activeElement===ref.current)){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
    document.addEventListener('keydown',onKey);(ref.current?.querySelector<HTMLElement>('input,select,textarea')??focusable()[0]??ref.current)?.focus();
    return()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=overflow;previous?.focus();};
  },[]);
  return (
    <div className="ad-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={"ad-dialog " + className} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={ref}>
        <header className="ad-dialog-head">
          <div><h2 id={titleId}>{title}</h2>{description && <p className="ad-muted">{description}</p>}</div>
          <button type="button" className="ad-icon-button" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        </header>
        {children}
      </div>
    </div>
  );
}

type Pending =
  | { mode: "add"; level: LocationLevel; parent: RefLocation | null }
  | { mode: "rename"; item: RefLocation }
  | { mode: "deactivate"; item: RefLocation };

/** Four columns, one per level: choose a place to see what is inside it; add, rename or close places in place. */
export function LocationColumns({ locations, onSaved }: { locations: RefLocation[]; onSaved: () => Promise<void> }) {
  const [selected, setSelected] = useState<Partial<Record<LocationLevel, string>>>({});
  const [search, setSearch] = useState<Partial<Record<LocationLevel, string>>>({});
  const [menu, setMenu] = useState<string | null>(null);
  const [menuPosition,setMenuPosition]=useState<{left:number;top:number}|null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [feedback, setFeedback] = useState<{ level: LocationLevel; message: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent) => { if (!(event.target as HTMLElement).closest(".ad-col-menu")) setMenu(null); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenu(null); };
    const onScroll=()=>{setMenu(null);setMenuPosition(null);};
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll",onScroll,true);
    window.addEventListener("resize",onScroll);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", onKey); window.removeEventListener("scroll",onScroll,true);window.removeEventListener("resize",onScroll); };
  }, [menu]);

  const byId = useMemo(() => new Map(locations.map((item) => [item.id, item])), [locations]);
  const parentOf = (level: LocationLevel) => (level === "city" ? null : byId.get(selected[LEVELS[LEVELS.indexOf(level) - 1]] ?? "") ?? null);

  function choose(level: LocationLevel, id: string) {
    const index = LEVELS.indexOf(level);
    setSelected((current) => {
      const next: Partial<Record<LocationLevel, string>> = {};
      LEVELS.slice(0, index).forEach((key) => { next[key] = current[key]; });
      next[level] = id;
      return next;
    });
  }

  function open(next: Pending) {
    setMenu(null);
    setDialogError("");
    setName(next.mode === "rename" ? next.item.name : "");
    setPending(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!pending) return;
    setBusy(true);
    setDialogError("");
    try {
      if (pending.mode === "add") {
        const result = await api<{ location: RefLocation }>("/manager/reference/locations", { method: "POST", body: JSON.stringify({ name: name.trim(), kind: pending.level, parentId: pending.parent?.id ?? null }) });
        await onSaved();
        setFeedback({ level: pending.level, message: name.trim() + " added." });
        choose(pending.level, result.location.id);
      } else if (pending.mode === "rename") {
        await api("/manager/reference/locations/" + encodeURIComponent(pending.item.id), { method: "PATCH", body: JSON.stringify({ name: name.trim() }) });
        await onSaved();
        setFeedback({ level: pending.item.kind, message: pending.item.name + " renamed to " + name.trim() + "." });
      } else {
        await api("/manager/reference/locations/" + encodeURIComponent(pending.item.id), { method: "PATCH", body: JSON.stringify({ active: false }) });
        await onSaved();
        setFeedback({ level: pending.item.kind, message: pending.item.name + " deactivated. Patients are no longer sent there." });
      }
      setPending(null);
    } catch (caught) {
      setDialogError(errorText(caught, "The change could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  async function reactivate(item: RefLocation) {
    setMenu(null);
    try {
      await api("/manager/reference/locations/" + encodeURIComponent(item.id), { method: "PATCH", body: JSON.stringify({ active: true }) });
      await onSaved();
      setFeedback({ level: item.kind, message: item.name + " reactivated." });
    } catch (caught) {
      setFeedback({ level: item.kind, message: errorText(caught, "This place could not be reactivated. Try again."), error: true });
    }
  }

  return (
    <section className="admin-panel ad-panel" aria-labelledby="ad-places-heading">
      <div className="admin-panel-header"><div><h2 id="ad-places-heading">Clinic places</h2><p className="ad-muted">City → clinic → floor → office. Choose a place to see what is inside it.</p></div></div>
      <div className="ad-columns">
        {LEVELS.map((level) => {
          const parent = parentOf(level);
          const needsParent = level !== "city" && !parent;
          const query = (search[level] ?? "").trim().toLocaleLowerCase();
          const items = needsParent ? [] : locations
            .filter((item) => item.kind === level && item.parentId === (parent?.id ?? null))
            .filter((item) => !query || item.name.toLocaleLowerCase().includes(query))
            .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, undefined, { numeric: true }));
          const total = needsParent ? 0 : locations.filter((item) => item.kind === level && item.parentId === (parent?.id ?? null)).length;
          const parentClosed = Boolean(parent && !parent.active);
          return (
            <div className="ad-col" key={level}>
              <div className="ad-col-head"><h3>{LEVEL_TITLE[level]}</h3>{!needsParent && <span>{total}</span>}</div>
              {parent && <p className="ad-col-context" title={locationPath(parent, locations)}>in {parent.name}</p>}
              {!needsParent && total > 5 && (
                <label className="ad-col-search"><Icon name="search" size={15} /><span className="sr-only">Search {LEVEL_TITLE[level].toLowerCase()}</span>
                  <input type="search" value={search[level] ?? ""} placeholder={"Search " + LEVEL_TITLE[level].toLowerCase()} onChange={(event) => setSearch((current) => ({ ...current, [level]: event.target.value }))} />
                </label>
              )}
              {needsParent ? (
                <p className="ad-col-empty">Choose {withArticle(LEVEL_NAME[LEVELS[LEVELS.indexOf(level) - 1]])} first</p>
              ) : items.length === 0 ? (
                <p className="ad-col-empty">{query ? "Nothing matches" : `No ${LEVEL_TITLE[level].toLowerCase()} yet`}</p>
              ) : (
                <ul className="ad-col-list" aria-label={LEVEL_TITLE[level]}>
                  {items.map((item) => {
                    const isSelected = selected[level] === item.id;
                    const doctors = item.usage?.doctors ?? 0;
                    return (
                      <li key={item.id} className={`${isSelected ? "is-selected" : ""}${item.active ? "" : " is-inactive"}`}>
                        <button type="button" className="ad-col-item" aria-pressed={isSelected} onClick={() => choose(level, item.id)}>
                          <span className="ad-col-name">{item.name}</span>
                          <span className="ad-col-meta">{item.active ? plural(doctors, "doctor") : "Inactive"}</span>
                          {level !== "office" && <Icon name="arrow-right" size={14} className="ad-col-chevron" />}
                        </button>
                        <div className="ad-col-menu">
                          <button type="button" className="ad-icon-button" aria-label={`Actions for ${item.name}`} aria-haspopup="menu" aria-expanded={menu === item.id} onClick={(event) => {
                            if(menu===item.id){setMenu(null);setMenuPosition(null);return;}
                            const rect=event.currentTarget.getBoundingClientRect();
                            const menuHeight=84;
                            const left=Math.max(8,Math.min(window.innerWidth-164,rect.right-156));
                            const top=rect.bottom+menuHeight+8>window.innerHeight?Math.max(8,rect.top-menuHeight-4):rect.bottom+4;
                            setMenuPosition({left,top});
                            setMenu(item.id);
                          }}>⋯</button>
                          {menu === item.id && (
                            <ul className="ad-menu" role="menu" style={menuPosition ? {position:'fixed',left:menuPosition.left,right:'auto',width:156,top:menuPosition.top} : undefined}>
                              <li role="none"><button type="button" role="menuitem" onClick={() => open({ mode: "rename", item })}>Rename</button></li>
                              <li role="none">{item.active
                                ? <button type="button" role="menuitem" className="is-danger" onClick={() => open({ mode: "deactivate", item })}>Deactivate</button>
                                : <button type="button" role="menuitem" onClick={() => void reactivate(item)}>Reactivate</button>}</li>
                            </ul>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button type="button" className="ad-col-add" disabled={needsParent || parentClosed} title={parentClosed ? `${parent!.name} is inactive` : undefined} onClick={() => open({ mode: "add", level, parent })}>
                <span aria-hidden="true">+</span> Add {LEVEL_NAME[level]}
              </button>
              {feedback?.level === level && <ActionFeedback variant={feedback.error ? "error" : "success"} onDismiss={() => setFeedback(null)}>{feedback.message}</ActionFeedback>}
            </div>
          );
        })}
      </div>

      {pending && (pending.mode === "deactivate" ? (
        <AdminDialog title={`Deactivate ${pending.item.name}?`} onClose={() => setPending(null)}
          description={`This ${LEVEL_NAME[pending.item.kind]} is hidden from patients and from office lists. Nothing is deleted; you can reactivate it later.`}>
          <form onSubmit={submit} className="ad-dialog-body">
            <ul className="ad-dialog-facts">
              <li><strong>{plural(pending.item.usage?.doctors ?? 0, "doctor")}</strong> work here. They stay assigned but patients will not find them until they move to an active office.</li>
              <li><strong>{plural(pending.item.usage?.slots ?? 0, "time slot")}</strong> belong to those doctors. Booked visits keep their place.</li>
            </ul>
            {dialogError && <ActionFeedback variant="error">{dialogError}</ActionFeedback>}
            <div className="ad-dialog-actions"><button type="button" className="ad-button ad-button-outline" onClick={() => setPending(null)}>Cancel</button><button type="submit" className="ad-button ad-button-danger" disabled={busy}>{busy ? "Deactivating…" : "Deactivate"}</button></div>
          </form>
        </AdminDialog>
      ) : (
        <AdminDialog
          title={pending.mode === "add" ? `Add ${withArticle(LEVEL_NAME[pending.level])}` : `Rename ${LEVEL_NAME[pending.item.kind]}`}
          description={pending.mode === "add"
            ? (pending.parent ? <>In {locationPath(pending.parent, locations)}</> : "A top-level place. Clinics are added inside it.")
            : <>{locationPath(pending.item, locations)}. Doctors placed here show the new name to patients.</>}
          onClose={() => setPending(null)}>
          <form onSubmit={submit} className="ad-dialog-body">
            <label className="ad-dialog-field">{(pending.mode === "add" ? LEVEL_NAME[pending.level] : LEVEL_NAME[pending.item.kind]).replace(/^./, (letter) => letter.toUpperCase())} name
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required placeholder={LEVEL_EXAMPLE[pending.mode === "add" ? pending.level : pending.item.kind]} />
            </label>
            {dialogError && <ActionFeedback variant="error">{dialogError}</ActionFeedback>}
            <div className="ad-dialog-actions"><button type="button" className="ad-button ad-button-outline" onClick={() => setPending(null)}>Cancel</button><button type="submit" className="ad-button" disabled={busy || !name.trim() || (pending.mode === "rename" && name.trim() === pending.item.name)}>{busy ? "Saving…" : pending.mode === "add" ? "Add" : "Save"}</button></div>
          </form>
        </AdminDialog>
      ))}
    </section>
  );
}

/** Doctors and their offices: search, filter by specialty, and change an office through four linked choices. */
export function DoctorOffices({ doctors, locations, onSaved }: { doctors: OfficeDoctor[]; locations: RefLocation[]; onSaved: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [placement, setPlacement] = useState("");
  const [editing, setEditing] = useState<OfficeDoctor | null>(null);
  const [choice, setChoice] = useState<Partial<Record<LocationLevel, string>>>({});
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [feedback, setFeedback] = useState<{ doctorId: string; message: string } | null>(null);

  const specialties = useMemo(() => [...new Set(doctors.map((doctor) => doctor.specialty).filter(Boolean) as string[])].sort(), [doctors]);
  const officeLabel = (doctor: OfficeDoctor) => { const office = doctor.locationId ? locations.find((item) => item.id === doctor.locationId) : undefined; return office ? locationPath(office, locations) : null; };
  const visible = doctors.filter((doctor) => {
    const text = query.trim().toLocaleLowerCase();
    if (text && !doctor.name.toLocaleLowerCase().includes(text) && !(officeLabel(doctor) ?? "").toLocaleLowerCase().includes(text)) return false;
    if (specialty && doctor.specialty !== specialty) return false;
    if (placement === "assigned" && !doctor.locationId) return false;
    if (placement === "unassigned" && doctor.locationId) return false;
    return true;
  });
  const assigned = doctors.filter((doctor) => doctor.locationId).length;

  function start(doctor: OfficeDoctor) {
    const next: Partial<Record<LocationLevel, string>> = {};
    for (let node = doctor.locationId ? locations.find((item) => item.id === doctor.locationId) : undefined; node; node = node.parentId ? locations.find((item) => item.id === node!.parentId) : undefined) next[node.kind] = node.id;
    setChoice(next);
    setDialogError("");
    setEditing(doctor);
  }
  const optionsFor = (level: LocationLevel) => {
    const index = LEVELS.indexOf(level);
    const parentId = index === 0 ? null : choice[LEVELS[index - 1]];
    if (index > 0 && !parentId) return [];
    return locations.filter((item) => item.kind === level && item.parentId === (parentId ?? null) && item.active).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  };
  function pick(level: LocationLevel, id: string) {
    const index = LEVELS.indexOf(level);
    setChoice((current) => { const next: Partial<Record<LocationLevel, string>> = {}; LEVELS.slice(0, index).forEach((key) => { next[key] = current[key]; }); if (id) next[level] = id; return next; });
  }
  async function save(locationId: string | null) {
    if (!editing) return;
    setBusy(true);
    setDialogError("");
    try {
      await api("/manager/doctors/" + encodeURIComponent(editing.id) + "/location", { method: "PATCH", body: JSON.stringify({ locationId }) });
      await onSaved();
      setFeedback({ doctorId: editing.id, message: editing.name + (locationId ? " — office updated." : " — office assignment removed.") });
      setEditing(null);
    } catch (caught) {
      setDialogError(errorText(caught, "The office could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-panel ad-panel ad-doctor-offices" aria-labelledby="ad-doctor-offices-heading">
      <div className="admin-panel-header"><div><h2 id="ad-doctor-offices-heading">Doctor offices</h2><p className="ad-muted">{assigned} of {plural(doctors.length, "doctor")} have an office · patients see it on the doctor's profile</p></div></div>
      <div className="ad-filter-row">
        <label className="ad-col-search ad-filter-search"><Icon name="search" size={15} /><span className="sr-only">Search doctors</span><input type="search" value={query} placeholder="Search doctor or office" onChange={(event) => setQuery(event.target.value)} /></label>
        <SearchableSelect label="Specialty" hideLabel value={specialty} onChange={setSpecialty} placeholder="All specialties" searchPlaceholder="Search specialties…" options={[{ value: "", label: "All specialties" }, ...specialties.map(item => ({ value: item, label: item }))]}/>
        <label><span id="ad-office-placement-label" className="sr-only">Office</span><select aria-labelledby="ad-office-placement-label" className="ad-select" value={placement} onChange={(event) => setPlacement(event.target.value)}><option value="">With and without office</option><option value="assigned">With an office</option><option value="unassigned">Without an office</option></select></label>
      </div>
      {feedback && !visible.some(doctor => doctor.id === feedback.doctorId) && <div className="ad-office-notice"><ActionFeedback onDismiss={() => setFeedback(null)}>{feedback.message}</ActionFeedback></div>}
      {visible.length === 0 ? <p className="ad-empty-state">No doctors match.</p> : (
        <div className="table-wrap ad-scroll"><table className="admin-table"><thead><tr><th>Doctor</th><th>Office</th><th aria-label="Actions" /></tr></thead><tbody>
          {visible.map((doctor) => {
            const label = officeLabel(doctor);
            return (
              <tr key={doctor.id}>
                <td><strong>{doctor.name}</strong>{doctor.specialty && <small className="ad-cell-sub">{doctor.specialty}</small>}</td>
                <td>{label ?? <span className="ad-muted-cell">Unassigned</span>}{feedback?.doctorId === doctor.id && <div className="ad-cell-feedback"><ActionFeedback onDismiss={() => setFeedback(null)}>{feedback.message}</ActionFeedback></div>}</td>
                <td className="ad-cell-action"><button type="button" className="ad-button ad-button-outline ad-button-small" onClick={() => start(doctor)}>{label ? "Change" : "Assign"}</button></td>
              </tr>
            );
          })}
        </tbody></table></div>
      )}

      {editing && (
        <AdminDialog title={`Office for ${editing.name}`} description={officeLabel(editing) ? <>Now: {officeLabel(editing)}</> : "No office yet"} onClose={() => setEditing(null)}>
          <form className="ad-dialog-body" onSubmit={(event) => { event.preventDefault(); if (choice.office) void save(choice.office); }}>
            {LEVELS.map((level, index) => {
              const options = optionsFor(level);
              const blocked = index > 0 && !choice[LEVELS[index - 1]];
              return (
                <SearchableSelect key={level} label={LEVEL_NAME[level].replace(/^./, letter => letter.toUpperCase())} value={choice[level] ?? ""} onChange={value => pick(level, value)} options={options.map(item => ({ value: item.id, label: item.name }))} disabled={blocked || options.length === 0} placeholder={blocked ? "Choose " + withArticle(LEVEL_NAME[LEVELS[index - 1]]) + " first" : options.length === 0 ? "No active " + LEVEL_TITLE[level].toLowerCase() : "Choose " + withArticle(LEVEL_NAME[level])} searchPlaceholder={"Search " + LEVEL_TITLE[level].toLowerCase() + "…"}/>
              );
            })}
            {dialogError && <ActionFeedback variant="error">{dialogError}</ActionFeedback>}
            <div className="ad-dialog-actions">
              {editing.locationId && <button type="button" className="ad-button ad-button-outline ad-dialog-left" disabled={busy} onClick={() => void save(null)}>Remove from office</button>}
              <button type="button" className="ad-button ad-button-outline" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="ad-button" disabled={busy || !choice.office || choice.office === editing.locationId}>{busy ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </AdminDialog>
      )}
    </section>
  );
}
