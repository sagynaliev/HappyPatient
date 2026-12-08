import { FormEvent, ReactNode, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ApiError, authApi } from "../lib/api";
import { getIinError, isValidPhone } from "../lib/iin";

type FieldErrors = Record<string, string>;

function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="story-copy">
          <p className="eyebrow">Care, made simple</p>
          <h1>Your health deserves a calmer experience.</h1>
          <p>Find the right care, keep appointments organized, and stay connected to your healthcare journey.</p>
          <ul className="benefit-list">
            <li><span>✓</span> Find doctors who fit your needs</li>
            <li><span>✓</span> Manage your care in one place</li>
            <li><span>✓</span> Feel informed at every step</li>
          </ul>
        </div>
        <div className="story-mark" aria-hidden="true"><span>+</span></div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <p className="eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          <p className="muted auth-subtitle">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  value,
  onChange,
  error,
  required = true,
  autoComplete,
  placeholder,
  inputMode,
  maxLength,
  onInput,
}: {
  label: string;
  name: string;
  type?: string;
  value?: string;
  onChange?: (value: string) => void;
  error?: string;
  required?: boolean;
  autoComplete?: string;
  placeholder?: string;
  inputMode?: "numeric" | "text" | "email" | "tel" | "url" | "search" | "decimal" | "none";
  maxLength?: number;
  onInput?: (value: string) => string;
}) {
  const id = `field-${name}`;
  return (
    <label className={`field${error ? " has-error" : ""}`} htmlFor={id}>
      <span>{label}{required && <b aria-hidden="true"> *</b>}</span>
      <input
        id={id}
        name={name}
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={onChange ? (event) => onChange(onInput ? onInput(event.target.value) : event.target.value) : undefined}
      />
      {error && <small id={`${id}-error`} className="field-error" role="alert">{error}</small>}
    </label>
  );
}

function PasswordField({ name, label, error, value, onChange }: { name: string; label: string; error?: string; value?: string; onChange?: (value: string) => void }) {
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = `field-${name}`;
  const isControlled = value !== undefined && onChange !== undefined;

  function handleToggle() {
    const input = inputRef.current;
    if (input && !isControlled) {
      // Preserve the current value when toggling for uncontrolled inputs
      const currentValue = input.value;
      setVisible(v => {
        // Use a microtask to ensure the value is preserved after type change
        queueMicrotask(() => {
          if (inputRef.current) inputRef.current.value = currentValue;
        });
        return !v;
      });
    } else {
      setVisible(v => !v);
    }
  }

  return (
    <label className={`field${error ? " has-error" : ""}`} htmlFor={id}>
      <span>{label}<b aria-hidden="true"> *</b></span>
      <span className="password-input">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={8}
          autoComplete={name === "password" ? "current-password" : "new-password"}
          value={value}
          onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button type="button" className="password-toggle" onClick={handleToggle} aria-label={visible ? "Hide password" : "Show password"}>
          {visible ? "Hide" : "Show"}
        </button>
      </span>
      {error && <small id={`${id}-error`} className="field-error" role="alert">{error}</small>}
    </label>
  );
}

