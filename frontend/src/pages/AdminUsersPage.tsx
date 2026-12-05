import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { Icon } from '../components/Icons';
import '../styles/adminOperations.css';

type Person={id:string;firstName:string;lastName:string;email:string;phone:string|null;role:'PATIENT'|'DOCTOR';maskedIin:string|null;doctor?:{verificationStatus:string;category:{name:string};city:string|null;clinicName:string|null;streetAddress:string|null;office:string|null}|null};
export default function AdminUsersPage(){
  const [people,setPeople]=useState<Person[]>([]),[role,setRole]=useState('ALL'),[search,setSearch]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const load=useCallback(async()=>{setLoading(true);try{const r=await api<{users:Person[]}>('/manager/users');setPeople(r.users);setError('');}catch(e){setError(e instanceof Error?e.message:'Could not load the directory.');}finally{setLoading(false);}},[]);
  useEffect(()=>{void load();},[load]);
  const visible=people.filter(p=>(role==='ALL'||p.role===role)&&[p.firstName,p.lastName,p.email,p.phone??'',p.doctor?.category.name??''].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  return <div className="admin-page manager-directory-page"><header className="ob-page-head"><div><p className="ob-eyebrow">People</p><h1>Patient & doctor directory</h1><p className="ob-muted">Find contact and practice details across the platform.</p></div><Link className="ob-button secondary" to="/manager/doctors">Review doctor applications</Link></header>
    <div className="ob-review-toolbar"><label className="ob-search"><Icon name="search" size={18}/><input aria-label="Search directory" placeholder="Search name, email, phone or specialty" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="ob-field"><span className="sr-only">Role</span><select aria-label="Role" value={role} onChange={e=>setRole(e.target.value)}><option value="ALL">Patients & doctors</option><option value="PATIENT">Patients</option><option value="DOCTOR">Doctors</option></select></label><span className="ob-muted" role="status">{visible.length} people</span></div>
    {error&&<div className="ob-alert" role="alert">{error}<button onClick={()=>void load()}>Retry</button></div>}
    <section className="ob-card"><div className="table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>Specialty & verification</th><th>Practice address</th></tr></thead><tbody>{visible.map(p=><tr key={p.id}><td><strong>{p.firstName} {p.lastName}</strong><small>{p.maskedIin?'IIN '+p.maskedIin:''}</small></td><td><a href={'mailto:'+p.email}>{p.email}</a>{p.phone&&<small><a href={'tel:'+p.phone}>{p.phone}</a></small>}</td><td>{p.role==='DOCTOR'?'Doctor':'Patient'}</td><td>{p.doctor?<>{p.doctor.category.name}<small>{p.doctor.verificationStatus==='APPROVED'?'Approved':p.doctor.verificationStatus==='PENDING'?'Pending review':'Rejected'}</small></>:'—'}</td><td>{p.doctor?[p.doctor.city,p.doctor.clinicName,p.doctor.streetAddress,p.doctor.office].filter(Boolean).join(', ')||'Not set yet':'—'}</td></tr>)}</tbody></table></div>{loading?<p className="ob-empty" role="status">Loading people…</p>:!visible.length&&<p className="ob-empty">No people match these filters.</p>}</section>
  </div>;
}
