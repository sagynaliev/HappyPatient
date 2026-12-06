import { FormEvent, Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from '../components/Icons';
import { AdminDialog } from '../components/ReferenceLocations';
import { SearchableSelect } from '../components/SearchableSelect';
import { ActionFeedback } from '../components/ActionFeedback';
import '../styles/adminOperations.css';

type Kind = 'visit' | 'treatment';
type Choice = { id: string; name: string; specialty?: string };
type Rule = { id: string; kind: Kind; amountKzt: number; active: boolean; doctorId: string | null; categoryId: string | null; consultationType: string | null; serviceCode: string | null; serviceName: string | null; effectiveFrom: string; effectiveTo: string | null; versionOfId: string | null; createdBy?: { firstName: string; lastName: string } | null };
type Notice = { ruleId: string; title: string; detail: string };
const money = (n: number) => new Intl.NumberFormat('en-US').format(n) + ' KZT';
const date = (s: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Almaty' }).format(new Date(s));
const localNow = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Almaty', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).replace(' ', 'T');
const typeOptions = [['', 'All consultation types'], ['in-person:first', 'In-person · First visit'], ['in-person:follow-up', 'In-person · Follow-up'], ['online:first', 'Online · First visit'], ['online:follow-up', 'Online · Follow-up']];

export default function ManagerPricingPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [categories, setCategories] = useState<Choice[]>([]);
  const [doctors, setDoctors] = useState<Choice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [kind, setKind] = useState<Kind>('visit');
  const [search, setSearch] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [editing, setEditing] = useState<Rule | null | undefined>(undefined);
  const [history, setHistory] = useState<Rule | null>(null);
  const [deactivate, setDeactivate] = useState<Rule | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [form, setForm] = useState({ amount: '', scope: 'all', doctorId: '', categoryId: '', consultationType: '', serviceName: '', serviceCode: '', effectiveFrom: localNow(), effectiveTo: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [r, c, d] = await Promise.all([api<{ rules: Rule[] }>('/manager/pricing'), api<{ categories: Choice[] }>('/manager/reference/categories'), api<{ doctors: Choice[] }>('/manager/doctors')]);
      setRules(r.rules); setCategories(c.categories); setDoctors(d.doctors);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load prices.');
      return false;
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const live = (rule: Rule) => rule.active && (!rule.effectiveTo || Date.parse(rule.effectiveTo) > Date.now());
  const scope = (rule: Rule) => rule.doctorId ? doctors.find(d => d.id === rule.doctorId)?.name ?? 'Selected doctor' : rule.categoryId ? categories.find(c => c.id === rule.categoryId)?.name ?? 'Selected specialty' : 'All doctors';
  const title = (rule: Rule) => rule.serviceName || typeOptions.find(([key]) => key === rule.consultationType)?.[1] || 'Consultation';
  const visible = useMemo(() => rules.filter(rule => rule.kind === kind && (showHistory || live(rule)) && [rule.serviceName ?? '', rule.serviceCode ?? '', scope(rule)].some(text => text.toLowerCase().includes(search.toLowerCase()))), [rules, kind, showHistory, search, doctors, categories]);
  function open(rule: Rule | null) {
    setEditing(rule); setFormError('');
    setForm({ amount: rule ? String(rule.amountKzt) : '', scope: rule?.doctorId ? 'doctor' : rule?.categoryId ? 'specialty' : 'all', doctorId: rule?.doctorId ?? '', categoryId: rule?.categoryId ?? '', consultationType: rule?.consultationType ?? '', serviceName: rule?.serviceName ?? '', serviceCode: rule?.serviceCode ?? '', effectiveFrom: localNow(), effectiveTo: '' });
  }
  const change = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));
  async function save(event: FormEvent) {
    event.preventDefault(); setFormError('');
    const amount = Number(form.amount);
    if (form.amount === '' || !Number.isSafeInteger(amount) || amount < 0) { setFormError('Enter a whole number of KZT, including 0 for a free service.'); return; }
    if (kind === 'visit' && form.scope === 'doctor' && !form.doctorId) { setFormError('Choose a doctor from the search results.'); return; }
    if (kind === 'visit' && form.scope === 'specialty' && !form.categoryId) { setFormError('Choose a specialty from the search results.'); return; }
    setBusy(true);
    try {
      const { rule } = await api<{ rule: Rule }>(editing ? '/manager/pricing/' + editing.id : '/manager/pricing', {
        method: editing ? 'PATCH' : 'POST', body: JSON.stringify({ kind, amountKzt: amount, doctorId: kind === 'visit' && form.scope === 'doctor' ? form.doctorId : null, categoryId: form.scope === 'specialty' || kind === 'treatment' ? form.categoryId || null : null, consultationType: kind === 'visit' ? form.consultationType || null : null, serviceName: kind === 'treatment' ? form.serviceName.trim() : null, serviceCode: kind === 'treatment' ? form.serviceCode.trim() : null, effectiveFrom: new Date(form.effectiveFrom + ':00+05:00').toISOString(), effectiveTo: form.effectiveTo ? new Date(form.effectiveTo + ':00+05:00').toISOString() : null })
      });
      setRules(current => [rule, ...current.filter(item => item.id !== rule.id).map(item => item.id === editing?.id ? { ...item, effectiveTo: rule.effectiveFrom } : item)]);
      setEditing(undefined);
      const refreshed = await load();
      setNotice({ ruleId: rule.id, title: 'Price saved', detail: refreshed ? title(rule) + ' · ' + money(rule.amountKzt) + '. Existing bookings keep their fixed charges.' : 'Your price is saved. The list could not refresh; use Retry to reload it.' });
    } catch (caught) { setFormError(caught instanceof Error ? caught.message : 'The price could not be saved.'); }
    finally { setBusy(false); }
  }
  async function closeRule() {
    if (!deactivate) return;
    setBusy(true); setFormError('');
    try {
      const { rule } = await api<{ rule: Rule }>('/manager/pricing/' + deactivate.id, { method: 'PATCH', body: JSON.stringify({ active: false }) });
      setRules(current => current.map(item => item.id === rule.id ? rule : item));
      setDeactivate(null);
      const refreshed = await load();
      setNotice({ ruleId: rule.id, title: 'Price deactivated', detail: refreshed ? title(rule) + ' is no longer offered for new bookings. Existing fixed charges stay unchanged.' : 'The price is deactivated. The list could not refresh; use Retry to reload it.' });
    } catch (caught) { setFormError(caught instanceof Error ? caught.message : 'Could not deactivate this price.'); }
    finally { setBusy(false); }
  }
  function chain(rule: Rule) {
    let first = rule; const seen = new Set<string>();
    while (first.versionOfId && !seen.has(first.id)) { seen.add(first.id); const previous = rules.find(item => item.id === first.versionOfId); if (!previous) break; first = previous; }
    const result = [first];
    while (result.length < rules.length) { const next = rules.find(item => item.versionOfId === result[result.length - 1].id); if (!next || result.some(item => item.id === next.id)) break; result.push(next); }
    return result.reverse();
  }
  const status = (rule: Rule) => !rule.active ? 'Inactive' : Date.parse(rule.effectiveFrom) > Date.now() ? 'Starts later' : live(rule) ? 'Active' : 'Ended';
  const actions = (rule: Rule) => <div className="mp-row-actions" role="group" aria-label={'Actions for ' + title(rule)}>
    <button className="ad-mini" onClick={() => setHistory(rule)}>History</button>
    {live(rule) && <><button className="ad-mini" onClick={() => open(rule)}>New price</button><button className="ad-mini" onClick={() => { setFormError(''); setDeactivate(rule); }}>Deactivate</button></>}
  </div>;
  const feedback = notice && <ActionFeedback onDismiss={() => setNotice(null)}><strong>{notice.title}</strong><p>{notice.detail}</p></ActionFeedback>;

  return <div className="admin-page mp-page">
    <header className="ob-page-head"><div><p className="ob-eyebrow">Services & fees</p><h1>Pricing</h1><p className="ob-muted">Set clear consultation and treatment prices across the platform.</p></div><button className="ob-button" disabled={loading || Boolean(error) && !rules.length} onClick={() => open(null)}>Add {kind === 'visit' ? 'consultation price' : 'treatment'}</button></header>
    <div className="ob-review-toolbar">
      <div className="ob-tabs" role="group" aria-label="Price type">{(['visit', 'treatment'] as const).map(value => <button key={value} aria-pressed={kind === value} onClick={() => { setKind(value); setNotice(null); }}>{value === 'visit' ? 'Consultations' : 'Treatments'}<span>{rules.filter(rule => rule.kind === value && live(rule)).length}</span></button>)}</div>
      <label className="ob-search"><Icon name="search" size={17}/><input aria-label="Search prices" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search a service, doctor or specialty"/></label>
      <label className="ob-check"><input type="checkbox" checked={showHistory} onChange={event => setShowHistory(event.target.checked)}/> Include ended prices</label>
    </div>
    {error && rules.length > 0 && <div className="ob-alert" role="alert"><span>{error}</span><button onClick={() => void load()}>Retry</button></div>}
    <section className="ob-card mp-table-card" aria-label="Prices" aria-busy={loading}>
      {notice && !visible.some(rule => rule.id === notice.ruleId) && feedback}
      <div className="table-wrap"><table className="admin-table mp-table"><thead><tr><th>{kind === 'visit' ? 'Consultation' : 'Treatment'}</th><th>Applies to</th><th>Price</th><th>Effective dates</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
        {visible.map(rule => <Fragment key={rule.id}><tr>
          <td><strong>{title(rule)}</strong>{rule.serviceCode && <small>{rule.serviceCode}</small>}</td><td>{scope(rule)}</td>
          <td><strong>{money(rule.amountKzt)}</strong>{kind === 'visit' && <a className="mp-site-link" href={rule.doctorId ? '/doctors/' + rule.doctorId : '/search' + (rule.categoryId ? '?category=' + encodeURIComponent(scope(rule)) : '')}>View in search ↗</a>}</td>
          <td>{date(rule.effectiveFrom)}<small>{rule.effectiveTo ? 'Until ' + date(rule.effectiveTo) : 'No end date'}</small></td>
          <td><span className={'ob-pill ' + (live(rule) ? 'is-approved' : '')}>{status(rule)}</span></td><td>{actions(rule)}</td>
        </tr>{notice?.ruleId === rule.id && <tr className="mp-feedback-row"><td colSpan={6}>{feedback}</td></tr>}</Fragment>)}
      </tbody></table></div>
      <div className="mp-mobile-list">{visible.map(rule => <article key={rule.id} className="mp-mobile-price">
        <div><span className={'ob-pill ' + (live(rule) ? 'is-approved' : '')}>{status(rule)}</span><h2>{title(rule)}</h2><p>{scope(rule)}{rule.serviceCode ? ' · ' + rule.serviceCode : ''}</p></div><strong>{money(rule.amountKzt)}</strong>
        <dl><div><dt>Effective from</dt><dd>{date(rule.effectiveFrom)}</dd></div><div><dt>Until</dt><dd>{rule.effectiveTo ? date(rule.effectiveTo) : 'No end date'}</dd></div></dl>
        {actions(rule)}{notice?.ruleId === rule.id && feedback}
      </article>)}</div>
      {loading ? <p className="ob-empty" role="status">Loading prices…</p> : error && !rules.length ? <div className="ob-empty" role="alert"><Icon name="file" size={28}/><h2>Prices could not be loaded</h2><p>{error}</p><button className="ob-button secondary" onClick={() => void load()}>Retry</button></div> : !visible.length && <div className="ob-empty"><Icon name="file" size={28}/><h2>{search ? 'No matching prices' : 'No ' + (kind === 'visit' ? 'consultation prices' : 'treatments') + ' yet'}</h2><p>{search ? 'Try another service or specialty.' : 'Add the service, price and when it should take effect.'}</p><button className="ob-button secondary" onClick={() => search ? setSearch('') : open(null)}>{search ? 'Clear search' : 'Add a price'}</button></div>}
    </section>
    <p className="ob-help"><Icon name="shield" size={16}/> Prices already fixed for a visit remain unchanged when you update the catalog.</p>

    {editing !== undefined && <AdminDialog className="mp-dialog" title={editing ? 'Set a new price' : kind === 'visit' ? 'Add a consultation price' : 'Add a treatment'} description="Enter the price and when it takes effect. All times are in Asia/Almaty." onClose={() => { if (!busy) setEditing(undefined); }}>
      <form onSubmit={save}>
        <div className="ob-decision-form">
          {kind === 'treatment' ? <><label className="ob-field"><span>Treatment name</span><input required maxLength={120} value={form.serviceName} onChange={event => change('serviceName', event.target.value)}/></label><label className="ob-field"><span>Service code</span><input required maxLength={80} value={form.serviceCode} onChange={event => change('serviceCode', event.target.value)} placeholder="e.g. ECG"/></label></> : <>
            <label className="ob-field"><span id="mp-scope-label">Applies to</span><select aria-labelledby="mp-scope-label" value={form.scope} onChange={event => change('scope', event.target.value)}><option value="all">All doctors</option><option value="specialty">A specialty</option><option value="doctor">A specific doctor</option></select></label>
            {form.scope === 'doctor' && <SearchableSelect label="Doctor" value={form.doctorId} onChange={value => change('doctorId', value)} options={doctors.map(doctor => ({ value: doctor.id, label: doctor.name, description: doctor.specialty }))} placeholder="Choose a doctor" searchPlaceholder="Search doctor or specialty…" required/>}
            <label className="ob-field"><span id="mp-consultation-type-label">Consultation type</span><select aria-labelledby="mp-consultation-type-label" value={form.consultationType} onChange={event => change('consultationType', event.target.value)}>{typeOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          </>}
          {(form.scope === 'specialty' || kind === 'treatment') && <SearchableSelect label="Specialty" value={form.categoryId} onChange={value => change('categoryId', value)} options={[...(kind === 'treatment' ? [{ value: '', label: 'All specialties' }] : []), ...categories.map(category => ({ value: category.id, label: category.name }))]} placeholder={kind === 'treatment' ? 'All specialties' : 'Choose a specialty'} searchPlaceholder="Search specialties…" required={form.scope === 'specialty'}/>}
          <label className="ob-field"><span>Price (KZT)</span><input type="number" min="0" step="1" value={form.amount} onChange={event => change('amount', event.target.value)} required/><small>Enter 0 for a free service.</small></label>
          <div className="ob-form-grid"><label className="ob-field"><span>Effective from</span><input type="datetime-local" value={form.effectiveFrom} onChange={event => change('effectiveFrom', event.target.value)} required/></label><label className="ob-field"><span>Effective until <small>Optional</small></span><input type="datetime-local" value={form.effectiveTo} onChange={event => change('effectiveTo', event.target.value)}/></label></div>
          {formError && <ActionFeedback variant="error">{formError}</ActionFeedback>}
        </div>
        <div className="ad-dialog-actions"><button className="ob-button secondary" type="button" onClick={() => setEditing(undefined)} disabled={busy}>Cancel</button><button className="ob-button" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save new price' : 'Add price'}</button></div>
      </form>
    </AdminDialog>}
    {history && <AdminDialog className="mp-dialog" title="Price history" description={title(history) + ' · ' + scope(history)} onClose={() => setHistory(null)}><ol className="mp-history">{chain(history).map(rule => <li key={rule.id}><strong>{money(rule.amountKzt)}</strong><span>From {date(rule.effectiveFrom)}{rule.effectiveTo ? ' until ' + date(rule.effectiveTo) : ''}</span><small>Set by {rule.createdBy ? rule.createdBy.firstName + ' ' + rule.createdBy.lastName : 'Manager'}</small></li>)}</ol></AdminDialog>}
    {deactivate && <AdminDialog className="mp-dialog" title="Deactivate this price?" description="It will no longer be offered for new bookings. Existing fixed charges stay unchanged." onClose={() => { if (!busy) setDeactivate(null); }}>
      {formError && <ActionFeedback variant="error">{formError}</ActionFeedback>}
      <div className="ad-dialog-actions"><button className="ob-button secondary" onClick={() => setDeactivate(null)} disabled={busy}>Keep price</button><button className="ob-button" onClick={() => void closeRule()} disabled={busy}>{busy ? 'Saving…' : 'Deactivate price'}</button></div>
    </AdminDialog>}
  </div>;
}