function errorsFromApi(error: unknown): { form: string; fields: FieldErrors } {
  if (error instanceof ApiError) {
    const fields: FieldErrors = {};
    error.details?.forEach((detail) => {
      if (detail.path[0]) fields[detail.path[0]] = detail.message;
    });
    if (error.status === 409 && !Object.keys(fields).length) {
      fields.email = "This email is already registered. Please log in or use another email.";
    }
    return { form: Object.keys(fields).length ? "Please correct the highlighted fields and try again." : error.message, fields };
  }
  return { form: "We couldn't complete your request. Please try again.", fields: {} };
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      await login(String(data.get("email")).trim(), String(data.get("password")));
      const returnState = location.state as { from?: string; returnState?: unknown } | null;
      navigate(returnState?.from || "/dashboard", returnState?.returnState ? { state: returnState.returnState } : undefined);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? "The email or password doesn’t match our records." : errorsFromApi(err).form);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout eyebrow="Welcome back" title="Sign in to your care" subtitle="Pick up where you left off and keep your healthcare organized.">
      <form onSubmit={submit} noValidate>
        {error && <div className="alert error" role="alert"><strong>We couldn’t sign you in</strong><span>{error}</span></div>}
        <Field label="Email address" name="email" type="email" autoComplete="email" />
        <PasswordField label="Password" name="password" />
        <div className="form-row"><label className="checkbox"><input type="checkbox" /> Remember me</label><Link to="/forgot-password">Forgot password?</Link></div>
        <button className="button full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="auth-footer">New here? <Link to="/register" state={location.state}>Create an account</Link></p>
    </AuthLayout>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [fields, setFields] = useState<FieldErrors>({});
  const [success, setSuccess] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentError, setConsentError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFields({});
    if (!consentAccepted) {
      setConsentError("You must agree to the terms and privacy policy before creating an account.");
      return;
    }
    setConsentError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const values = Object.fromEntries(data);
    const payload: Record<string, unknown> = {
      firstName: String(values.firstName || "").trim(),
      lastName: String(values.lastName || "").trim(),
      email: String(values.email || "").trim(),
      phone: String(values.phone || "").trim(),
      iin: String(values.iin || "").replace(/\D/g, ""),
      password: String(values.password || ""),
    };
    const next: FieldErrors = {};
    ["firstName", "lastName", "email", "phone", "iin"].forEach((field) => {
      if (!String(payload[field] || "").trim()) {
        next[field] = field === "firstName"
          ? "First name is required."
          : field === "lastName"
            ? "Last name is required."
            : field === "email"
              ? "Email address is required."
              : field === "phone"
                ? "Phone number is required."
                : "IIN is required.";
      }
    });
    if (payload.iin) {
      const iinError = getIinError(String(payload.iin));
      if (iinError) next.iin = iinError;
    }
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.email))) next.email = "Enter a valid email address.";
    if (payload.phone && !isValidPhone(String(payload.phone))) next.phone = "Enter a valid phone number.";
    if (String(payload.password || "").length < 8) next.password = "Password must contain at least 8 characters.";
    if (Object.keys(next).length) {
      setFields(next);
      setError("Please correct the highlighted fields and try again.");
      setBusy(false);
      return;
    }
    try {
      setConfirmationMessage(await register(payload));
      setSuccess(true);
      window.setTimeout(() => {
        const returnState = location.state as { from?: string; returnState?: unknown } | null;
        navigate(returnState?.from || "/dashboard", returnState?.returnState ? { state: returnState.returnState } : undefined);
      }, 1200);
    } catch (err) {
      const result = errorsFromApi(err);
      setError(result.form);
      setFields(result.fields);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout eyebrow="Get started" title="Create your account" subtitle="A simple, secure home for your healthcare journey.">
      {success ? (
        <div className="success-state" role="status"><div className="success-icon">✓</div><h3>Account created successfully</h3><p>{confirmationMessage}</p><p>{(location.state as { returnState?: unknown } | null)?.returnState ? "Taking you back to your appointment…" : "Taking you to your dashboard…"}</p></div>
      ) : (
        <><p className="auth-switch">Healthcare professional? <Link to="/register/doctor">Register as a doctor</Link></p>
      <form onSubmit={submit} noValidate>
          {error && <div className="alert error" role="alert"><strong>Registration could not be completed</strong><span>{error}</span></div>}
          <div className="two-col"><Field label="First name" name="firstName" autoComplete="given-name" error={fields.firstName} /><Field label="Last name" name="lastName" autoComplete="family-name" error={fields.lastName} /></div>
          <Field label="IIN" name="iin" inputMode="numeric" maxLength={12} onInput={(value) => value.replace(/\D/g, "").slice(0, 12)} error={fields.iin} />
          <Field label="Email address" name="email" type="email" autoComplete="email" error={fields.email} />
          <Field label="Phone number" name="phone" type="tel" autoComplete="tel" error={fields.phone} />
          <PasswordField label="Password" name="password" error={fields.password} />
          <label className="checkbox terms">
            <input
              type="checkbox"
              checked={consentAccepted}
              aria-invalid={Boolean(consentError)}
              aria-describedby={consentError ? "registration-consent-error" : undefined}
              onChange={(event) => {
                setConsentAccepted(event.target.checked);
                if (event.target.checked) setConsentError("");
              }}
            />
            I agree to the terms and privacy policy
          </label>
          {consentError && <p id="registration-consent-error" className="field-error" role="alert">{consentError}</p>}
          <button className="button full" disabled={busy}>{busy ? "Creating your account…" : "Create account"}</button>
        </form></>
      )}
      <p className="auth-footer">Already have an account? <Link to="/login" state={location.state}>Sign in</Link></p>
    </AuthLayout>
  );
}

export function Forgot() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [stage, setStage] = useState<"email" | "code" | "password" | "success">("email");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function sendCode(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      await authApi.forgot(email.trim());
      setStage("code");
      setMessage("If that email exists, a verification code has been sent.");
    } catch (err) {
      setMessage(errorsFromApi(err).form);
    } finally {
      setBusy(false);
    }
  }
  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      const result = await authApi.verifyResetCode(email.trim(), code);
      setResetToken(result.resetToken);
      setStage("password");
    } catch (err) {
      setMessage(errorsFromApi(err).form);
    } finally {
      setBusy(false);
    }
  }
  async function resetPassword(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await authApi.reset({ token: resetToken, password });
      setStage("success");
    } catch (err) {
      setMessage(errorsFromApi(err).form);
    } finally {
      setBusy(false);
    }
  }
  return <AuthLayout eyebrow="Account access" title={stage === "success" ? "Password reset complete" : "Reset your password"} subtitle={stage === "email" ? "Enter your email and we’ll send you a verification code." : stage === "code" ? "Enter the 6-digit code sent to your email." : stage === "password" ? "Choose a new password for your account." : "Your password has been updated successfully."}>
    {stage === "success" ? <div className="success-state" role="status"><div className="success-icon">✓</div><h3>Password reset successfully</h3><p>You can now sign in with your new password.</p><Link className="button full" to="/login">Sign in</Link></div> : stage === "email" ? <form onSubmit={sendCode} noValidate>{message && <div className="alert success" role="status">{message}</div>}<Field label="Email address" name="email" type="email" required value={email} onChange={setEmail} autoComplete="email" /><button className="button full" disabled={busy}>{busy ? "Sending code…" : "Send Code"}</button></form> : stage === "code" ? <form onSubmit={verifyCode} noValidate>{message && <div className="alert error" role="alert">{message}</div>}<Field label="Verification code" name="code" required value={code} onChange={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" maxLength={6} autoComplete="one-time-code" /><button className="button full" disabled={busy}>{busy ? "Verifying…" : "Verify Code"}</button></form> : <form onSubmit={resetPassword} noValidate>{message && <div className="alert error" role="alert">{message}</div>}<PasswordField label="New password" name="new-password" value={password} onChange={setPassword} /><PasswordField label="Confirm password" name="confirm-password" value={confirmPassword} onChange={setConfirmPassword} /><button className="button full" disabled={busy}>{busy ? "Updating password…" : "Reset password"}</button></form>}
    <p className="auth-footer"><Link to="/login">← Back to sign in</Link></p>
  </AuthLayout>;
}

export function Reset() {
  return <Navigate to="/forgot-password" replace />;
}
