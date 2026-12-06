import { FormEvent, Fragment, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import ManagerPricingPage from './ManagerPricingPage';
import { DoctorOffices, LocationColumns, RefLocation } from '../components/ReferenceLocations';
import { AdminStat } from '../components/AdminStat';
import { Icon } from '../components/Icons';
import { ActionFeedback } from '../components/ActionFeedback';
import '../styles/adminOperations.css';

type Kind = 'visit'|'treatment';
type Category = {id:string;name:string;active:boolean;_count:{doctors:number}};
type DoctorChoice = {id:string;name:string;specialty?:string;locationId:string|null;office:string|null};
type ReferenceAudit = {id:string;entity:string;entityId:string;action:string;createdAt:string;actor:{firstName:string;lastName:string}|null;oldValue:unknown;newValue:unknown};
type Stats = {period?:string;totalVisits:number;utilization:number|null;noShowRate:number|null;newPatients:number;returningPatients:number;timeSeries:{period:string;visits:number}[];bySpecialty:{name:string;visits:number}[];byOffice:{name:string;visits:number}[];doctorWorkload:{doctorId:string;doctorName:string;specialty:string;bookedCount:number;completedCount:number;bookedMinutes:number;availableMinutes:number;utilization:number|null;averageAppointmentsPerWorkingDay:number;cancelled?:number;expired?:number}[]};
const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' KZT';
const dateTimeLabel=(value:string)=>new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',hourCycle:'h23',timeZone:'Asia/Almaty'}).format(new Date(value));
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Almaty'}).format(new Date());
const priorDay=(value:string,days:number)=>{const date=new Date(value+'T12:00:00+05:00');date.setUTCDate(date.getUTCDate()-days);return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Almaty'}).format(date);};
const isoStart=(date:string)=>new Date(date+'T00:00:00+05:00').toISOString();


function BusinessOperations({view}:{view:'pricing'|'statistics'|'reference'}) {
  const [categories,setCategories]=useState<Category[]>([]);
  const [referenceDoctors,setReferenceDoctors]=useState<DoctorChoice[]>([]);
  const [locations,setLocations]=useState<RefLocation[]>([]);
  const [referenceAudits,setReferenceAudits]=useState<ReferenceAudit[]>([]);
  const [stats,setStats]=useState<Stats|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [tab,setTab]=useState<'categories'|'locations'|'doctors'>('categories');
  const [from,setFrom]=useState(priorDay(today(),6));
  const [to,setTo]=useState(today());
  const [period,setPeriod]=useState<'day'|'week'|'month'>('day');
  const [workloadSort,setWorkloadSort]=useState<'bookedMinutes'|'utilization'|'doctorName'>('bookedMinutes');
  const [workloadPage,setWorkloadPage]=useState(1);
  const getWorkloadPageSize=()=>typeof window!=='undefined'&&window.innerWidth<=640?4:8;
  const [workloadPageSize,setWorkloadPageSize]=useState(getWorkloadPageSize);
  useEffect(()=>{
    const update=()=>setWorkloadPageSize(getWorkloadPageSize());
    window.addEventListener('resize',update);
    return ()=>window.removeEventListener('resize',update);
  },[]);
  const [categoryName,setCategoryName]=useState('');
  const [editingCategory,setEditingCategory]=useState<Category|null>(null);
  const [categoryBusy,setCategoryBusy]=useState(false);
  const [categoryError,setCategoryError]=useState('');
  const [categoryNotice,setCategoryNotice]=useState<{id:string;message:string;error?:boolean}|null>(null);
  const categoryEditorInput=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(editingCategory) {
      const input=categoryEditorInput.current;
      input?.focus({preventScroll:true});
      const tableWrap=input?.closest<HTMLElement>('.table-wrap');
      if(tableWrap) tableWrap.scrollLeft=0;
    }
  },[editingCategory]);

  const load=useCallback(async()=>{
    setBusy(true);setError('');
    try {
      if(view==='statistics') {
        if(!from||!to) throw new Error('Choose both dates.');
        const end=new Date(to+'T00:00:00+05:00');end.setUTCDate(end.getUTCDate()+1);
        setStats(await api<Stats>('/manager/statistics?from='+encodeURIComponent(isoStart(from))+'&to='+encodeURIComponent(end.toISOString())+'&period='+period));
      }
      if(view==='reference') {
        const [c,l,d,a]=await Promise.all([api<{categories:Category[]}>('/manager/reference/categories'),api<{locations:RefLocation[]}>('/manager/reference/locations'),api<{doctors:DoctorChoice[]}>('/manager/doctors'),api<{audits:ReferenceAudit[]}>('/manager/reference/audit')]);
        setCategories(c.categories);setLocations(l.locations);setReferenceDoctors(d.doctors);setReferenceAudits(a.audits);
      }
    } catch {setError('Could not load this information. Retry.');}
    finally {setBusy(false);}
  },[view,from,to,period]);
  useEffect(()=>{void load()},[load]);
  useEffect(()=>{setWorkloadPage(1)},[workloadSort,from,to,period,workloadPageSize]);

  async function saveCategory(event:FormEvent) {
    event.preventDefault();setCategoryBusy(true);setCategoryError('');setCategoryNotice(null);
    const name=categoryName.trim();
    try {
      const {category}=await api<{category:Category}>(editingCategory?'/manager/reference/categories/'+encodeURIComponent(editingCategory.id):'/manager/reference/categories',{method:editingCategory?'PATCH':'POST',body:JSON.stringify({name})});
      setCategories(current=>[...current.filter(item=>item.id!==category.id),{...category,_count:current.find(item=>item.id===category.id)?._count??{doctors:0}}].sort((a,b)=>a.name.localeCompare(b.name)));
      const message=editingCategory?'Category renamed to '+name+'.':name+' added to doctor categories.';
      setCategoryName('');setEditingCategory(null);await load();
      setCategoryNotice({id:category.id,message});
    } catch(caught) {setCategoryError(caught instanceof Error?caught.message:'Category could not be saved. Please retry.');}
    finally {setCategoryBusy(false);}
  }
  async function toggleCategory(item:Category) {
    if(!window.confirm((item.active?'Deactivate':'Reactivate')+' '+item.name+'? '+item._count.doctors+' doctor profiles are linked.'))return;
    setCategoryBusy(true);setCategoryNotice(null);
    try {
      await api('/manager/reference/categories/'+encodeURIComponent(item.id),{method:'PATCH',body:JSON.stringify({active:!item.active})});
      await load();setCategoryNotice({id:item.id,message:item.name+(item.active?' deactivated. It is hidden from doctor search.':' reactivated. Patients can find it in doctor search.')});
    } catch(caught) {setCategoryNotice({id:item.id,message:caught instanceof Error?caught.message:'Category could not be updated.',error:true});}
    finally {setCategoryBusy(false);}
  }
  function editCategory(item:Category) {
    setEditingCategory(item);setCategoryName(item.name);setCategoryError('');setCategoryNotice(null);
  }

  const title={pricing:'Pricing rules',statistics:'Visit statistics',reference:'Reference data'}[view];
  const maxVisits=Math.max(1,...(stats?.timeSeries??[]).map(item=>item.visits));
  const sortedWorkload=stats?.doctorWorkload.slice().sort((a,b)=>workloadSort==='doctorName'?a.doctorName.localeCompare(b.doctorName):Number(b[workloadSort])-Number(a[workloadSort]))??[];
  const workloadPageCount=Math.max(1,Math.ceil(sortedWorkload.length/workloadPageSize));
  const currentWorkloadPage=Math.min(workloadPage,workloadPageCount);
  const pagedWorkload=sortedWorkload.slice((currentWorkloadPage-1)*workloadPageSize,currentWorkloadPage*workloadPageSize);
  const subtitle=view==='statistics'?'Understand visits, attendance and doctor workload.':'Manage the specialties and places patients can choose.';
  return <div className="admin-page ad-page ad-ops">
    <header className="ad-head">
      <div><h1>{title}</h1><p>{subtitle}</p></div>
      <div className="ad-head-actions">
        <button className="ad-button ad-button-outline" type="button" onClick={()=>void load()} disabled={busy}><Icon name="refresh" size={18}/> Refresh</button>
      </div>
    </header>
    {error&&<div className="admin-alert ad-ops-alert" role="alert"><span>{error}</span><button className="ad-mini" type="button" onClick={()=>void load()}>Retry</button></div>}
    {busy&&<p className="sr-only" role="status">Loading…</p>}

    {view==='statistics'&&<>
      <section className="admin-panel ad-panel ad-range">
        <div className="ad-segment" role="group" aria-label="Quick ranges">
          <button type="button" aria-pressed={from===priorDay(today(),6)&&to===today()} onClick={()=>{setFrom(priorDay(today(),6));setTo(today());}}>Last 7 days</button>
          <button type="button" aria-pressed={from===priorDay(today(),29)&&to===today()} onClick={()=>{setFrom(priorDay(today(),29));setTo(today());}}>Last 30 days</button>
          <button type="button" aria-pressed={from===priorDay(today(),89)&&to===today()} onClick={()=>{setFrom(priorDay(today(),89));setTo(today());}}>Last 90 days</button>
        </div>
        <div className="ad-filters"><label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><label>Group by<select value={period} onChange={e=>setPeriod(e.target.value as typeof period)}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></select></label></div>
      </section>
      {!stats&&!busy&&<p className="ad-empty-state">No statistics available for this range.</p>}
      {stats&&<>
        <section className="admin-metrics-grid ad-stats" aria-label="Visit summary">
          <AdminStat icon="calendar" tone="is-blue" label="Total visits" value={stats.totalVisits} note="Booked or checked in"/>
          <AdminStat icon="chart" tone="is-green" label="Utilization" value={stats.utilization===null?'—':Math.round(stats.utilization*100)+'%'} note="Occupied visit minutes / scheduled minutes"/>
          <AdminStat icon="clock" tone="is-pink" label="No-show rate" value={stats.noShowRate===null?'—':Math.round(stats.noShowRate*100)+'%'} note="Missed / eligible past visits · — means no eligible visits"/>
          <AdminStat icon="users" tone="is-violet" label="New / returning" value={stats.newPatients+' / '+stats.returningPatients} note="Patients in this period"/>
        </section>
        <details className="admin-panel ad-panel ad-chart-panel ad-mobile-secondary">
          <summary>Visits chart</summary>
          <div>
            <div className="admin-panel-header"><div><h2>Visits by {period}</h2><p className="ad-muted">{stats.totalVisits} visits in this period</p></div></div>
            {stats.totalVisits===0?<p className="ad-empty-state">No visits in the selected period.</p>:<div className="ad-bars" role="img" aria-label={'Visits by '+period+': '+stats.timeSeries.map(point=>point.period+' '+point.visits).join(', ')}>{stats.timeSeries.map(point=><div key={point.period} className="ad-bars-col"><span className="ad-bars-value">{point.visits}</span><span className="ad-bars-bar" style={{height:Math.max(4,120*point.visits/maxVisits)+'px'}}/><span className="ad-bars-label">{periodLabel(point.period,period)}</span></div>)}</div>}
            {stats.totalVisits>0&&<details className="ad-details"><summary>Show as a table</summary><DataTable headings={[period==='day'?'Date':period==='week'?'Week of':'Month','Visits']} rows={stats.timeSeries.map(row=>[periodLabel(row.period,period),String(row.visits)])}/></details>}
          </div>
        </details>
        <section className="admin-panel ad-panel">
          <div className="admin-panel-header"><div><h2>Doctor workload</h2><p className="ad-muted">{sortedWorkload.length} doctors</p></div><div className="ad-filters"><label>Sort by<select value={workloadSort} onChange={event=>setWorkloadSort(event.target.value as typeof workloadSort)}><option value="bookedMinutes">Occupied minutes</option><option value="utilization">Utilization</option><option value="doctorName">Name</option></select></label></div></div>
          <DataTable headings={['Doctor','Utilization','Booked','Completed','Occupied / available min','Per working day','Cancelled','No-show']} rows={pagedWorkload.map(row=>[row.doctorName])} wide renderRows={pagedWorkload.map(row=>{const percent=Math.round((row.utilization??0)*100);return <tr key={row.doctorId}>
            <td><span className="ad-cell-with-badge"><Badge text={initials(row.doctorName)} tone="blue"/><span><strong>{row.doctorName}</strong><small>{row.specialty}</small></span></span></td>
            <td><span className="ad-meter"><span className="ad-meter-track"><span className={`ad-meter-fill${percent>=90?' is-high':percent<30?' is-low':''}`} style={{width:Math.min(100,percent)+'%'}}/></span><strong>{percent}%</strong></span></td>
            <td>{row.bookedCount}</td><td>{row.completedCount}</td><td>{row.bookedMinutes} / {row.availableMinutes}</td><td>{row.averageAppointmentsPerWorkingDay.toFixed(1)}</td><td>{row.cancelled??0}</td><td className={(row.expired??0)>0?'ad-num-warn':undefined}>{row.expired??0}</td>
          </tr>;})}/>
          {sortedWorkload.length>workloadPageSize&&<nav className="hp-pagination" aria-label="Doctor workload pages"><span>{(currentWorkloadPage-1)*workloadPageSize+1}–{Math.min(currentWorkloadPage*workloadPageSize,sortedWorkload.length)} of {sortedWorkload.length}</span><div><button type="button" className="ad-mini" disabled={currentWorkloadPage===1} onClick={()=>setWorkloadPage(currentWorkloadPage-1)}>Previous</button><span>Page {currentWorkloadPage} of {workloadPageCount}</span><button type="button" className="ad-mini" disabled={currentWorkloadPage===workloadPageCount} onClick={()=>setWorkloadPage(currentWorkloadPage+1)}>Next</button></div></nav>}
        </section>
        <details className="ad-mobile-secondary">
          <summary>By specialty and office</summary>
          <section className="ad-grid ad-grid-even">
            <section className="admin-panel ad-panel"><div className="admin-panel-header"><div><h2>By specialty</h2></div></div><MiniBars label="Visits by specialty" values={stats.bySpecialty}/></section>
            <section className="admin-panel ad-panel"><div className="admin-panel-header"><div><h2>By office</h2></div></div><MiniBars label="Visits by office or location" values={stats.byOffice}/></section>
          </section>
        </details>
      </>}
    </>}

    {view==='reference'&&<>
      <div className="ad-segment" role="tablist" aria-label="Reference data">
        <button type="button" role="tab" aria-selected={tab==='categories'} aria-pressed={tab==='categories'} onClick={()=>setTab('categories')}>Doctor categories</button>
        <button type="button" role="tab" aria-selected={tab==='locations'} aria-pressed={tab==='locations'} onClick={()=>setTab('locations')}>Clinic places</button>
        <button type="button" role="tab" aria-selected={tab==='doctors'} aria-pressed={tab==='doctors'} onClick={()=>setTab('doctors')}>Doctor offices</button>
      </div>
      {tab==='categories'&&<section className="admin-panel ad-panel ad-reference-categories" aria-label="Doctor categories">
        <div className="admin-panel-header"><div><h2>Doctor categories</h2><p className="ad-muted">{categories.filter(item=>item.active).length} active · inactive ones are hidden from doctor search</p></div>
          {!editingCategory&&<div className="ad-category-form"><form className="ad-inline-form" onSubmit={saveCategory}><label className="sr-only" htmlFor="ad-category-add-name">New category</label><input id="ad-category-add-name" value={categoryName} onChange={event=>{setCategoryName(event.target.value);setCategoryError('');}} minLength={2} maxLength={80} required placeholder="New category name" disabled={categoryBusy}/><button className="ad-button" type="submit" disabled={categoryBusy}>{categoryBusy?'Saving…':'Add category'}</button></form>
          {categoryError&&<ActionFeedback variant="error">{categoryError}</ActionFeedback>}</div>}
        </div>
        {categoryNotice&&!categories.some(item=>item.id===categoryNotice.id)&&<div className="ad-category-feedback"><ActionFeedback variant={categoryNotice.error?'error':'success'} onDismiss={()=>setCategoryNotice(null)}>{categoryNotice.message}</ActionFeedback></div>}
        <div className="table-wrap"><table className="admin-table"><thead><tr><th>Category</th><th>Doctors</th><th>Status</th><th aria-label="Actions"/></tr></thead><tbody>{categories.map(item=><Fragment key={item.id}><tr className={`${item.active?undefined:'is-ended'}${editingCategory?.id===item.id?' is-editing':''}`}><td><span className="ad-cell-with-badge"><Badge text={item.name[0]?.toUpperCase()??'?'} tone={item.active?'violet':'grey'}/><span><strong>{item.name}</strong>{editingCategory?.id===item.id&&<span className="ad-editing-label">Editing</span>}</span></span></td><td>{plural(item._count.doctors,'doctor')}</td><td>{item.active?<span className="admin-status admin-status-active ad-dot">Active</span>:<span className="admin-status admin-status-muted ad-dot">Inactive</span>}</td><td className="ad-row-actions">{editingCategory?.id===item.id?null:<><button className="ad-mini" type="button" disabled={categoryBusy} onClick={()=>editCategory(item)}>Edit</button><button className={'ad-mini'+(item.active?' is-danger':'')} type="button" disabled={categoryBusy} onClick={()=>void toggleCategory(item)}>{item.active?'Deactivate':'Reactivate'}</button></>}</td></tr>{editingCategory?.id===item.id&&<tr className="ad-category-editor-row"><td colSpan={4}><form className="ad-inline-form" onSubmit={saveCategory}><label htmlFor={'ad-category-edit-'+item.id}><span className="sr-only">Editing category name</span><input ref={categoryEditorInput} id={'ad-category-edit-'+item.id} aria-invalid={Boolean(categoryError)} aria-describedby={categoryError?'ad-category-edit-error-'+item.id:undefined} value={categoryName} onChange={event=>{setCategoryName(event.target.value);setCategoryError('');}} minLength={2} maxLength={80} required disabled={categoryBusy}/></label><button className="ad-button" type="submit" disabled={categoryBusy||categoryName.trim()===item.name}>{categoryBusy?'Saving…':'Save'}</button><button className="ad-button ad-button-outline" type="button" disabled={categoryBusy} onClick={()=>{setEditingCategory(null);setCategoryName('');setCategoryError('');}}>Cancel</button></form>{categoryError&&<div id={'ad-category-edit-error-'+item.id}><ActionFeedback variant="error">{categoryError}</ActionFeedback></div>}</td></tr>}{categoryNotice?.id===item.id&&<tr className="ad-category-feedback-row"><td colSpan={4}><ActionFeedback variant={categoryNotice.error?'error':'success'} onDismiss={()=>setCategoryNotice(null)}>{categoryNotice.message}</ActionFeedback></td></tr>}</Fragment>)}</tbody></table></div>
      </section>}
      {tab==='locations'&&<LocationColumns locations={locations} onSaved={load}/>}
      {tab==='doctors'&&<DoctorOffices doctors={referenceDoctors} locations={locations} onSaved={load}/>}
      <details className="admin-panel ad-panel ad-reference-audit">
        <summary><span><strong>Recent reference changes</strong><small>Audit trail for categories and locations</small></span></summary>
        {referenceAudits.length===0?<p className="ad-empty-state">No changes recorded yet.</p>:<ShowMore limit={3} noun="change" items={referenceAudits} render={items=><Timeline items={items.map(audit=>({id:audit.id,at:audit.createdAt,tone:audit.action==='deactivated'?'red':audit.action==='created'?'green':'blue',chip:audit.entity==='category'?'S':audit.entity==='location'?'L':'D',title:<><strong>{audit.actor?audit.actor.firstName+' '+audit.actor.lastName:'Manager'}</strong> {referenceAction(audit.action,audit.entity)}</>,meta:dateTimeLabel(audit.createdAt),change:referenceChange(audit.oldValue,audit.newValue)?<ChangeText text={referenceChange(audit.oldValue,audit.newValue)}/>:undefined}))}/>}/>}
      </details>
    </>}
  </div>;
}

