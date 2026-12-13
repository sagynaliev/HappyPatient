import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { authApi, ApiError } from "../lib/api";
import { AppointmentSummary, AppointmentSummaryCard } from "../components/AppointmentSummary";
import { Icon } from "../components/Icons";
import { formatDateInAlmaty, formatTimeInAlmaty, slotDateInAlmaty } from "../components/AvailabilityCalendar";

type ConfirmationState = 'loading' | 'error' | 'unavailable' | 'success';

export default function AppointmentConfirmation() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const [state, setState] = useState<ConfirmationState>('loading');
  const [appointment, setAppointment] = useState<{
    id: string;
    startAt: string;
    endAt: string;
    status: 'FREE' | 'BOOKED' | 'OCCUPIED';
    visitPurpose?: string | null;
    consultationType?: string | null;
    consultationPriceKzt?: number | null;
    priceKzt?: number | null;
    bookedAt?: string | null;
    place?: { office: string | null; city: string | null; clinicName: string | null; streetAddress: string | null; officeNumber: string | null } | null;
    doctor: { id?: string; name: string; specialty: string; office: string | null; consultationFee: number | null };
    reference: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isRetryable, setIsRetryable] = useState(false);
  const requestIdRef = useRef(0);

  const loadAppointment = useCallback(async (id: string) => {
    const reqId = ++requestIdRef.current;
    setState('loading');
    setErrorMessage('');
    setIsRetryable(false);
    setAppointment(null);
    try {
      const result = await authApi.myAppointment(id);
      if (reqId !== requestIdRef.current) return;
      if (result.status === 'OCCUPIED' || result.status === 'BOOKED') {
        setAppointment(result);
        setState('success');
      } else {
        setState('unavailable');
      }
    } catch (err: unknown) {
      if (reqId !== requestIdRef.current) return;
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setState('unavailable');
        } else if (err.status === 403) {
          setErrorMessage('You do not have permission to view this appointment.');
          setState('error');
        } else if (err.status >= 500 || err.status === 0) {
          setErrorMessage('Server error. Please try again.');
          setIsRetryable(true);
          setState('error');
        } else {
          setErrorMessage(err.message || 'Failed to load appointment.');
          setState('error');
        }
      } else {
        setErrorMessage('Failed to load appointment. Please try again.');
        setIsRetryable(true);
        setState('error');
      }
    }
  }, []);

  useEffect(() => {
    if (!appointmentId) {
      setState('error');
      setErrorMessage('Appointment ID is missing.');
      return;
    }
    loadAppointment(appointmentId);
  }, [appointmentId, loadAppointment]);

  const consultationLabel = (type?: string | null) => {
    if (!type) return '';
    const [channel, kind] = type.split(':');
    return [channel === 'online' ? 'Online' : channel === 'in-person' ? 'In-person' : '', kind === 'follow-up' ? 'Follow-up visit' : kind === 'first' ? 'First visit' : ''].filter(Boolean).join(' · ');
  };

  const formatFee = (value?: number | null) => typeof value === 'number' ? `${new Intl.NumberFormat('en-US').format(value)} KZT` : 'Price unavailable';

  if (state === 'loading') {
    return (
      <div className="bk-page">
        <div className="bk-container">
          <div className="bk-load-state">
            <div className="bk-loading-mark" role="status" aria-label="Loading appointment details" />
            <h1>Loading confirmation…</h1>
            <p>Please wait while we retrieve your appointment details.</p>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="bk-page">
        <div className="bk-container">
          <div className="bk-card" style={{ maxWidth: '560px', margin: '48px auto', textAlign: 'center' }}>
            <Icon name="warning" size={48} className="pa-error-icon" />
            <h2>Unable to load appointment</h2>
            <p className="bk-field-hint" style={{ marginTop: '8px' }}>{errorMessage}</p>
            {isRetryable && (
              <button className="button" type="button" style={{ marginTop: '16px' }} onClick={() => appointmentId && loadAppointment(appointmentId)}>
                Retry
              </button>
            )}
            <Link className="button button-outline" to="/appointments" style={{ marginTop: '24px', display: 'inline-block' }}>
              Back to My appointments
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'unavailable') {
    return (
      <div className="bk-page">
        <div className="bk-container">
          <div className="bk-card" style={{ maxWidth: '560px', margin: '48px auto', textAlign: 'center' }}>
            <Icon name="ban" size={48} className="pa-error-icon" />
            <h2>Appointment no longer available</h2>
            <p className="bk-field-hint" style={{ marginTop: '8px' }}>This appointment has been cancelled or changed and is no longer active.</p>
            <Link className="button" to="/appointments" style={{ marginTop: '24px', display: 'inline-block' }}>
              Back to My appointments
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!appointment) {
    return null;
  }

  const channel = appointment.consultationType?.split(':')[0] as 'in-person' | 'online' | undefined;
  const fee = formatFee(appointment.consultationPriceKzt);
  const place = appointment.place
    ? [appointment.place.clinicName, appointment.place.streetAddress, appointment.place.city, appointment.place.officeNumber].filter(Boolean).join(', ')
    : appointment.doctor.office || 'Clinic location not listed';
  const selectedDate = slotDateInAlmaty(appointment.startAt);
  const selectedTime = `${formatTimeInAlmaty(appointment.startAt)}–${formatTimeInAlmaty(appointment.endAt)}`;

  return (
    <div className="bk-page">
      <div className="bk-container">
        <header className="bk-page-heading">
          <h1>Appointment confirmed</h1>
          <p>Your appointment has been saved. Reference: <strong>{appointment.reference}</strong></p>
        </header>

        {/* Sticky action bar at top of content */}
        <div className="bk-action-bar-top" role="region" aria-label="Confirmation actions">
          <div className="bk-action-summary">
            {fee && <span className="bk-action-price">{fee}</span>}
            <span className="bk-action-step-info">{channel === 'online' ? 'Online' : 'In-person'} · 30 minutes</span>
          </div>
          <div className="bk-action-group-top">
            <button
              className="button button-outline"
              type="button"
              onClick={() => {
                const url = `https://calendar.google.com/calendar/render?${new URLSearchParams({
                  action: 'TEMPLATE',
                  text: `Appointment with ${appointment.doctor.name}`,
                  details: channel === 'online' ? 'Online consultation' : 'In-person consultation',
                  location: channel === 'online' ? 'Online · Video call' : place,
                  dates: `${slotDateInAlmaty(appointment.startAt).replace(/-/g, '')}T${formatTimeInAlmaty(appointment.startAt).replace(':', '')}00/${slotDateInAlmaty(appointment.endAt).replace(/-/g, '')}T${formatTimeInAlmaty(appointment.endAt).replace(':', '')}00`,
                  ctz: 'Asia/Almaty',
                }).toString()}`;
                window.open(url, '_blank', 'noopener,noreferrer');
              }}
            >
              Add to Google Calendar
            </button>
            <Link className="button" to="/appointments">View my appointments</Link>
          </div>
        </div>

        <div className="bk-layout">
          <div className="bk-main">
            <AppointmentSummaryCard
              doctorName={appointment.doctor.name}
              specialty={appointment.doctor.specialty}
              slot={{
                startAt: appointment.startAt,
                endAt: appointment.endAt,
                status: appointment.status,
                place: appointment.place,
              }}
              reference={appointment.reference}
              purpose={appointment.visitPurpose || ''}
              fee={fee}
              place={appointment.place}
              consultationType={appointment.consultationType || undefined}
            />

            <section className="bk-card bk-next-card">
              <h2>What happens next</h2>
              <ol className="bk-next-steps">
                <li>
                  <span className="bk-next-icon" aria-hidden="true"><Icon name="check" size={18} /></span>
                  <div><strong>Booking saved</strong><span>You'll find it in My appointments.</span></div>
                </li>
                <li>
                  <span className="bk-next-icon" aria-hidden="true"><Icon name="clock" size={18} /></span>
                  <div>
                    <strong>{channel === 'online' ? 'Check in online from 30 minutes before' : 'Arrive 10 minutes early'}</strong>
                    <span>
                      {formatDateInAlmaty(selectedDate, { weekday: 'short', day: 'numeric', month: 'short' })} · {formatTimeInAlmaty(appointment.startAt)}
                      {channel === 'online' ? ' · Video call' : place ? ` · ${place}` : ''}
                    </span>
                  </div>
                </li>
                <li>
                  <span className="bk-next-icon" aria-hidden="true"><Icon name="desk" size={18} /></span>
                  <div>
                    <strong>{channel === 'online' ? 'Confirm your arrival' : 'Check in at the front desk'}</strong>
                    <span>
                      Check-in opens at {formatTimeInAlmaty(new Date(Date.parse(appointment.startAt) - 30 * 60_000).toISOString())}.
                      {channel === 'online' ? ' Open My appointments to confirm your arrival.' : ' Give your name or IIN.'}
                    </span>
                  </div>
                </li>
                <li>
                  <span className="bk-next-icon" aria-hidden="true"><Icon name="file" size={18} /></span>
                  <div><strong>Get your receipt</strong><span>After check-in you can download or print it.</span></div>
                </li>
              </ol>
            </section>

            <section className="bk-card bk-next-change">
              <span className="bk-next-icon" aria-hidden="true"><Icon name="calendar" size={18} /></span>
              <div>
                <strong>Plans changed?</strong>
                <span>Cancel from My appointments so the time goes back to other patients.</span>
              </div>
              <Link className="button button-outline" to="/appointments">Manage</Link>
            </section>
          </div>

          <aside className="bk-side">
            <section className="bk-summary bk-card" aria-label="Your appointment">
              <h2>Your appointment</h2>
              <div className="bk-summary-doctor">
                <div className="bk-summary-avatar" aria-hidden="true">
                  {appointment.doctor.name.replace(/^Dr\.\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase()}
                </div>
                <div><strong>{appointment.doctor.name}</strong><span>{appointment.doctor.specialty}</span></div>
              </div>
              <div className="bk-summary-time">
                <strong>{formatDateInAlmaty(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {selectedTime}</strong>
                <span>Asia/Almaty · UTC+5</span>
              </div>
              {place && <p className="bk-summary-clinic">{place}</p>}
              {fee && <p className="bk-summary-price">{fee}</p>}
              <p className="bk-summary-footnote">Confirmed · Booking ID {appointment.reference}</p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}