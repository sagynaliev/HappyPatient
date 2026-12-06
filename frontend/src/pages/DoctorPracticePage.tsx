import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi, ClinicOffice, DoctorProfile, doctorDirectoryApi } from '../lib/api';
import { ActionFeedback } from '../components/ActionFeedback';
import { Icon } from '../components/Icons';
import { SearchableSelect } from '../components/SearchableSelect';

type Choice = { value: string; label: string; description?: string };

function uniqueChoices(items: ClinicOffice[], getId: (item: ClinicOffice) => string, getName: (item: ClinicOffice) => string, filter: (item: ClinicOffice) => boolean): Choice[] {
  const choices = new Map<string, Choice>();
  for (const item of items) {
    if (filter(item) && !choices.has(getId(item))) {
      choices.set(getId(item), { value: getId(item), label: getName(item) });
    }
  }
  return [...choices.values()];
}

export default function DoctorPracticePage({ onAddressUpdated }: { onAddressUpdated?: (doctor: DoctorProfile) => void } = {}) {
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [offices, setOffices] = useState<ClinicOffice[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<'existing' | 'custom'>('existing');
  const [existingCityId, setExistingCityId] = useState('');
  const [clinicId, setClinicId] = useState('');
  const [floorId, setFloorId] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [clinic, setClinic] = useState('');
  const [street, setStreet] = useState('');
  const [room, setRoom] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const addressActionRef = useRef<HTMLButtonElement>(null);
  const editorHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusEditorOnOpen = useRef(false);
  const focusAddressActionOnClose = useRef(false);

  function resetEditor(currentDoctor: DoctorProfile, officeList: ClinicOffice[]) {
    const currentOffice = officeList.find(item => item.id === currentDoctor.locationId);
    setExistingCityId(currentOffice?.cityId ?? '');
    setClinicId(currentOffice?.clinicId ?? '');
    setFloorId(currentOffice?.floorId ?? '');
    setOfficeId(currentDoctor.locationId ?? '');
    setCustomCity(currentDoctor.city ?? '');
    setClinic(currentDoctor.clinicName ?? '');
    setStreet(currentDoctor.streetAddress ?? '');
    setRoom(currentDoctor.officeNumber ?? '');
    setMode(currentOffice ? 'existing' : currentDoctor.streetAddress ? 'custom' : officeList.length ? 'existing' : 'custom');
  }

  const load = useCallback(async () => {
    setLoadError('');
    setLoading(true);
    try {
      const [profile, locationList, supported] = await Promise.all([
        authApi.doctorProfile(),
        authApi.doctorOffices(),
        doctorDirectoryApi.cities(),
      ]);
      setDoctor(profile.doctor);
      setOffices(locationList.offices);
      setCities(supported.cities);
      resetEditor(profile.doctor, locationList.offices);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load practice locations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (editing && focusEditorOnOpen.current) {
      focusEditorOnOpen.current = false;
      editorHeadingRef.current?.focus();
    } else if (!editing && focusAddressActionOnClose.current) {
      focusAddressActionOnClose.current = false;
      addressActionRef.current?.focus();
    }
  }, [editing]);

  const cityOptions = [...new Map(offices.map(item => [item.cityId, { value: item.cityId, label: item.city }])).values()];
  const clinicOptions = uniqueChoices(offices, item => item.clinicId, item => item.clinic, item => item.cityId === existingCityId);
  const floorOptions = uniqueChoices(offices, item => item.floorId, item => item.floor, item => item.cityId === existingCityId && item.clinicId === clinicId);
  const officeOptions = offices
    .filter(item => item.cityId === existingCityId && item.clinicId === clinicId && item.floorId === floorId)
    .map(item => ({ value: item.id, label: item.name, description: `${item.clinic} · ${item.floor}` }));
  const chosen = offices.find(item => item.id === officeId);
  const savedOffice = offices.find(item => item.id === doctor?.locationId);
  const hasSavedAddress = Boolean(doctor && (
    doctor.locationId || doctor.city || doctor.clinicName || doctor.streetAddress || doctor.officeNumber || doctor.office
  ));
  const currentAddressRows = savedOffice
    ? [
        { label: 'City', value: savedOffice.city },
        { label: 'Clinic', value: savedOffice.clinic },
        { label: 'Floor', value: savedOffice.floor },
        { label: 'Office', value: savedOffice.name },
        ...(doctor?.streetAddress ? [{ label: 'Street address', value: doctor.streetAddress }] : []),
      ]
    : [
        ...(doctor?.city ? [{ label: 'City', value: doctor.city }] : []),
        ...(doctor?.clinicName ? [{ label: 'Clinic', value: doctor.clinicName }] : doctor?.streetAddress ? [{ label: 'Practice', value: 'Private practice' }] : []),
        ...(doctor?.streetAddress ? [{ label: 'Street address', value: doctor.streetAddress }] : []),
        ...(doctor?.officeNumber || doctor?.office ? [{ label: 'Office / room', value: doctor.officeNumber ?? doctor.office! }] : []),
        ...(doctor?.locationId && !doctor.city && !doctor.clinicName && !doctor.streetAddress ? [{ label: 'Address', value: 'This saved location is not currently in the active location list.' }] : []),
      ];
  const cityUnavailable = Boolean(customCity && !cities.includes(customCity));

  function openEditor() {
    if (doctor) resetEditor(doctor, offices);
    setSaveError('');
    setSaved(false);
    focusEditorOnOpen.current = true;
    setEditing(true);
  }

  function cancelEdit() {
    if (doctor) resetEditor(doctor, offices);
    setSaveError('');
    focusAddressActionOnClose.current = true;
    setEditing(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError('');
    setSaving(true);
    try {
      const result = await authApi.updateLocation(mode === 'existing'
        ? { locationId: officeId, city: null, clinicName: null, streetAddress: null, officeNumber: null }
        : { locationId: null, city: customCity, clinicName: clinic.trim() || null, streetAddress: street.trim(), officeNumber: room.trim() || null });
      setDoctor(result.doctor);
      onAddressUpdated?.(result.doctor);
      setSaved(true);
      focusAddressActionOnClose.current = true;
      setEditing(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save this address. Your changes are still here.');
    } finally {
      setSaving(false);
    }
  }

  function changeExistingCity(value: string) {
    setExistingCityId(value);
    setClinicId('');
    setFloorId('');
    setOfficeId('');
    setSaved(false);
    setSaveError('');
  }

  function changeClinic(value: string) {
    setClinicId(value);
    setFloorId('');
    setOfficeId('');
    setSaved(false);
    setSaveError('');
  }

  function changeFloor(value: string) {
    setFloorId(value);
    setOfficeId('');
    setSaved(false);
    setSaveError('');
  }

  return (
    <div className="ob-container">
      <header className="ob-page-head">
        <div>
          <p className="ob-eyebrow">Your practice</p>
          <h1>Where do you see patients?</h1>
          <p className="ob-muted">Choose an existing location or add your clinic or private practice.</p>
        </div>
        <Link to="/doctor/schedule" className="ob-button secondary"><Icon name="calendar" size={17}/> Open schedule</Link>
      </header>
      {loading ? <p role="status">Loading practice locations…</p> : loadError ? (
        <div className="ob-alert" role="alert"><span>{loadError}</span><button type="button" onClick={() => void load()}>Retry</button></div>
      ) : doctor && (
        <div className="ob-application-grid">
          <section className="ob-card">
            {editing ? (
              <>
                <div className="ob-address-editor-head">
                  <h2 id="ob-address-editor-heading" ref={editorHeadingRef} tabIndex={-1}>Change practice address</h2>
                  <p className="ob-muted">Choose an existing clinic or enter a supported-city practice address.</p>
                </div>
                <div className="ob-location-options" role="group" aria-label="Practice address type">
                  <button type="button" aria-pressed={mode === 'existing'} disabled={saving} onClick={() => { setMode('existing'); setSaveError(''); }}>
                    <Icon name="pin" size={22}/><strong>Choose an existing address</strong><span>Select a clinic and office already listed.</span>
                  </button>
                  <button type="button" aria-pressed={mode === 'custom'} disabled={saving} onClick={() => { setMode('custom'); setSaveError(''); }}>
                    <Icon name="home" size={22}/><strong>Add my practice address</strong><span>For a new clinic or an independent practice.</span>
                  </button>
                </div>
                <form onSubmit={save} onChange={() => setSaveError('')}>
                  {saveError && <ActionFeedback variant="error">{saveError}</ActionFeedback>}
                  {mode === 'existing' ? (
                    <div className="ob-location-hierarchy">
                      <SearchableSelect label="City" value={existingCityId} options={cityOptions} onChange={changeExistingCity} placeholder="Choose a city" searchPlaceholder="Search cities…" required disabled={saving || cityOptions.length === 0}/>
                      <SearchableSelect label="Clinic" value={clinicId} options={clinicOptions} onChange={changeClinic} placeholder={existingCityId ? 'Choose a clinic' : 'Choose a city first'} searchPlaceholder="Search clinics…" required disabled={saving || !existingCityId || clinicOptions.length === 0}/>
                      {existingCityId && !clinicOptions.length && <p className="ob-help" role="status">No active clinics are listed in this city. Add a practice address in a supported city instead.</p>}
                      <SearchableSelect label="Floor" value={floorId} options={floorOptions} onChange={changeFloor} placeholder={clinicId ? 'Choose a floor' : 'Choose a clinic first'} searchPlaceholder="Search floors…" required disabled={saving || !clinicId || floorOptions.length === 0}/>
                      <SearchableSelect label="Office" value={officeId} options={officeOptions} onChange={value => { setOfficeId(value); setSaveError(''); }} placeholder={floorId ? 'Choose an office' : 'Choose a floor first'} searchPlaceholder="Search offices…" required disabled={saving || !floorId || officeOptions.length === 0}/>
                      {chosen && <div className="ob-location-summary"><Icon name="pin" size={20}/><div><strong>{chosen.clinic}</strong><p>{chosen.city} · {chosen.floor} · {chosen.name}</p></div></div>}
                      {doctor.locationId && !chosen && <div className="ob-location-summary"><Icon name="pin" size={20}/><div><strong>Current saved address</strong><p>{currentAddressRows.map(row => `${row.label}: ${row.value}`).join(' · ')}</p><small>This address is not currently available in the active location list.</small></div></div>}
                      {!offices.length && <p className="ob-help" role="status">No listed offices yet. You can add your own practice address instead.</p>}
                    </div>
                  ) : (
                    <div className="ob-custom-address">
                      <SearchableSelect label="City" value={customCity} options={cities.map(city => ({ value: city, label: city }))} onChange={value => { setCustomCity(value); setSaveError(''); }} placeholder="Choose a supported city" searchPlaceholder="Search supported cities…" required disabled={saving || !cities.length}/>
                      <small className="ob-help">Choose from cities already supported by HappyPatient. Doctors cannot create cities.</small>
                      {cityUnavailable && <p className="ob-help" role="status">The saved city is no longer available for new addresses. Choose a supported city to update this address.</p>}
                      <label className="ob-field"><span>Clinic name <small>Optional for a private practice</small></span><input value={clinic} onChange={event => setClinic(event.target.value)} maxLength={150} autoComplete="organization" disabled={saving}/></label>
                      <label className="ob-field"><span>Street address <b aria-hidden="true">*</b></span><input value={street} onChange={event => setStreet(event.target.value)} required maxLength={200} autoComplete="street-address" placeholder="Building number and street" disabled={saving}/></label>
                      <label className="ob-field"><span>Office / room <small>Optional</small></span><input value={room} onChange={event => setRoom(event.target.value)} maxLength={50} placeholder="e.g. Room 204" disabled={saving}/></label>
                    </div>
                  )}
                  <div className="ob-actions ob-address-editor-actions">
                    <button className="ob-button secondary" type="button" disabled={saving} onClick={cancelEdit}>Cancel</button>
                    <button className="ob-button" type="submit" disabled={saving || (mode === 'existing' && !offices.length) || (mode === 'custom' && !cities.length)}>{saving ? 'Saving address…' : 'Save practice address'}</button>
                  </div>
                </form>
              </>
            ) : hasSavedAddress ? (
              <div className="ob-current-address">
                <div className="ob-address-editor-head">
                  <h2 id="ob-current-address-heading">Current practice address</h2>
                </div>
                {saved && <ActionFeedback>Address saved</ActionFeedback>}
                <dl className="ob-current-address-list">
                  {currentAddressRows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
                </dl>
                <div className="ob-address-view-actions">
                  <button ref={addressActionRef} className="ob-button" type="button" onClick={openEditor}>Change address</button>
                </div>
              </div>
            ) : (
              <div className="ob-address-empty">
                <span className="ob-icon small"><Icon name="pin" size={22}/></span>
                <div><h2>Practice address not set</h2><p className="ob-muted">Add the location where you see patients.</p></div>
                <button ref={addressActionRef} className="ob-button" type="button" onClick={openEditor}>Add practice address</button>
              </div>
            )}
          </section>
          <aside className="ob-card">
            <span className="ob-icon small"><Icon name="pin" size={23}/></span>
            <h2>A clear location for every visit</h2>
            <p className="ob-muted">Patients see your practice address when choosing and booking a consultation.</p>
            <ul className="ob-guidance"><li>Use the exact address where you accept patients.</li><li>For a private practice, you can leave the clinic name empty.</li><li>Changing your practice does not change the location recorded for existing bookings.</li></ul>
            <div className="ob-location-summary"><Icon name="stethoscope" size={19}/><div><strong>{doctor.category.name}</strong><p>Consultation prices are managed by the platform manager.</p></div></div>
          </aside>
        </div>
      )}
    </div>
  );
}