function referenceChange(oldValue:unknown,newValue:unknown) {
  const read=(value:unknown)=>{if(!value||typeof value!=='object')return '';const record=value as {name?:unknown;active?:unknown};return [record.name!==undefined?String(record.name):'',record.active!==undefined?(record.active?'active':'inactive'):''].filter(Boolean).join(', ');};
  const before=read(oldValue);const after=read(newValue);
  return before?before+' → '+after:after;
}

const plural=(count:number,noun:string)=>`${count} ${noun}${count===1?'':'s'}`;
/** Consultation types a visit price can target; the most specific matching one wins. */
function referenceAction(action:string,entity:string) {
  if(entity==='doctor-office')return action==='chosen-by-doctor'?'chose their own office':'assigned a doctor\'s office';
  const thing=entity==='category'?'a specialty':entity==='location'?'a location':entity;
  const verb=({created:'added',renamed:'renamed',moved:'moved',updated:'updated',deactivated:'deactivated',reactivated:'reactivated'} as Record<string,string>)[action]??action;
  return verb+' '+thing;
}
function periodLabel(value:string,period:'day'|'week'|'month') {
  if(/^\d{4}-\d{2}$/.test(value))return new Intl.DateTimeFormat('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T00:00:00Z'));
  if(/^\d{4}-\d{2}-\d{2}/.test(value)){const label=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value.slice(0,10)+'T00:00:00Z'));return period==='month'?new Intl.DateTimeFormat('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value.slice(0,10)+'T00:00:00Z')):label;}
  return value;
}
/** Shows the first `limit` items with a button for the rest, so long lists don't stretch the page. */
function ShowMore<T>({items,limit,noun,render}:{items:T[];limit:number;noun:string;render:(items:T[])=>ReactNode}) {
  const [all,setAll]=useState(false);
  const shown=all?items:items.slice(0,limit);
  return <>{render(shown)}{items.length>limit&&<button className="ad-mini ad-show-more" type="button" aria-expanded={all} onClick={()=>setAll(value=>!value)}>{all?'Show fewer':`Show all ${plural(items.length,noun)}`}</button>}</>;
}

