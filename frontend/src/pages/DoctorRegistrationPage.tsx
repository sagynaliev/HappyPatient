import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, QualificationUpload as DocumentData } from '../lib/api';
import { QualificationUpload } from '../components/QualificationUpload';
import { Icon } from '../components/Icons';
import { getIinError, isValidPhone } from '../lib/iin';

export default function DoctorRegistrationPage() {
  const { registerDoctor } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [data, setData] = useState({ firstName: '', lastName: '', email: '', phone: '', iin: '', password: '', confirmPassword: '', categoryId: '' });
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [document, setDocument] = useState<DocumentData | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  async function loadCategories() {
    setLoadingCategories(true); setCategoryError('');
    try { setCategories((await api<{ categories: typeof categories }>('/categories')).categories); }
    catch { setCategoryError('We could not load specialties. Please retry.'); }
    finally { setLoadingCategories(false); }
  }
  useEffect(() => { void loadCategories(); }, []);
  useEffect(() => { heading.current?.focus(); }, [step]);
  const set = (key: keyof typeof data, value: string) => {
    setData(d => ({ ...d, [key]: value }));
    setFieldErrors(errors => { const next = { ...errors }; delete next[key]; return next; });
  };
  function showFieldError(key: string, message: string) {
    setFieldErrors({ [key]: message });
    window.document.getElementById('doctor-' + key)?.focus();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (step === 0) {
      const account = readAccountValues(event.currentTarget);
      setData(account);
      const iinError = getIinError(account.iin);
      if (iinError) { showFieldError('iin',iinError); return; }
      if (!isValidPhone(account.phone)) { showFieldError('phone','Enter a valid phone number, including your country code.'); return; }
      if (account.password.length < 8) { showFieldError('password','Use at least 8 characters.'); return; }
      if (account.password !== account.confirmPassword) { showFieldError('confirmPassword','The passwords do not match.'); return; }
      setStep(1); return;
    }
    if (!data.categoryId || !document) { setError('Choose your specialty and upload your qualification document.'); return; }
    if (step === 1) { setStep(2); return; }
    if (!consent) { setError('Please confirm that your details and document are accurate.'); return; }
    setBusy(true);
    try { await registerDoctor({ ...data, document }); navigate('/doctor/application', { replace: true }); }
    catch (caught) {
      if (caught instanceof ApiError && caught.details?.length) {
        const fields = Object.fromEntries(caught.details.map(detail => [detail.path[0],detail.message]));
        const accountFields = Object.keys(fields).filter(key => key in data && key !== 'categoryId');
        setFieldErrors(fields); setStep(accountFields.length ? 0 : 1);
        setError('Check the highlighted fields. Your details and document have been kept.');
        requestAnimationFrame(() => window.document.getElementById('doctor-'+(accountFields[0]??'category'))?.focus());
      } else setError(caught instanceof Error ? caught.message : 'Your application could not be submitted. Your details are still here. Please try again.');
    }
    finally { setBusy(false); }
  }
  function readAccountValues(form: HTMLFormElement | null) {
    const values = form ? new FormData(form) : null;
    const account = { ...data };
    for (const key of ['firstName','lastName','email','phone','iin','password','confirmPassword'] as const) {
      account[key] = String(values?.get(key) ?? data[key]);
    }
    return account;
  }
  function togglePasswordVisibility(checkbox: HTMLInputElement) {
    // Password managers may fill the DOM without firing a React input event.
    setData(readAccountValues(checkbox.form));
    // Recreate the inputs to clear a browser's retained secure AutoFill rendering.
    setShowPassword(checkbox.checked);
  }
  const field = (key: keyof typeof data, label: string, type = 'text', complete?: string) => <label className="ob-field" htmlFor={'doctor-'+key}><span id={'doctor-'+key+'-label'}>{label} <b aria-hidden="true">*</b></span><input key={key+'-'+type} name={key} id={'doctor-'+key} aria-labelledby={'doctor-'+key+'-label'} type={type} autoComplete={(key==='password'||key==='confirmPassword')&&type==='text'?'off':complete} autoCapitalize={key==='password'||key==='confirmPassword'?'none':undefined} spellCheck={key==='password'||key==='confirmPassword'?false:undefined} inputMode={key==='iin'?'numeric':undefined} value={data[key]} onChange={e => set(key, key === 'iin' ? e.target.value.replace(/\D/g,'').slice(0,12) : e.target.value)} aria-invalid={Boolean(fieldErrors[key])} aria-describedby={fieldErrors[key]?'doctor-'+key+'-error':undefined} required minLength={key==='password'||key==='confirmPassword'?8:undefined} maxLength={key==='iin'?12:128}/>{fieldErrors[key]&&<small className="ob-field-error" id={'doctor-'+key+'-error'} role="alert">{fieldErrors[key]}</small>}</label>;
  return <div className="ob-register">
    <aside className="ob-intro"><span className="ob-icon"><Icon name="stethoscope" size={32}/></span><p className="ob-eyebrow">For healthcare professionals</p><h1>Your practice.<br/>A clearer working day.</h1><p>Connect with patients, organize your schedule and keep care records in one place.</p><ol><li><span>1</span><div><strong>Create your account</strong><p>Your professional profile starts here.</p></div></li><li><span>2</span><div><strong>Get verified</strong><p>A manager reviews your qualification document.</p></div></li><li><span>3</span><div><strong>Start accepting patients</strong><p>Choose your practice and open your available times.</p></div></li></ol><Link to="/register">Looking for care? Register as a patient <span aria-hidden="true">→</span></Link></aside>
    <section className="ob-register-main">
      <div className="ob-register-top"><Link to="/">← Back to HappyPatient</Link><span>Already registered? <Link to="/login">Sign in</Link></span></div>
      <div className="ob-form-card">
        <ol className="ob-steps" aria-label="Application progress">{['Account','Professional details','Review'].map((label,i) => <li key={label} aria-current={i === step ? 'step' : undefined} className={i<=step?'is-current':''}><span>{i<step?<Icon name="check" size={15}/>:i+1}</span>{label}</li>)}</ol>
        <p className="ob-eyebrow">Doctor registration · Step {step+1} of 3</p><h2 ref={heading} tabIndex={-1}>{['Create your doctor account','Tell us about your practice','Review your application'][step]}</h2><p className="ob-muted">{['Use your own contact details. You will use this email to sign in.','Choose your specialty and share a document confirming your qualification.','Check everything before submitting. You can accept patients after approval.'][step]}</p>
        {error && <div className="ob-alert" role="alert"><Icon name="warning"/><span>{error}</span></div>}
        {categoryError&&<div className="ob-alert" role="alert"><span>{categoryError}</span><button type="button" onClick={()=>void loadCategories()}>Retry</button></div>}
        <form onSubmit={submit}>
          {step===0&&<><div className="ob-form-grid">{field('firstName','First name','text','given-name')}{field('lastName','Last name','text','family-name')}</div>{field('email','Email address','email','email')}{field('phone','Phone number','tel','tel')}{field('iin','IIN','text')}
            <div className="ob-form-grid">{field('password','Password',showPassword?'text':'password','new-password')}{field('confirmPassword','Confirm password',showPassword?'text':'password','new-password')}</div><label className="ob-check"><input type="checkbox" checked={showPassword} onChange={e=>togglePasswordVisibility(e.currentTarget)}/> Show passwords</label><p className="ob-help">Use at least 8 characters. Your contact details must be unique.</p></>}
          {step===1&&<><label className="ob-field" htmlFor="doctor-category"><span id="doctor-category-label">Specialty <b aria-hidden="true">*</b></span><select aria-labelledby="doctor-category-label" id="doctor-category" value={data.categoryId} onChange={e=>set('categoryId',e.target.value)} required disabled={loadingCategories||!categories.length} aria-invalid={Boolean(fieldErrors.categoryId)} aria-describedby={fieldErrors.categoryId?'doctor-category-error':undefined}><option value="">{loadingCategories?'Loading specialties…':'Choose your specialty'}</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>{!loadingCategories&&!categoryError&&!categories.length&&<small role="status">No specialties are available yet. Please contact the platform manager.</small>}{fieldErrors.categoryId&&<small id="doctor-category-error" className="ob-field-error" role="alert">{fieldErrors.categoryId}</small>}</label><QualificationUpload value={document} errorMessage={fieldErrors.document} onChange={value=>{setDocument(value);setFieldErrors(errors=>{const next={...errors};delete next.document;return next;});}}/></>}
          {step===2&&<><dl className="ob-review"><div><dt>Name</dt><dd>{data.firstName} {data.lastName}</dd></div><div><dt>Email</dt><dd>{data.email}</dd></div><div><dt>Phone</dt><dd>{data.phone}</dd></div><div><dt>Specialty</dt><dd>{categories.find(c=>c.id===data.categoryId)?.name}</dd></div><div><dt>Document</dt><dd><Icon name="file" size={16}/>{document?.name}</dd></div></dl><label className="ob-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required/><span>I confirm that these details are accurate and this document belongs to me.</span></label><p className="ob-help">Your application will be marked Pending review. We will notify you of the decision.</p></>}
          <div className="ob-actions">{step>0&&<button type="button" className="ob-button secondary" onClick={()=>{setError('');setStep(step-1);}} disabled={busy}>Back</button>}<button className="ob-button" disabled={busy||(step===1&&(loadingCategories||!categories.length))}>{busy?'Submitting application…':step===2?'Submit application':step===1?'Review application':'Continue'}<Icon name="arrow-right" size={17}/></button></div>
        </form>
      </div>
    </section>
  </div>;
}
