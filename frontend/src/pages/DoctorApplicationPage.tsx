import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApplicationProfile, authApi, QualificationUpload as DocumentData } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { QualificationUpload } from '../components/QualificationUpload';
import { QualificationPreview } from '../components/QualificationPreview';
import { Icon } from '../components/Icons';
import { ActionFeedback } from '../components/ActionFeedback';

const statusCopy = {
  PENDING: {
    title: 'Your application is under review',
    text: 'Your account is ready. A manager will review your qualification document before you can accept patients.',
    label: 'Pending review',
    icon: 'clock',
  },
  APPROVED: {
    title: 'You’re ready to start your practice',
    text: 'Your doctor account is approved. Choose where you see patients, then publish your available times.',
    label: 'Approved',
    icon: 'check',
  },
  REJECTED: {
    title: 'Your application needs an update',
    text: 'Review the manager’s feedback below. You can correct your details and submit a new document.',
    label: 'Action required',
    icon: 'file',
  },
} as const;

export default function DoctorApplicationPage() {
  const { refreshProfile } = useAuth();
  const [doctor, setDoctor] = useState<ApplicationProfile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(false);
  const [editing, setEditing] = useState(false);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [categoryId, setCategoryId] = useState('');
  const [document, setDocument] = useState<DocumentData | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await authApi.myApplication();
      setDoctor(result.doctor);
      setCategoryId(result.doctor.category.id);
      setError('');
      await refreshProfile();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load your application.');
    } finally {
      setLoading(false);
    }
  }, [refreshProfile]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (doctor?.verificationStatus !== 'PENDING') return;
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [doctor?.verificationStatus, load]);

  async function edit() {
    setEditing(true);
    setNotice('');
    setError('');
    try {
      setCategories((await api<{ categories: typeof categories }>('/categories')).categories);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load specialties. Please retry.');
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!document) {
      setError('Choose your updated qualification document.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await authApi.resubmitApplication({ categoryId, document });
      setNotice('Updated application submitted for manager review.');
      setEditing(false);
      setDocument(null);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not resubmit your application.');
    } finally {
      setBusy(false);
    }
  }

  const copy = doctor ? statusCopy[doctor.verificationStatus] : null;

  return (
    <section className="pp-information pp-profile-section pp-verification-section" aria-labelledby="pp-verification-heading">
      <header className="pp-section-heading pp-profile-content-heading">
        <div>
          <h2 id="pp-verification-heading">Verification</h2>
          <p>Review your application and qualification status.</p>
        </div>
        <button className="pp-edit-button pp-section-action" type="button" onClick={() => void load()}>
          <Icon name="refresh" size={17}/> Refresh status
        </button>
      </header>
      {loading && <p className="pp-inline-status" role="status">Loading your application…</p>}
      {error && !editing && <div className="pp-alert" role="alert"><span>{error}</span><button type="button" onClick={() => void load()}>Retry</button></div>}
      {doctor && copy && (
        <div className="pp-verification-grid">
          <section className={`ob-status-card pp-verification-status is-${doctor.verificationStatus.toLowerCase()}`} aria-labelledby="pp-verification-status-title">
            <span className="ob-status-mark"><Icon name={copy.icon} size={22}/></span>
            <span className="ob-status-label">{copy.label}</span>
            <h3 id="pp-verification-status-title">{copy.title}</h3>
            <p>{copy.text}</p>
            {notice && <ActionFeedback>{notice}</ActionFeedback>}
            {doctor.verificationStatus === 'REJECTED' && (
              <div className="ob-feedback"><strong>Manager’s feedback</strong><p>{doctor.application?.rejectionReason}</p></div>
            )}
            {doctor.verificationStatus === 'APPROVED' ? (
              <div className="ob-actions">
                <Link className="ob-button" to="/doctor/practice">Set up practice <Icon name="arrow-right" size={17}/></Link>
                <Link className="ob-button secondary" to="/doctor/schedule">Open schedule</Link>
              </div>
            ) : doctor.verificationStatus === 'REJECTED' && !editing ? (
              <button className="ob-button" type="button" onClick={() => void edit()}>Update and resubmit <Icon name="arrow-right" size={17}/></button>
            ) : (
              <p className="ob-help"><Icon name="bell" size={16}/> We’ll notify you when a decision is made.</p>
            )}
            <ol className="ob-progress-list">
              <li className="is-done"><Icon name="check" size={17}/><span>Account created</span></li>
              <li className="is-done"><Icon name="check" size={17}/><span>Qualification submitted</span></li>
              <li className={doctor.verificationStatus === 'APPROVED' ? 'is-done' : ''}>
                <Icon name={doctor.verificationStatus === 'APPROVED' ? 'check' : 'clock'} size={17}/>
                <span>{doctor.verificationStatus === 'APPROVED' ? 'Account approved' : 'Manager review'}</span>
              </li>
              <li><Icon name="calendar" size={17}/><span>Set up practice and availability</span></li>
            </ol>
          </section>
          <aside className="ob-card pp-verification-details">
            <h3>Application details</h3>
            <dl className="ob-review">
              <div><dt>Specialty</dt><dd>{doctor.category.name}</dd></div>
              <div><dt>Submitted</dt><dd>{doctor.application ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Almaty' }).format(new Date(doctor.application.submittedAt)) : 'Established account'}</dd></div>
              <div><dt>Document</dt><dd>{doctor.application?.documentName ?? 'No application required for this established account'}</dd></div>
            </dl>
            {doctor.application && (
              <button className="ob-button secondary" type="button" onClick={() => setPreview(true)}>
                <Icon name="file" size={17}/> View submitted document
              </button>
            )}
            <p className="ob-help"><Icon name="shield" size={15}/> Your document is private. Patients cannot access it.</p>
          </aside>
        </div>
      )}
      {editing && doctor && (
        <section className="ob-card ob-resubmit pp-verification-resubmit" aria-labelledby="pp-resubmit-heading">
          <h3 id="pp-resubmit-heading">Update your application</h3>
          <p className="ob-muted">Address the feedback and upload your updated document.</p>
          <form onSubmit={submit}>
            {error && <div className="pp-alert" role="alert"><span>{error}</span>{!categories.length && <button type="button" onClick={() => void edit()}>Retry</button>}</div>}
            <label className="ob-field"><span>Specialty</span><select value={categoryId} onChange={event => setCategoryId(event.target.value)} required>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <QualificationUpload value={document} onChange={setDocument}/>
            <div className="pp-form-actions">
              <button type="button" className="pp-cancel" onClick={() => { setEditing(false); setError(''); }} disabled={busy}>Cancel</button>
              <button className="pp-save" disabled={busy}>{busy ? 'Submitting…' : 'Resubmit application'}</button>
            </div>
          </form>
        </section>
      )}
      {preview && doctor?.application && (
        <QualificationPreview path="/doctors/me/application/document" name={doctor.application.documentName} type={doctor.application.documentType} onClose={() => setPreview(false)}/>
      )}
    </section>
  );
}