function MiniBars({label,values}:{label:string;values:{name:string;visits:number}[]}) {const max=Math.max(1,...values.map(item=>item.visits));if(values.length===0)return <p className="ad-empty-state">No visits in this period.</p>;return <figure className="ad-mini-chart" aria-label={label}><ShowMore limit={8} noun="row" items={values} render={items=><ul>{items.map(item=><li key={item.name}><span title={item.name}>{item.name}</span><span className="ad-bar-track"><span className="ad-bar" style={{width:(item.visits/max*100)+'%'}}/></span><strong>{item.visits}</strong></li>)}</ul>}/></figure>;}

function DataTable({headings,rows,renderRows,wide}:{headings:string[];rows:string[][];renderRows?:ReactNode;wide?:boolean}) {
  return <div className={`table-wrap${wide?' ad-scroll':''}`}><table className={`admin-table${wide?' is-wide':''}`}><thead><tr>{headings.map(item=><th key={item}>{item}</th>)}</tr></thead><tbody>{renderRows??rows.map((row,index)=><tr key={index}>{row.map((value,cell)=><td key={cell}>{value}</td>)}</tr>)}</tbody></table>{rows.length===0&&<p className="ad-empty-state">No records available.</p>}</div>;
}

const initials=(name:string)=>name.replace(/^Dr\.\s*/,'').split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]?.toUpperCase()??'').join('')||'?';
/** A small rounded square with initials or a letter, tinted by tone (the reference tables' row icons). */
function Badge({text,tone='blue'}:{text:string;tone?:'blue'|'violet'|'green'|'amber'|'pink'|'grey'}) {return <span className={`ad-badge is-${tone}`} aria-hidden="true">{text}</span>;}
type TimelineItem={id:string;at:string;tone:'green'|'red'|'blue'|'amber'|'grey';chip?:string;title:ReactNode;meta:string;change?:ReactNode};
/** Version-history list: a dot or chip per entry on a vertical line, newest first. */
function Timeline({items}:{items:TimelineItem[]}) {
  return <ol className="ad-timeline">{items.map(item=><li key={item.id} className={`is-${item.tone}`}>
    <span className="ad-timeline-mark" aria-hidden="true">{item.chip??''}</span>
    <div className="ad-timeline-body"><p className="ad-timeline-title">{item.title}</p><p className="ad-timeline-meta">{item.meta}</p>{item.change&&<p className="ad-timeline-change">{item.change}</p>}</div>
  </li>)}</ol>;
}
/** "14,000 KZT → 15,000 KZT" with the new value in bold. */
function ChangeText({text}:{text:string}) {const [before,after]=text.split(' → ');return after!==undefined?<><span className="ad-old">{before.replace(/^Price: /,'')}</span> <span aria-hidden="true">→</span><span className="sr-only">to</span> <strong>{after}</strong></>:<>{text}</>;}

export default function AdminOperationsPage({view}:{view:'pricing'|'statistics'|'reference'}) { return view==='pricing'?<ManagerPricingPage/>:<BusinessOperations view={view}/>; }
