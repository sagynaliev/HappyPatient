import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { authApi, ClinicOffice, DoctorProfile, ProfileUser } from "../lib/api";
import { ActionFeedback } from "../components/ActionFeedback";
import "../styles/appScreens.css";
import "../styles/profilePage.css";
import DoctorPracticePage from "./DoctorPracticePage";
import DoctorApplicationPage from "./DoctorApplicationPage";

function initials(firstName: string, lastName: string) {
  return `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toLocaleUpperCase();
}
function memberDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Almaty" }).format(new Date(value));
}

export default function ProfilePage() {
  const { user, refreshProfile, updateProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const doctorTab = (searchParams.get("tab") === "practice" || searchParams.get("tab") === "verification") ? searchParams.get("tab") : "personal";
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState({ firstName: "", lastName: "", phone: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await refreshProfile();
      setProfile(result);
      setDraft({ firstName: result.firstName, lastName: result.lastName, phone: result.phone || "" });
      if (result.role === "DOCTOR") {
        const {doctor} = await authApi.doctorProfile();
        setDoctorProfile(doctor);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load profile information. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [refreshProfile]);

  useEffect(() => { void load(); }, [load]);

  if (!user) return <Navigate to="/login" replace />;

  const roleName = {PATIENT:"Patient",DOCTOR:"Doctor",MANAGER:"Manager",FRONT_DESK:"Front desk"}[user.role];

  function beginEdit() {
    if (!profile) return;
    setMessage("");
    setError("");
    setDraft({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone || "" });
    setEditing(true);
  }

  function cancelEdit() {
    if (profile) setDraft({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone || "" });
    setEditing(false);
    setError("");
  }

  function changeDraft(key: keyof typeof draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    if (error) setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await updateProfile({ ...draft, phone: draft.phone.trim() || null });
      setProfile(result);
      setDraft({ firstName: result.firstName, lastName: result.lastName, phone: result.phone || "" });
      setEditing(false);
      setMessage("Profile updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const field = (id: string, label: string, value: string, type = "text", readOnly = true, onChange?: (next: string) => void) => (
    <label className="pp-field" htmlFor={id} key={id}>
      <span>{label}</span>
      <input id={id} type={type} value={value} readOnly={readOnly} aria-readonly={readOnly} onChange={onChange ? (event) => onChange(event.target.value) : undefined} />
    </label>
  );

  return (
    <div className="patient-profile-page">
      <div className="pp-container">
        <Link className="bk-back" to={user.role === "DOCTOR" ? "/doctor/dashboard" : user.role === "MANAGER" ? "/manager/dashboard" : "/dashboard"}>← Back to dashboard</Link>
        <header className="pp-heading"><h1>My Profile</h1><p>Your personal information and account preferences.</p></header>
        {user.role === "DOCTOR" && (
          <nav className="pp-tabs" aria-label="Doctor profile sections">
            <Link to="/profile" aria-current={doctorTab === "personal" ? "page" : undefined}>Personal</Link>
            <Link to="/profile?tab=practice" aria-current={doctorTab === "practice" ? "page" : undefined}>Practice address</Link>
            <Link to="/profile?tab=verification" aria-current={doctorTab === "verification" ? "page" : undefined}>Verification</Link>
          </nav>
        )}

        {error && !editing && !profile && <div className="pp-alert" role="alert"><span>{error}</span><button type="button" onClick={() => void load()}>Retry</button></div>}
        {error && !editing && profile && <div className="pp-alert" role="alert">{error}</div>}

        {loading ? <div className="pp-skeleton" role="status" aria-label="Loading profile"><span /><span /><span /><span /></div> : profile ? <>
          <section className="pp-summary" aria-labelledby="pp-name">
            <div className="pp-identity">
              <div className="pp-avatar" aria-hidden="true">{initials(profile.firstName, profile.lastName)}</div>
              <div className="pp-summary-copy">
                <h2 id="pp-name">{profile.firstName} {profile.lastName}</h2>
                <div className="pp-badges"><span className="pp-badge pp-role">{roleName}</span><span className="pp-badge pp-session">Signed in</span></div>
                <p>Member since {memberDate(profile.createdAt)}</p>
              </div>
            </div>
            {!editing && (
              <div className="pp-actions">
                <button className="pp-edit-button" type="button" aria-label="Edit personal profile" onClick={beginEdit}><span aria-hidden="true">✎</span> Edit Profile</button>
              </div>
            )}
          </section>

          {user.role === "DOCTOR" && doctorTab === "practice" && (
            <DoctorPracticePage />
          )}
          {user.role === "DOCTOR" && doctorTab === "verification" && (
            <DoctorApplicationPage />
          )}

          {user.role === "DOCTOR" && doctorTab === "personal" && doctorProfile && (
            <section className="pp-information" aria-labelledby="doctor-profile-heading">
              <div className="pp-section-heading"><div><h2 id="doctor-profile-heading">Professional information</h2><p>These details come from your doctor profile.</p></div></div>
              <div className="pp-field-grid">
                {field("pp-specialty","Specialty",doctorProfile.category.name)}
                {field("pp-practice","Practice address",[doctorProfile.city,doctorProfile.clinicName,doctorProfile.streetAddress,doctorProfile.officeNumber].filter(Boolean).join(', ')||'Not set yet')}
              </div>
              <div className="pp-form-actions"><Link className="pp-save" to="/profile?tab=practice">Manage practice address</Link><Link to="/profile?tab=verification">View verification</Link></div>
            </section>
          )}

          {(user.role !== "DOCTOR" || doctorTab === "personal") && <section className="pp-information" aria-labelledby="pp-info-heading">
            <div className="pp-section-heading"><div><h2 id="pp-info-heading">Personal information</h2><p>{editing ? "Update your name or phone number." : "Your account details are shown below."}</p></div></div>
            {message&&<ActionFeedback>{message}</ActionFeedback>}
            <form onSubmit={save}>
              {editing&&error&&<ActionFeedback variant="error">{error}</ActionFeedback>}
              <div className="pp-field-grid">
                {field("pp-first-name", "First Name", editing ? draft.firstName : profile.firstName, "text", !editing, (value) => changeDraft("firstName", value))}
                {field("pp-last-name", "Last Name", editing ? draft.lastName : profile.lastName, "text", !editing, (value) => changeDraft("lastName", value))}
                <div className="pp-field-wrap">
                  {field("pp-iin", "IIN (Individual Identification Number)", profile.maskedIin || "Not provided", "text", true)}
                  <small>Masked by default. Only authorised identity checks may reveal this information.</small>
                </div>
                {field("pp-email", "Email Address", profile.email, "email", true)}
                {field("pp-phone", "Phone Number", editing ? draft.phone : profile.phone || "Not provided", "tel", !editing, (value) => changeDraft("phone", value))}
              </div>
              {editing && <p className="pp-edit-note">Email changes require a separate verification process and cannot be made here.</p>}
              <p className="pp-created">Account created: {memberDate(profile.createdAt)}</p>
              {editing && <div className="pp-form-actions"><button className="pp-cancel" type="button" disabled={saving} onClick={cancelEdit}>Cancel</button><button className="pp-save" type="submit" disabled={saving || !draft.firstName.trim() || !draft.lastName.trim()}>{saving ? "Saving…" : "Save changes"}</button></div>}
            </form>
          </section>}
        </> : null}
      </div>
    </div>
  );
}
