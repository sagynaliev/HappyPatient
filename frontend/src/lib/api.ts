export const API_URL = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: Array<{ path: string[]; message: string }>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('hp_token');
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.error || 'Something went wrong. Please try again.',
      data.details,
    );
  }
  return data as T;
}

export type Role = 'PATIENT' | 'DOCTOR' | 'MANAGER' | 'FRONT_DESK';
export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  role: Role;
  doctorVerificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
};
export type QualificationUpload = { name: string; type: string; base64: string };
export type DoctorApplication = { documentName: string; documentType: string; documentSize: number; submittedAt: string; reviewedAt: string | null; rejectionReason: string | null; version: number };
export type ApplicationProfile = { id: string; verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED'; category: { id: string; name: string }; application: DoctorApplication | null };
export type ProfileUser = User & { maskedIin: string | null; createdAt: string };
export type ProfileUpdate = { firstName: string; lastName: string; phone: string | null };
export type Doctor = {
  id: string;
  office: string | null;
  city?: string | null;
  clinicName?: string | null;
  streetAddress?: string | null;
  officeNumber?: string | null;
  consultationFee: number|null;
  category: { id: string; name: string };
  user: { firstName: string; lastName: string; email: string };
  scheduleSlots: Array<{ id: string; startAt: string; endAt: string }>;
};
export type ScheduleSlot = {
  id: string;
  /** "in-person:first", "online:follow-up", … set when the visit was booked. */
  consultationType?: string | null;
  startAt: string;
  endAt: string;
  status: 'FREE' | 'BOOKED' | 'OCCUPIED';
  patientId?: string | null;
  checkedInAt?: string | null;
  visitPurpose?: string | null;
  patient?: { id: string; firstName: string; lastName: string; email?: string } | null;
  /** Snapshot of pricing and location at booking time. */
  bookedAt?: string | null;
  consultationPriceKzt?: number | null;
  consultationRuleId?: string | null;
  place?: { office: string | null; city: string | null; clinicName: string | null; streetAddress: string | null; officeNumber: string | null } | null;
};
export type ConsultationChannel = 'in-person' | 'online';
export type VisitKind = 'first' | 'follow-up';
/** "In-person · First visit" from a stored type such as "in-person:first". */
export function consultationLabel(type?: string | null) {
  if (!type) return '';
  const [channel, kind] = type.split(':');
  return [channel === 'online' ? 'Online' : channel === 'in-person' ? 'In-person' : '', kind === 'follow-up' ? 'Follow-up visit' : kind === 'first' ? 'First visit' : ''].filter(Boolean).join(' · ');
}
/** A priced treatment the doctor can record on a visit (price from the rule in force when it was booked). */
export type TreatmentChoice = { key: string; code: string | null; name: string; amountKzt: number; ruleId: string; scope?: 'doctor' | 'specialty' | 'general' };
export type VisitTreatment = {quantity?:number;unitPriceKzt?:number; id: string; code: string | null; name: string; amountKzt: number; createdAt: string };
/** An active office from the clinic's reference list. */
export type ClinicOffice = { id: string; name: string; floorId: string; floor: string; clinicId: string; clinic: string; cityId: string; city: string };
export type DoctorProfile = {
  id: string;
  office: string | null;
  locationId?: string | null;
  city?: string | null;
  clinicName?: string | null;
  streetAddress?: string | null;
  officeNumber?: string | null;
  consultationFee?: number|null;
  category: { name: string };
  user?: { firstName: string; lastName: string };
};
export type PatientAppointment = {
  /** Visit price with the pricing rules in force when it was booked (consultation only). */
  consultationPriceKzt?: number | null;
  /** Current total visit price including treatment items. */
  priceKzt?: number | null;
  id: string;
  startAt: string;
  endAt: string;
  status: 'FREE' | 'BOOKED' | 'OCCUPIED';
  visitPurpose?: string | null;
  consultationType?: string | null;
  /** Snapshot of when the booking was made. */
  bookedAt?: string | null;
  /** Snapshot of pricing rule at booking time. */
  consultationRuleId?: string | null;
  /** Snapshot of location at booking time. */
  place?: { office: string | null; city: string | null; clinicName: string | null; streetAddress: string | null; officeNumber: string | null } | null;
  doctor: { id?: string; name: string; specialty: string; office: string | null; consultationFee: number|null };
  reference?: string;
  checkedInAt?: string | null;
};
/** A booked visit released because the patient was not checked in within 10 minutes of its start. */
export type MissedAppointment = { id: string; slotId: string; startAt: string; endAt: string; releasedAt: string; reference?: string; doctor: { name: string; specialty: string; office: string | null } };
export type DoctorMissedVisit = { id: string; slotId: string; startAt: string; endAt: string; releasedAt: string; patientName: string };
export type CancelledAppointment = {
  id: string;
  slotId: string;
  startAt: string;
  endAt: string;
  visitPurpose?: string | null;
  reason: string;
  cancelledBy: 'PATIENT' | 'CLINIC';
  createdAt: string;
  reference?: string;
  doctor: { name: string; specialty: string; office: string | null; consultationFee: number|null };
};
export type AvailabilityDoctor = { id: string; name: string; specialty: string; office: string | null; consultationFee: number|null; slots: Array<{ id: string; startAt: string; endAt: string }> };
export type FrontDeskAppointment = { id: string; startAt: string; endAt: string; status: ScheduleSlot['status']; visitPurpose?: string | null; checkedInAt?: string | null; reference: string; patient: { id: string; name: string; email: string; phone: string | null } | null; doctor: { name: string; specialty: string; office: string | null } };
export type AppNotification = { id: string; slotId?: string | null; type: string; channel: string; status: string; subject: string; message: string; createdAt: string; readAt?: string | null };
export type Receipt = {emailStatus?:string;slotId?:string;
  id: string;
  reference: string;
  status: string;
  createdAt?: string;
  patientDisplayName: string;
  patientMaskedIin?: string | null;
  doctor: string;
  specialty?: string;
  consultationFee?: number|null;
  clinic?: string | null;
  address?: string | null;
  office?: string | null;
  visitPurpose?: string | null;
  startAt: string;
  endAt: string;
  checkedInAt?: string | null;
  checkedInBy?: string | null;
};
export type AdminMetrics = {
  totalUsers: number;
  patients: number;
  doctors: number;
  managers: number;
  appointments: number;
  pendingReviews: number;
  recentUsers: Array<{ id: string; firstName: string; lastName: string; email: string; role: Role; createdAt: string }>;
};
export type AdminUserRecord = User & { maskedIin?: string | null; status?: 'active' | 'inactive'; createdAt: string; phone?: string | null };
export type AdminDoctorRecord = {
  id: string;
  name: string;
  email: string;
  specialty: string;
  office: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  application?: DoctorApplication | null;
  createdAt: string;
  scheduleSlots: Array<{ startAt: string; endAt: string; status: string }>;
};
export type AuthResponse = { user: User; token: string; notification?: { channel: 'email' | 'local'; message: string } };

export const authApi = {
  login: (body: { email: string; password: string }) =>
    api<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: Record<string, unknown>) =>
    api<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  registerDoctor: (body: Record<string, unknown>) => api<AuthResponse>('/auth/doctor/register', { method: 'POST', body: JSON.stringify(body) }),
  myApplication: () => api<{ doctor: ApplicationProfile }>('/doctors/me/application'),
  resubmitApplication: (body: { categoryId: string; document: QualificationUpload }) => api('/doctors/me/application', { method: 'PUT', body: JSON.stringify(body) }),
  doctorProfile: () => api<{ doctor: DoctorProfile }>('/doctors/me'),
  visitTreatments: (slotId: string) => api<{ editable: boolean; available: TreatmentChoice[]; added: VisitTreatment[] }>(`/doctors/me/visits/${encodeURIComponent(slotId)}/treatments`),
  addVisitTreatment: (slotId: string, key: string, quantity=1) => api<{ treatment: VisitTreatment }>(`/doctors/me/visits/${encodeURIComponent(slotId)}/treatments`, { method: 'POST', body: JSON.stringify({ key, quantity }) }),
  removeVisitTreatment: (slotId: string, treatmentId: string) => api<void>(`/doctors/me/visits/${encodeURIComponent(slotId)}/treatments/${encodeURIComponent(treatmentId)}`, { method: 'DELETE' }),
  updateOffice: (office: string) => api<{ doctor: DoctorProfile }>('/doctors/me/office', { method: 'PATCH', body: JSON.stringify({ office }) }),
  doctorOffices: () => api<{ offices: ClinicOffice[] }>('/doctors/me/offices'),
  updateLocation: (body: { city: string | null; clinicName: string | null; streetAddress: string | null; officeNumber: string | null; locationId?: string | null }) =>
    api<{ doctor: DoctorProfile }>('/doctors/me/location', { method: 'PUT', body: JSON.stringify(body) }),
  createSchedule: (body: { date: string; startTime: string; endTime: string }) =>
    api<{ created: number }>('/doctors/me/schedule', { method: 'POST', body: JSON.stringify(body) }),
  createWorkingDays: (body: { dates: string[]; startTime: string; endTime: string }) =>
    api<{ created: number; dates: string[]; skippedSummary?: string }>('/doctors/me/schedule/working-days', { method: 'POST', body: JSON.stringify(body) }),
  getSchedule: (doctorId: string, date?: string) => api<{ doctor: DoctorProfile; slots: ScheduleSlot[] }>(`/doctors/${encodeURIComponent(doctorId)}/schedule${date ? `?date=${encodeURIComponent(date)}` : ""}`),
  bookSlot: (doctorId: string, slotId: string, visitPurpose: string, channel: ConsultationChannel = 'in-person') =>
    api<{ slot: ScheduleSlot; reference?: string }>(`/doctors/${encodeURIComponent(doctorId)}/schedule/${encodeURIComponent(slotId)}/book`, { method: 'POST', body: JSON.stringify({ visitPurpose, channel }) }),
  /** The patient's price with this doctor now, in person and online; visitKind follows their history with the doctor. */
  consultationPrices: (doctorId: string) => api<{ visitKind: VisitKind; prices: Record<ConsultationChannel, number|null> }>(`/doctors/${encodeURIComponent(doctorId)}/consultation-prices`),
  updateSlot: (slotId: string, body: { status: ScheduleSlot['status']; patientId?: string; visitPurpose?: string; releaseBooking?: boolean; cancellationReason?: string }) =>
    api<{ slot: ScheduleSlot }>(`/doctors/me/schedule/${encodeURIComponent(slotId)}`, { method: 'PATCH', body: JSON.stringify(body) }),
  removeAvailability:(slotId:string)=>api<void>('/doctors/me/schedule/'+encodeURIComponent(slotId),{method:'DELETE'}),
  slotDetails: (slotId: string) => api<{ slot: ScheduleSlot }>(`/doctors/me/schedule/${encodeURIComponent(slotId)}`),
  me: () => api<{ user: ProfileUser }>('/me'),
  updateProfile: (body: ProfileUpdate) => api<{ user: ProfileUser }>('/me', { method: 'PATCH', body: JSON.stringify(body) }),
  myAppointments: () => api<{ appointments: PatientAppointment[]; cancelled?: CancelledAppointment[]; missed?: MissedAppointment[] }>('/me/appointments'),
  /** Fetch a single confirmed appointment by ID with ownership check. */
  myAppointment: (appointmentId: string) => api<PatientAppointment & { reference: string }>(`/me/appointments/${encodeURIComponent(appointmentId)}`),
  doctorMissedVisits: () => api<{ missed: DoctorMissedVisit[] }>('/doctors/me/missed-visits'),
  rescheduleMyAppointment: (slotId: string, newSlotId: string) => api<{ slot: ScheduleSlot; reference?: string; previousReference?: string }>(`/appointments/${encodeURIComponent(slotId)}/reschedule`, { method: 'POST', body: JSON.stringify({ newSlotId }) }),
  cancelAppointment: (slotId: string, reason: string) => api<{ cancelled: boolean; reference: string }>(`/appointments/${slotId}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  checkInAppointment: (slotId: string) => api<{ checkedIn: boolean; reference: string; receipt: { id: string } }>(`/appointments/${slotId}/check-in`, { method: 'POST' }),
  receipt: (slotId: string) => api<{ receipt: Receipt }>(`/appointments/${encodeURIComponent(slotId)}/receipt`),
  notifications: () => api<{ notifications: AppNotification[]; unreadCount: number }>('/notifications'),
  markNotificationsRead: () => api<{ updated: number }>('/notifications/read-all', { method: 'POST' }),
  markNotificationRead: (id: string) => api<{ updated: number }>('/notifications/' + encodeURIComponent(id) + '/read', { method: 'POST' }),
  frontDeskLookup: (iin: string) => api<{ patient: { id: string; firstName: string; lastName: string; email: string; phone: string | null; iin: string } }>(`/front-desk/patients/lookup?iin=${encodeURIComponent(iin)}`),
  /** A search looks across all dates; otherwise one day (YYYY-MM-DD, Almaty), today by default. */
  frontDeskAppointments: (query = '', date = '') => api<{ appointments: FrontDeskAppointment[] }>(`/front-desk/appointments${query ? `?q=${encodeURIComponent(query)}` : date ? `?date=${date}` : ''}`),
  frontDeskAvailability: (params: { date: string; categories?: string[]; q?: string }) =>
    api<{ date: string; doctors: AvailabilityDoctor[]; specialtyCounts?: Record<string, number> }>(`/front-desk/availability?${new URLSearchParams({ date: params.date, ...(params.categories?.length ? { category: params.categories.join(",") } : {}), ...(params.q ? { q: params.q } : {}) }).toString()}`),
  frontDeskWalkIn: (body: { firstName: string; lastName: string; iin: string; email?: string; phone?: string; doctorId: string; slotId: string; visitPurpose: string }) => api<{ patient: { id: string; firstName: string; lastName: string }; slot: { id: string; status: ScheduleSlot['status'] }; reference: string }>('/front-desk/walk-ins', { method: 'POST', body: JSON.stringify(body) }),
  adminMetrics: () => api<AdminMetrics>('/manager/metrics'),
  adminUsers: (query?: { role?: Role; status?: string; q?: string }) =>
    api<{ users: AdminUserRecord[] }>(`/manager/users${query ? `?${new URLSearchParams({ ...(query.role ? { role: query.role } : {}), ...(query.status ? { status: query.status } : {}), ...(query.q ? { q: query.q } : {}) }).toString()}` : ''}`),
  patchAdminUser: (id: string, data: Partial<AdminUserRecord> & { role?: Role; status?: 'active' | 'inactive' }) =>
    api<{ user: AdminUserRecord }>(`/manager/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }),
  adminDoctors: () => api<{ doctors: AdminDoctorRecord[] }>('/manager/doctors'),
  adminAppointments: (query="") => api<{ appointments: Array<{ id: string; reference?: string; doctorId?: string; patient: string; doctor: string; specialty: string; date: string; endAt?: string; status: string; purpose?: string | null; location?: string; checkedInAt?: string | null }> }>('/manager/appointments'+(query?'?'+query:'')),
  adminApproveDoctor: (id: string, version: number) => api<{ ok: boolean }>(`/manager/doctors/${encodeURIComponent(id)}/approve`, { method: 'POST', body: JSON.stringify({ version }) }),
  adminRejectDoctor: (id: string, version: number, reason: string) => api<{ ok: boolean }>(`/manager/doctors/${encodeURIComponent(id)}/reject`, { method: 'POST', body: JSON.stringify({ version, reason }) }),
  forgot: (email: string) =>
    api<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyResetCode: (email: string, code: string) =>
    api<{ resetToken: string }>('/auth/verify-reset-code', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  reset: (body: { token: string; password: string }) =>
    api<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const doctorDirectoryApi = {
  cities: (options: RequestInit = {}) =>
    api<{ cities: string[] }>('/doctors/locations', options),
};

/** A booking the assistant proposes; nothing is booked until the patient presses Confirm. */
export type AssistantBookingCard = { slotId: string; doctorId: string; doctorName: string; specialty: string; office: string | null; startAt: string; endAt: string; channel: ConsultationChannel; visitKind: VisitKind; priceKzt: number; visitPurpose: string };
export type AssistantMessage = { role: 'user' | 'assistant'; content: string };
export const assistantApi = {
  chat: (messages: AssistantMessage[]) =>
    api<{ reply: string; cards: AssistantBookingCard[] }>('/assistant/chat', { method: 'POST', body: JSON.stringify({ messages }) }),
};
