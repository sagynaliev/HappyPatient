import { timingSafeEqual } from 'node:crypto';
import { clockState, clockOffsetMs, MAX_CLOCK_OFFSET_MS, realNow, setClockOffset, timeControlEnabled } from './clock';
import { retryPendingEmails } from './emailDelivery';
import { bookingSnapshot, clearBookingSnapshot, visitPlaceSnapshot } from './bookingSnapshot';
import { getWalkInSlotStatus, NO_CHECKIN_GRACE_MS } from './visitTime';
import { medicalHistoryRouter, NOTE_WINDOW_MS } from './medicalHistory';
import { resolvePricingRule, calculateVisitCost, PricingRule, consultationKey, ConsultationChannel, VisitKind, RULE_CONSULTATION_TYPES } from './pricing';
import { getAdminStatistics } from './adminOperations';
import { releaseUnattendedSlots, sendUpcomingReminders } from './appointmentLifecycle';
import { brandedEmail } from './email/layout';
import { appointmentEmail } from './email/appointment';
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { Prisma, Role, SlotStatus } from '@prisma/client';
import { prisma } from './prisma';
import { comparePassword, hashPassword, hashToken, isLegacyHash, randomToken, randomVerificationCode, signToken } from './auth';
import { rateLimit } from './rateLimit';
import { config } from './config';
import { requireAuth, requireRole, requireApprovedDoctor } from './middleware';
import { bookingSchema, cancelSchema, doctorLocationSchema, officeSchema, registrationSchema, loginSchema, profileUpdateSchema, recoverySchema, resetSchema, scheduleBatchSchema, scheduleDateSchema, slotUpdateSchema, verificationCodeSchema, walkInLookupSchema, walkInRegistrationSchema, isValidIin } from './validation';
import { Resend } from 'resend';
import { clinicDateBounds, generateScheduleSlots, localDateAt, localTimeToUtc } from './schedule';
import { sendRegistrationConfirmation } from './registrationNotification';
import { formatAlmaty, notifyUser, recordAppointmentNotification } from './appointmentNotifications';
import { activeOffice, activeOfficeList, doctorPlaceFields, inactiveOfficeIds, loadLocations, LOCATION_LEVELS, officePath, officesUnder, pathActive, PARENT_KIND, LocationKind } from './locations';

class WalkInConflict extends Error {}
const router = Router();
router.use(medicalHistoryRouter);
const parsed = <T>(schema: { parse: (v: unknown) => T }, body: unknown) => schema.parse(body);
const publicUser = (u: { id: string; email: string; firstName: string; lastName: string; role: Role; phone: string | null; doctor?: { verificationStatus: string } | null }) =>
  ({ id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role, phone: u.phone, doctorVerificationStatus: u.doctor?.verificationStatus ?? null });
export const appointmentReference = (slotId: string) => `HP-${slotId.slice(-8).toUpperCase()}`;
const emailKey = (req: Request) => (typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '');
// Per address + account for guessing; a wider per-address cap for scripted floods of the hashing endpoints.
const signInLimit = rateLimit({ windowMs: 15 * 60_000, max: 10, key: emailKey, message: 'Too many sign-in attempts. Please wait 15 minutes and try again.' });
const authFloodLimit = rateLimit({ windowMs: 15 * 60_000, max: 100 });
const recoveryLimit = rateLimit({ windowMs: 15 * 60_000, max: 10, key: emailKey });

router.post('/auth/register', authFloodLimit, async (req, res) => {
  const input = parsed(registrationSchema, req.body);
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) return res.status(409).json({ error: 'Email is already registered' });
  const { password, ...profile } = input;
  const user = await prisma.user.create({ data: { ...profile, passwordHash: await hashPassword(password) } });
  const notification = await sendRegistrationConfirmation(user.email, user.firstName, config.RESEND_API_KEY, config.FRONTEND_URL);
  void notifyUser({ userId: user.id, type: 'WELCOME', subject: 'Welcome to HappyPatient', message: `Hi ${user.firstName}, your account has been created. You can now search for doctors and book appointments online.` });
  res.status(201).json({ user: publicUser(user), token: signToken({ id: user.id, email: user.email, role: user.role }), notification });
});

router.post('/auth/login', authFloodLimit, signInLimit, async (req, res) => {
  const input = parsed(loginSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: input.email }, include: { doctor: { select: { verificationStatus: true } } } });
  if (!user || !(await comparePassword(input.password, user.passwordHash))) return res.status(401).json({ error: 'Invalid email or password' });
  // Old bcrypt hash and the password is known to be right: store it in the current format. A failure here must not block sign-in.
  if (isLegacyHash(user.passwordHash)) void hashPassword(input.password).then((passwordHash) => prisma.user.update({ where: { id: user.id }, data: { passwordHash } })).catch(() => undefined);
  res.json({ user: publicUser(user), token: signToken({ id: user.id, email: user.email, role: user.role }) });
});

router.post('/auth/forgot-password', authFloodLimit, recoveryLimit, async (req, res) => {
  const { email } = parsed(recoverySchema, req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  const response = { message: 'If that email exists, a verification code has been sent' };
  if (user) {
    const cooldownSince = new Date(realNow() - 60_000);
    const recentCode = await prisma.resetToken.findFirst({ where: { userId: user.id, createdAt: { gt: cooldownSince }, usedAt: null }, select: { id: true } });
    if (!recentCode) {
      if (!config.RESEND_API_KEY) return res.status(503).json({ error: 'Password recovery email is not configured.' });
      const code = randomVerificationCode();
      const resend = new Resend(config.RESEND_API_KEY);
      try {
        const { error } = await resend.emails.send({
          from: 'onboarding@resend.dev',
          to: user.email,
          subject: 'Your HappyPatient password reset code',
          ...brandedEmail({ title: 'Your password reset code', message: 'Use this code to reset your HappyPatient password.', code, tone: 'info', status: 'Security code', nextStep: 'This code expires in 10 minutes and can only be used once. If you did not ask to reset your password, you can ignore this email.' }),
        });
        if (error) {
          console.error('Resend rejected password recovery email', {
            statusCode: error.statusCode,
            name: error.name,
            message: error.message,
            code: 'code' in error ? error.code : undefined,
          });
          return res.status(502).json({ error: 'We could not send the verification code. Please try again.' });
        }
      } catch (error: unknown) {
        console.error('Resend request failed while sending password recovery email', {
          name: error instanceof Error ? error.name : undefined,
          message: error instanceof Error ? error.message : undefined,
        });
        return res.status(502).json({ error: 'We could not send the verification code. Please try again.' });
      }
      await prisma.$transaction([
        prisma.resetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date(realNow()) } }),
        prisma.resetToken.create({ data: { userId: user.id, tokenHash: hashToken(code), expiresAt: new Date(realNow() + 10 * 60_000) } }),
      ]);
    }
  }
  res.json(response);
});

router.post('/auth/verify-reset-code', authFloodLimit, recoveryLimit, async (req, res) => {
  const { email, code } = parsed(verificationCodeSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(400).json({ error: 'Invalid or expired verification code.' });
  const record = await prisma.resetToken.findFirst({ where: { userId: user.id, tokenHash: hashToken(code), usedAt: null, expiresAt: { gt: new Date(realNow()) } } });
  if (!record) return res.status(400).json({ error: 'Invalid or expired verification code.' });
  const resetToken = randomToken();
  await prisma.$transaction([
    prisma.resetToken.update({ where: { id: record.id }, data: { usedAt: new Date(realNow()) } }),
    prisma.resetToken.create({ data: { userId: user.id, tokenHash: hashToken(resetToken), expiresAt: new Date(realNow() + 10 * 60_000) } }),
  ]);
  res.json({ resetToken });
});

router.post('/auth/reset-password', authFloodLimit, async (req, res) => {
  const { token, password } = parsed(resetSchema, req.body);
  const record = await prisma.resetToken.findFirst({ where: { tokenHash: hashToken(token), usedAt: null, expiresAt: { gt: new Date(realNow()) } }, include: { user: true } });
  if (!record) return res.status(400).json({ error: 'Invalid or expired reset token' });
  await prisma.$transaction([prisma.user.update({ where: { id: record.userId }, data: { passwordHash: await hashPassword(password) } }), prisma.resetToken.update({ where: { id: record.id }, data: { usedAt: new Date(realNow()) } })]);
  void notifyUser({ userId: record.userId, type: 'PASSWORD_CHANGED', subject: 'Your password was changed', message: `Your HappyPatient password was changed on ${formatAlmaty(new Date(realNow()))}. If this was not you, contact the clinic manager.` });
  res.json({ message: 'Password has been reset' });
});

const profileSelect = { id: true, email: true, firstName: true, lastName: true, role: true, phone: true, iin: true, createdAt: true } as const;
const maskedProfile = (user: { id: string; email: string; firstName: string; lastName: string; role: Role; phone: string | null; iin: string | null; createdAt: Date }) => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  phone: user.phone,
  maskedIin: user.iin ? `${'•'.repeat(Math.max(0, user.iin.length - 2))}${user.iin.slice(-2)}` : null,
  createdAt: user.createdAt,
});
router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: profileSelect });
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  const doctor = user.role === Role.DOCTOR ? await prisma.doctor.findUnique({ where: { userId: user.id }, select: { verificationStatus: true } }) : null;
  res.json({ user: { ...maskedProfile(user), doctorVerificationStatus: doctor?.verificationStatus ?? null } });
});
router.patch('/me', requireAuth, async (req, res) => {
  const input = parsed(profileUpdateSchema, req.body);
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: input, select: profileSelect });
  const changed = Object.keys(input).map((key) => ({ firstName: 'first name', lastName: 'last name', phone: 'phone number' }[key] ?? key));
  if (changed.length) void notifyUser({ userId: user.id, type: 'PROFILE_UPDATED', subject: 'Profile updated', message: `Your ${changed.join(', ')} ${changed.length > 1 ? 'were' : 'was'} updated.` });
  const doctor = user.role === Role.DOCTOR ? await prisma.doctor.findUnique({ where: { userId: user.id }, select: { verificationStatus: true } }) : null;
  res.json({ user: { ...maskedProfile(user), doctorVerificationStatus: doctor?.verificationStatus ?? null } });
});
router.get('/me/appointments/:appointmentId', requireAuth, requireRole(Role.PATIENT), async (req, res) => {
  const appointmentId = Array.isArray(req.params.appointmentId) ? req.params.appointmentId[0] : req.params.appointmentId;
  const appointment = await prisma.scheduleSlot.findFirst({
    where: { id: appointmentId, patientId: req.user!.id },
    select: {
      id: true, startAt: true, endAt: true, status: true, visitPurpose: true, consultationType: true, checkedInAt: true, bookedAt: true, consultationPriceKzt: true, consultationRuleId: true, place: true, updatedAt: true, doctorId: true,
      doctor: { select: { id: true, office: true, consultationFee: true, categoryId: true, category: { select: { name: true } }, user: { select: { firstName: true, lastName: true } } } },
    },
  });
  if (!appointment) return res.status(404).json({ error: 'Appointment not found.' });
  const price = await listPrices([appointment], req.user!.id).catch(() => new Map<string, number>());
  res.json({
    ...appointment,
    priceKzt: price.has(appointment.id) ? price.get(appointment.id) : null,
    reference: appointmentReference(appointment.id),
    doctor: {
      id: appointment.doctor.id,
      name: `Dr. ${appointment.doctor.user.firstName} ${appointment.doctor.user.lastName}`,
      specialty: appointment.doctor.category.name,
      office: visitPlaceSnapshot(appointment.place, appointment.doctor).office,
      consultationFee: appointment.doctor.consultationFee,
    },
  });
});
router.get('/me/appointments', requireAuth, requireRole(Role.PATIENT), async (req, res) => {
  const [appointments, cancelledRows, missed] = await Promise.all([
    prisma.scheduleSlot.findMany({
      where: { patientId: req.user!.id },
      orderBy: { startAt: 'asc' },
      select: {
        id: true, startAt: true, endAt: true, status: true, visitPurpose: true, consultationType: true, checkedInAt: true, updatedAt: true, doctorId: true, bookedAt:true, consultationPriceKzt:true, consultationRuleId:true, place:true,
        doctor: { select: { id: true, office: true, consultationFee: true, categoryId: true, locationId: true, category: { select: { name: true } }, user: { select: { firstName: true, lastName: true } } } },
      },
    }),
    prisma.cancelledAppointment.findMany({
      where: { patientId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true, slotId: true, startAt: true, endAt: true, visitPurpose: true, reason: true, cancelledByRole: true, createdAt: true, place:true,
        doctor: { select: { office: true, consultationFee: true, category: { select: { name: true } }, user: { select: { firstName: true, lastName: true } } } },
      },
    }),
    missedVisits({ patientId: req.user!.id }),
  ]);
  // Same price as the breakdown (rules at booking time); falls back to the doctor's fee if pricing is unavailable.
  // Booking times and rules are loaded once for the whole list instead of once per appointment.
  const prices = await listPrices(appointments, req.user!.id).catch(() => new Map<string, number>());
  res.json({
    // Visits released because nobody checked in. Not cancellations: shown as "Missed" among past visits.
    missed: missed.map((row) => ({ id: row.id, slotId: row.slotId, startAt: row.startAt, endAt: row.endAt, releasedAt: row.createdAt, reference: appointmentReference(row.slotId), doctor: row.doctor })),
    cancelled: (cancelledRows ?? []).map(({ doctor, ...row }) => ({
      ...row,
      reference: row.slotId ? appointmentReference(row.slotId) : undefined,
      cancelledBy: row.cancelledByRole === Role.PATIENT ? 'PATIENT' : 'CLINIC',
      doctor: { name: `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`, specialty: doctor.category.name, office: visitPlaceSnapshot(row.place,doctor).office, consultationFee: doctor.consultationFee },
    })),
    appointments: appointments.map(({ doctor, updatedAt: _updatedAt, doctorId: _doctorId, ...appointment }) => ({
      ...appointment,
      priceKzt: prices.has(appointment.id)?prices.get(appointment.id):null,
      reference: appointmentReference(appointment.id),
      doctor: {
        id: doctor.id,
        name: `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`,
        specialty: doctor.category.name,
        office: visitPlaceSnapshot(appointment.place,doctor).office,
        consultationFee: doctor.consultationFee,
      },
    })),
  });
});
router.get('/categories', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  try {
    const categories = await prisma.category.findMany({
      where: { active: true, ...(q ? { name: { contains: q, mode: 'insensitive' as const } } : {}) },
      orderBy: { name: 'asc' },
    });
    res.json({ categories });
  } catch (error: unknown) {
    console.error('Failed to load categories from PostgreSQL', {
      name: error instanceof Error ? error.name : undefined,
      message: error instanceof Error ? error.message : String(error),
      code: typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined,
    });
    res.status(500).json({ error: 'The category directory is temporarily unavailable. Please try again shortly.' });
  }
});
export { inactiveOfficeIds };
router.get('/doctors/locations', async (_req, res) => {
  const cities = await prisma.location.findMany({ where: { kind: 'city', active: true }, select: { name: true }, orderBy: { name: 'asc' } });
  res.json({ cities: cities.map(city => city.name) });
});
router.get('/doctors', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const office = typeof req.query.office === 'string' ? req.query.office.trim() : '';
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const normalizedNameQuery = q.replace(/^(?:dr\.?|doctor)\s+/i, '').trim();
  const nameTerms = (normalizedNameQuery || q).split(/\s+/).filter(Boolean);
  const availability = typeof req.query.availability === 'string' ? req.query.availability : '';
  const timeOfDay = typeof req.query.timeOfDay === 'string' ? req.query.timeOfDay : '';
  const now = new Date();
  const timeZone = typeof req.query.timeZone === 'string' ? req.query.timeZone : 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    return res.status(400).json({ error: 'Choose a valid time zone.' });
  }
  const today = localDateAt(now, timeZone);
  const shiftDate = (date: string, days: number) => {
    const shifted = new Date(`${date}T00:00:00.000Z`);
    shifted.setUTCDate(shifted.getUTCDate() + days);
    return shifted.toISOString().slice(0, 10);
  };
  const daysThroughSunday = (7 - new Date(`${today}T00:00:00.000Z`).getUTCDay()) % 7 + 1;
  const availabilityStartDate = availability === 'tomorrow'
    ? shiftDate(today, 1)
    : availability === 'this-week' || availability === 'today'
      ? today
      : undefined;
  const availabilityEndDate = availability === 'today'
    ? shiftDate(today, 1)
    : availability === 'tomorrow'
      ? shiftDate(today, 2)
      : availability === 'this-week'
        ? shiftDate(today, daysThroughSunday)
        : undefined;
  const availabilityStart = availabilityStartDate
    ? localTimeToUtc(availabilityStartDate, 0, timeZone)
    : undefined;
  const availabilityEnd = availabilityEndDate
    ? localTimeToUtc(availabilityEndDate, 0, timeZone)
    : undefined;
  const timeRanges = {
    morning: [6, 12],
    afternoon: [12, 17],
    evening: [17, 24],
  } as const;
  const timeRange = timeOfDay in timeRanges
    ? timeRanges[timeOfDay as keyof typeof timeRanges]
    : undefined;
  const firstDay = availabilityStartDate ?? today;
  const lastDay = availabilityEndDate ?? shiftDate(today, 1);
  const dayCount = Math.round(
    (Date.parse(`${lastDay}T00:00:00.000Z`) - Date.parse(`${firstDay}T00:00:00.000Z`))
    / (24 * 60 * 60_000),
  );
  const timeWindows = timeRange
    ? Array.from(
        { length: dayCount },
        (_, index) => {
          const day = shiftDate(firstDay, index);
          return {
            startAt: {
              gte: localTimeToUtc(day, timeRange[0], timeZone),
              lt: localTimeToUtc(day, timeRange[1], timeZone),
            },
          };
        },
      )
    : undefined;
  const slotFilter = {
    status: SlotStatus.FREE,
    startAt: {
      gt: now,
      ...(availabilityStart ? { gte: availabilityStart } : {}),
      ...(availabilityEnd ? { lt: availabilityEnd } : {}),
    },
    ...(timeWindows ? { OR: timeWindows } : {}),
  };
  if (availability && !availabilityStart) return res.status(400).json({ error: 'Choose a valid availability filter.' });
  if (timeOfDay && !timeRange) return res.status(400).json({ error: 'Choose a valid time filter.' });
  let cityOfficeIds: string[] = [];
  if (city) {
    const byId = await loadLocations();
    cityOfficeIds = [...byId.values()].filter((item) => item.kind === 'office').map((item) => officePath(byId, item.id))
      .filter((path) => pathActive(path) && path!.city.name.toLocaleLowerCase() === city.toLocaleLowerCase()).map((path) => path!.office.id);
  }
  const activeCities=await prisma.location.findMany({where:{kind:'city',active:true},select:{name:true}});
  const inactiveOffices=await inactiveOfficeIds();
  const locationConditions: Prisma.DoctorWhereInput[] = [{verificationStatus:'APPROVED'},{OR:[{locationId:{not:null}},{city:{in:activeCities.map(c=>c.name)}}]}];
  if (city) locationConditions.push({ OR: [{ city: { equals: city, mode: 'insensitive' } }, { locationId: { in: cityOfficeIds } }] });
  if (office) locationConditions.push({ OR: [{ office: { contains: office, mode: 'insensitive' } }, { location: { is: { kind: 'office', name: { contains: office, mode: 'insensitive' } } } }] });
  const doctors = await prisma.doctor.findMany({
    where: {
      ...(q ? {
        OR: [
          { category: { name: { contains: q, mode: 'insensitive' } } },
          { office: { contains: q, mode: 'insensitive' } },
          { city: { contains: q, mode: 'insensitive' } },
          { clinicName: { contains: q, mode: 'insensitive' } },
          { streetAddress: { contains: q, mode: 'insensitive' } },
          { officeNumber: { contains: q, mode: 'insensitive' } },
          {
            user: {
              AND: nameTerms.map((term) => ({
                OR: [
                  { firstName: { contains: term, mode: 'insensitive' } },
                  { lastName: { contains: term, mode: 'insensitive' } },
                ],
              })),
            },
          },
        ],
      } : {}),
      ...(category ? { category: { name: { contains: category, mode: 'insensitive' } } } : {}),
      AND:[...locationConditions,{category:{active:true}},...(inactiveOffices.length?[{OR:[{locationId:null},{locationId:{notIn:inactiveOffices}}]}]:[])],
      ...(availability || timeOfDay ? { scheduleSlots: { some: slotFilter } } : {}),
    },
    include: {
      category: true,
      // Names only: this list is public, so doctors' email addresses stay out of it.
      user: { select: { firstName: true, lastName: true } },
    },
    orderBy: { user: { lastName: 'asc' } },
  });
  // Next free time per doctor in one indexed query. Asking for it as a nested "first slot" made the
  // database client load every free slot of every doctor on each search.
  const doctorIds = doctors.map((doctor) => doctor.id);
  const nextSlots = doctorIds.length ? (await prisma.$queryRaw<Array<{ id: string; doctorId: string; startAt: Date; endAt: Date }>>(Prisma.sql`
    SELECT DISTINCT ON (s."doctorId") s."id", s."doctorId", s."startAt", s."endAt"
    FROM "ScheduleSlot" s
    WHERE s."status" = 'FREE'::"SlotStatus" AND s."startAt" > ${now}
      ${availabilityStart ? Prisma.sql`AND s."startAt" >= ${availabilityStart}` : Prisma.empty}
      ${availabilityEnd ? Prisma.sql`AND s."startAt" < ${availabilityEnd}` : Prisma.empty}
      ${timeWindows?.length ? Prisma.sql`AND (${Prisma.join(timeWindows.map((window) => Prisma.sql`(s."startAt" >= ${window.startAt.gte} AND s."startAt" < ${window.startAt.lt})`), ' OR ')})` : Prisma.empty}
      AND s."doctorId" IN (${Prisma.join(doctorIds)})
    ORDER BY s."doctorId", s."startAt"`)) ?? [] : [];
  const nextByDoctor = new Map(nextSlots.map((slot) => [slot.doctorId, { id: slot.id, startAt: slot.startAt, endAt: slot.endAt }]));
  // Show the price a booking made now would be charged: the active visit rule, else the doctor's own fee.
  const fees = await currentVisitFees(doctors, now);
  res.json({ doctors: doctors.map((doctor) => ({ ...doctor, consultationFee: fees.get(doctor.id) ?? doctor.consultationFee, scheduleSlots: nextByDoctor.has(doctor.id) ? [nextByDoctor.get(doctor.id)!] : [] })) });
});

router.patch('/doctors/me/office', requireAuth, requireRole(Role.DOCTOR), requireApprovedDoctor, async (req, res) => {
  const { office } = parsed(officeSchema, req.body);
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select: { id: true } });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  const updated = await prisma.doctor.update({ where: { id: doctor.id }, data: { office }, include: { category: true } });
  res.json({ doctor: updated });
});

router.put('/doctors/me/location', requireAuth, requireRole(Role.DOCTOR), async (req, res) => {
  const { locationId, ...location } = parsed(doctorLocationSchema, req.body);
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select: { id: true, locationId: true } });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  if (locationId === undefined || locationId === null) {
    const city = location.city ? await prisma.location.findFirst({ where: { kind: 'city', active: true, name: { equals: location.city, mode: 'insensitive' } } }) : null;
    if (!city) return res.status(400).json({ error: 'Choose a supported city from the list.' });
    if (!location.streetAddress) return res.status(400).json({ error: 'Enter the street address where you see patients.' });
    const updated = await prisma.doctor.update({ where: { id: doctor.id }, data: { ...location, city: city.name, locationId: null, office: location.officeNumber }, include: { category: true } });
    return res.json({ doctor: updated });
  }
  const office = locationId ? await activeOffice(locationId) : null;
  if (locationId && !office) return res.status(400).json({ error: 'Choose an active office from the clinic list.' });
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.doctor.update({
      where: { id: doctor.id },
      data: { ...location, ...(office ? doctorPlaceFields(office) : { locationId: null }) },
      include: { category: true },
    });
    if ((office?.id ?? null) !== doctor.locationId) await tx.referenceDataAudit.create({ data: { actorId: req.user!.id, entity: 'doctor-office', entityId: doctor.id, action: 'chosen-by-doctor', oldValue: { locationId: doctor.locationId }, newValue: { locationId: office?.id ?? null } } });
    return saved;
  });
  res.json({ doctor: updated });
});

/** The clinic's active offices, for the doctor's own office picker. */
router.get('/doctors/me/offices', requireAuth, requireRole(Role.DOCTOR), async (_req, res) => {
  res.json({ offices: await activeOfficeList() });
});

/** Visits released for no check-in, newest first, with the doctor's and patient's display names. */
async function missedVisits(where: { patientId?: string; doctorId?: string }) {
  const rows = (await prisma.expiredAppointment.findMany({ where, orderBy: { startAt: 'desc' }, select: { id: true, slotId: true, doctorId: true, patientId: true, startAt: true, endAt: true, createdAt: true } })) ?? [];
  if (!rows.length) return [];
  const patientIds = Array.from(new Set(rows.flatMap((row) => row.patientId ? [row.patientId] : [])));
  const [doctors, patients] = await Promise.all([
    prisma.doctor.findMany({ where: { id: { in: Array.from(new Set(rows.map((row) => row.doctorId))) } }, select: { id: true, office: true, category: { select: { name: true } }, user: { select: { firstName: true, lastName: true } } } }),
    patientIds.length ? prisma.user.findMany({ where: { id: { in: patientIds } }, select: { id: true, firstName: true, lastName: true } }) : [],
  ]);
  const doctorById = new Map((doctors ?? []).map((doctor) => [doctor.id, { name: `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`, specialty: doctor.category.name, office: doctor.office }]));
  const patientById = new Map((patients ?? []).map((patient) => [patient.id, `${patient.firstName} ${patient.lastName}`]));
  return rows.map((row) => ({ ...row, doctor: doctorById.get(row.doctorId) ?? { name: 'Doctor', specialty: '', office: null }, patientName: row.patientId ? patientById.get(row.patientId) ?? 'Patient' : 'Patient' }));
}

router.get('/doctors/me/missed-visits', requireAuth, requireRole(Role.DOCTOR), async (req, res) => {
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select: { id: true } });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  const rows = await missedVisits({ doctorId: doctor.id });
  res.json({ missed: rows.map((row) => ({ id: row.id, slotId: row.slotId, startAt: row.startAt, endAt: row.endAt, releasedAt: row.createdAt, patientName: row.patientName })) });
});

router.get('/doctors/me', requireAuth, requireRole(Role.DOCTOR), async (req, res) => {
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, include: { category: true } });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  // The fee patients are charged now, so the doctor sees the same price as the booking screens.
  const fee = doctor.categoryId ? (await currentVisitFees([doctor], new Date())).get(doctor.id) : undefined;
  res.json({ doctor: { ...doctor, consultationFee: fee ?? doctor.consultationFee } });
});

/**
 * Creates the requested 30-minute slots, skipping times that have already started or overlap an existing slot.
 * Returns what was created and what was skipped (with the reason) so the doctor sees exactly which times were left out.
 */
async function createAvailability(doctorId: string, requested: Array<{ startAt: Date; endAt: Date }>) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const existing = await tx.scheduleSlot.findMany({
      where: { doctorId, startAt: { lt: requested[requested.length - 1].endAt }, endAt: { gt: requested[0].startAt } },
      select: { startAt: true, endAt: true },
    });
    const skipped: Array<{ startAt: Date; reason: 'past' | 'taken' }> = [];
    const toCreate = requested.filter((slot) => {
      if (slot.startAt <= now) { skipped.push({ startAt: slot.startAt, reason: 'past' }); return false; }
      if (existing.some((item) => item.startAt < slot.endAt && item.endAt > slot.startAt)) { skipped.push({ startAt: slot.startAt, reason: 'taken' }); return false; }
      return true;
    });
    const created = toCreate.length ? (await tx.scheduleSlot.createMany({ data: toCreate.map((slot) => ({ ...slot, doctorId })) })).count : 0;
    return { created, toCreate, skipped };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
const skippedSummary = (skipped: Array<{ startAt: Date; reason: 'past' | 'taken' }>) => {
  const past = skipped.filter((item) => item.reason === 'past').length;
  const taken = skipped.filter((item) => item.reason === 'taken').length;
  return [past && `${past} already started`, taken && `${taken} already in your schedule`].filter(Boolean).join(', ');
};

router.post('/doctors/me/schedule', requireAuth, requireRole(Role.DOCTOR), requireApprovedDoctor, async (req, res) => {
  const slots = generateScheduleSlots(req.body);
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select:{id:true,city:true,locationId:true} });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  if(!doctor.city&&!doctor.locationId)return res.status(409).json({error:'Set your practice address before opening availability.'});
  const result = await createAvailability(doctor.id, slots);
  if (!result.created) return res.status(409).json({ error: `No new slots: every time in this range has ${result.skipped.every((item) => item.reason === 'past') ? 'already started' : 'already started or is already in your schedule'}.`, skipped: result.skipped });
  void notifyUser({ userId: req.user!.id, type: 'SCHEDULE_CREATED', subject: 'Schedule updated', message: `${result.created} new 30-minute slot${result.created === 1 ? '' : 's'} opened from ${formatAlmaty(result.toCreate[0].startAt)} to ${formatAlmaty(result.toCreate[result.toCreate.length - 1].endAt)}. Patients can book them now.` });
  res.status(201).json({ created: result.created, slots: result.toCreate, skipped: result.skipped, skippedSummary: skippedSummary(result.skipped) });
});

router.post('/doctors/me/schedule/working-days', requireAuth, requireRole(Role.DOCTOR), requireApprovedDoctor, async (req, res) => {
  const input = parsed(scheduleBatchSchema, req.body);
  const slots = input.dates.flatMap((date) => generateScheduleSlots({ date, startTime: input.startTime, endTime: input.endTime }))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select:{id:true,city:true,locationId:true} });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  if(!doctor.city&&!doctor.locationId)return res.status(409).json({error:'Set your practice address before opening availability.'});
  const result = await createAvailability(doctor.id, slots);
  if (!result.created) return res.status(409).json({ error: `No new slots were created: ${skippedSummary(result.skipped)}.`, skipped: result.skipped });
  const days = new Set(result.toCreate.map((slot) => localDateAt(slot.startAt, 'Asia/Almaty'))).size;
  void notifyUser({ userId: req.user!.id, type: 'SCHEDULE_CREATED', subject: 'Schedule updated', message: `${result.created} new 30-minute slot${result.created === 1 ? '' : 's'} opened across ${days} working day${days === 1 ? '' : 's'} (${input.startTime}–${input.endTime}). Patients can book them now.` });
  res.status(201).json({ created: result.created, dates: input.dates, skipped: result.skipped, skippedSummary: skippedSummary(result.skipped) });
});

router.get('/doctors/:doctorId/schedule', requireAuth, requireRole(Role.PATIENT, Role.DOCTOR, Role.MANAGER, Role.FRONT_DESK), async (req, res) => {
  const doctorId = Array.isArray(req.params.doctorId) ? req.params.doctorId[0] : req.params.doctorId;
  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    select: {
      id: true,
      userId: true,
      verificationStatus:true,
      office: true,
      city: true,
      clinicName: true,
      streetAddress: true,
      officeNumber: true,
      category: { select: { name: true } },
      user: { select: { firstName: true, lastName: true } },
    },
  });
  if (!doctor) return res.status(404).json({ error: 'Doctor not found.' });
  const isDoctorOwner = req.user!.role === Role.DOCTOR && req.user!.id === doctor.userId;
  if (!isDoctorOwner && req.user!.role !== Role.MANAGER && doctor.verificationStatus !== 'APPROVED') return res.status(404).json({error:'Doctor not found.'});
  if (req.user!.role === Role.DOCTOR && !isDoctorOwner) return res.status(403).json({ error: 'Doctors can only view their own schedule.' });
  const date = typeof req.query.date === 'string' ? scheduleDateSchema.parse(req.query.date) : undefined;
  const bounds = date ? clinicDateBounds(date) : undefined;
  const scheduleWhere = { doctorId: doctor.id, ...(bounds ? { startAt: { gte: bounds.start, lt: bounds.end } } : {}) };
  const slots = isDoctorOwner || req.user!.role === Role.MANAGER
    ? await prisma.scheduleSlot.findMany({
      where: scheduleWhere,
      orderBy: { startAt: 'asc' },
      include: { patient: { select: { id: true, firstName: true, lastName: true } } },
    })
    : await prisma.scheduleSlot.findMany({
      where: scheduleWhere,
      orderBy: { startAt: 'asc' },
      select: { id: true, startAt: true, endAt: true, status: true },
    });
  res.json({
    doctor: {
      id: doctor.id,
      office: doctor.office,
      city: doctor.city,
      clinicName: doctor.clinicName,
      streetAddress: doctor.streetAddress,
      officeNumber: doctor.officeNumber,
      category: doctor.category,
      user: doctor.user,
    },
    slots,
  });
});

router.post('/doctors/:doctorId/schedule/:slotId/book', requireAuth, requireRole(Role.PATIENT), async (req, res) => {
  const doctorId = Array.isArray(req.params.doctorId) ? req.params.doctorId[0] : req.params.doctorId;
  const slotId = Array.isArray(req.params.slotId) ? req.params.slotId[0] : req.params.slotId;
  const { visitPurpose, channel } = parsed(bookingSchema, req.body);
  const doctor = await prisma.doctor.findUnique({ where:{id:doctorId,verificationStatus:'APPROVED',category:{active:true}}, include: { user: { select: { firstName: true, lastName: true } } } });
  if (!doctor) return res.status(404).json({ error: 'Doctor not found.' });
  const consultationType = consultationKey(channel, await visitKindFor(req.user!.id, doctor.id));
  const snapshot = await bookingSnapshot(doctor, consultationType);
  if (snapshot.consultationPriceKzt === null) return res.status(409).json({error:'A consultation price is not available yet. Please choose another doctor or contact reception.'});
  const booked = await prisma.scheduleSlot.updateMany({
    where: { id: slotId, doctorId: doctor.id, status: SlotStatus.FREE, startAt: { gt: new Date() } },
    data: { status: SlotStatus.BOOKED, patientId: req.user!.id, visitPurpose, consultationType, ...snapshot },
  });
  if (booked.count === 0) return res.status(409).json({ error: 'This slot is no longer available.' });
  const slot = await prisma.scheduleSlot.findFirst({
    where: { id: slotId, doctorId: doctor.id },
    select: { id: true, startAt: true, endAt: true, status: true, visitPurpose: true, consultationType: true, updatedAt: true, bookedAt: true, consultationPriceKzt: true, consultationRuleId: true, place: true },
  });
  if (slot) {
    void recordAppointmentNotification({
      slotId: slot.id,
      userId: req.user!.id,
      email: req.user!.email,
      event: 'BOOKED',
      occurrenceId: slot.updatedAt?.toISOString(),
      reference: appointmentReference(slot.id),
      doctor: doctor.user ? `Dr. ${doctor.user.firstName} ${doctor.user.lastName}` : 'your doctor',
      startAt: slot.startAt,
      endAt: slot.endAt,
      office: doctor.office,
      doctorUserId: doctor.userId,
    }).catch((error: unknown) => console.error('Booking notification could not be recorded', { name: error instanceof Error ? error.name : undefined }));
  }
  res.status(201).json({ slot, reference: slot ? appointmentReference(slot.id) : undefined });
});

router.post('/appointments/:slotId/cancel', requireAuth, requireRole(Role.PATIENT), async (req, res) => {
  const slotId = Array.isArray(req.params.slotId) ? req.params.slotId[0] : req.params.slotId;
  const { reason } = parsed(cancelSchema, req.body ?? {});
  const slot = await prisma.scheduleSlot.findFirst({ where: { id: slotId, patientId: req.user!.id }, select: { id: true, status: true, startAt: true, endAt: true, patientId: true, doctorId: true, visitPurpose: true, updatedAt: true, place:true, doctor: { select: { userId: true, office: true, user: { select: { firstName: true, lastName: true } } } } } });
  if (!slot || slot.patientId !== req.user!.id) return res.status(404).json({ error: 'Appointment not found.' });
  if (slot.status !== SlotStatus.BOOKED) return res.status(409).json({ error: 'Only booked appointments can be cancelled.' });
  if (slot.startAt <= new Date()) return res.status(409).json({ error: 'Past or started appointments cannot be cancelled.' });
  const cancelled = await prisma.$transaction(async (tx) => {
    const updated = await tx.scheduleSlot.updateMany({ where: { id: slot.id, patientId: req.user!.id, status: SlotStatus.BOOKED }, data: { status: SlotStatus.FREE, patientId: null, visitPurpose: null, consultationType: null, ...clearBookingSnapshot } });
    if (!updated.count) return false;
    await tx.cancelledAppointment.create({ data: { slotId: slot.id, patientId: req.user!.id, doctorId: slot.doctorId, startAt: slot.startAt, endAt: slot.endAt, visitPurpose: slot.visitPurpose, place:slot.place??undefined, reason, cancelledById: req.user!.id, cancelledByRole: Role.PATIENT } });
    return true;
  });
  if (!cancelled) return res.status(409).json({ error: 'This appointment changed while it was being cancelled. Refresh and try again.' });
  void recordAppointmentNotification({ slotId: slot.id, userId: req.user!.id, email: req.user!.email, event: 'CANCELLED', occurrenceId: slot.updatedAt?.toISOString(), reference: appointmentReference(slot.id), doctor: `Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`, startAt: slot.startAt, endAt: slot.endAt, office: slot.doctor.office, doctorUserId: slot.doctor.userId, reason }).catch(() => undefined);
  res.json({ cancelled: true, reference: appointmentReference(slot.id) });
});

class SlotUnavailableError extends Error {}
class AppointmentChangedError extends Error {}
const rescheduleSchema = z.object({ newSlotId: z.string().trim().min(1).max(100) });

/** Moves a booked visit to another free slot of the same doctor in one transaction: the new time is taken and the old one released together. */
router.post('/appointments/:slotId/reschedule', requireAuth, requireRole(Role.PATIENT), async (req, res) => {
  const slotId = Array.isArray(req.params.slotId) ? req.params.slotId[0] : req.params.slotId;
  const { newSlotId } = parsed(rescheduleSchema, req.body ?? {});
  if (newSlotId === slotId) return res.status(400).json({ error: 'Choose a different time.' });
  const old = await prisma.scheduleSlot.findFirst({ where: { id: slotId, patientId: req.user!.id }, select: { id: true, status: true, startAt: true, endAt: true, doctorId: true, visitPurpose: true, consultationType: true, updatedAt: true, place:true, bookedAt:true, consultationPriceKzt:true, consultationRuleId:true, doctor: { select: { userId: true, office: true, user: { select: { firstName: true, lastName: true } } } } } });
  if (!old) return res.status(404).json({ error: 'Appointment not found.' });
  if (old.status !== SlotStatus.BOOKED) return res.status(409).json({ error: 'Only booked appointments can be changed.' });
  if (old.startAt <= new Date()) return res.status(409).json({ error: 'Past or started appointments cannot be changed.' });
  const target = await prisma.scheduleSlot.findFirst({ where: { id: newSlotId, doctorId: old.doctorId }, select: { id: true } });
  if (!target) return res.status(404).json({ error: 'That time was not found for this doctor.' });
  const reason = 'Rescheduled to another time';
  try {
    await prisma.$transaction(async (tx) => {
      const booked = await tx.scheduleSlot.updateMany({ where: { id: newSlotId, doctorId: old.doctorId, status: SlotStatus.FREE, startAt: { gt: new Date() } }, data: { status: SlotStatus.BOOKED, patientId: req.user!.id, visitPurpose: old.visitPurpose, consultationType: old.consultationType, bookedAt:old.bookedAt,consultationPriceKzt:old.consultationPriceKzt,consultationRuleId:old.consultationRuleId,place:old.place??undefined } });
      if (!booked.count) throw new SlotUnavailableError();
      const freed = await tx.scheduleSlot.updateMany({ where: { id: old.id, patientId: req.user!.id, status: SlotStatus.BOOKED }, data: { status: SlotStatus.FREE, patientId: null, visitPurpose: null, consultationType: null, ...clearBookingSnapshot } });
      if (!freed.count) throw new AppointmentChangedError();
      await tx.cancelledAppointment.create({ data: { slotId: old.id, patientId: req.user!.id, doctorId: old.doctorId, startAt: old.startAt, endAt: old.endAt, visitPurpose: old.visitPurpose, place:old.place??undefined, reason, cancelledById: req.user!.id, cancelledByRole: Role.PATIENT } });
    });
  } catch (error) {
    if (error instanceof SlotUnavailableError) return res.status(409).json({ error: 'This slot is no longer available.' });
    if (error instanceof AppointmentChangedError) return res.status(409).json({ error: 'This appointment changed while it was being updated. Refresh and try again.' });
    throw error;
  }
  const slot = await prisma.scheduleSlot.findFirst({ where: { id: newSlotId, doctorId: old.doctorId }, select: { id: true, startAt: true, endAt: true, status: true, visitPurpose: true, consultationType: true, updatedAt: true, bookedAt: true, consultationPriceKzt: true, consultationRuleId: true, place: true } });
  const doctorName = `Dr. ${old.doctor.user.firstName} ${old.doctor.user.lastName}`;
  void recordAppointmentNotification({ slotId: old.id, userId: req.user!.id, email: req.user!.email, event: 'CANCELLED', occurrenceId: old.updatedAt?.toISOString(), reference: appointmentReference(old.id), doctor: doctorName, startAt: old.startAt, endAt: old.endAt, office: old.doctor.office, doctorUserId: old.doctor.userId, reason }).catch(() => undefined);
  if (slot) void recordAppointmentNotification({ slotId: slot.id, userId: req.user!.id, email: req.user!.email, event: 'BOOKED', occurrenceId: slot.updatedAt?.toISOString(), reference: appointmentReference(slot.id), doctor: doctorName, startAt: slot.startAt, endAt: slot.endAt, office: old.doctor.office, doctorUserId: old.doctor.userId }).catch(() => undefined);
  res.status(201).json({ slot, reference: slot ? appointmentReference(slot.id) : undefined, previousReference: appointmentReference(old.id) });
});

router.post('/appointments/:slotId/check-in', requireAuth, requireRole(Role.PATIENT, Role.FRONT_DESK, Role.MANAGER), async (req, res) => {
  const slotId = Array.isArray(req.params.slotId) ? req.params.slotId[0] : req.params.slotId;
  const existing = await prisma.scheduleSlot.findFirst({ where: { id: slotId }, include: { patient: true, doctor: { include: { user: true } } } });
  if (!existing || !existing.patient) return res.status(404).json({ error: 'Booked appointment not found.' });
  if (req.user!.role === Role.PATIENT && existing.patientId !== req.user!.id) return res.status(403).json({ error: 'You can only check in your own appointment.' });
  if (existing.status === SlotStatus.OCCUPIED) return res.status(409).json({ error: 'This appointment has already been checked in.' });
  if (existing.status !== SlotStatus.BOOKED) return res.status(409).json({ error: 'Only booked appointments can be checked in.' });
  if (existing.startAt.getTime() - Date.now() > 30 * 60_000) return res.status(400).json({ error: 'Check-in opens 30 minutes before the appointment.' });
  if (Date.now() >= existing.startAt.getTime() + NO_CHECKIN_GRACE_MS) return res.status(409).json({ error: 'The 10-minute check-in window has closed. Please contact reception for a new time.' });
  const patientId = existing.patientId;
  if (!patientId) return res.status(404).json({ error: 'Booked appointment has no patient.' });
  const reference = appointmentReference(slotId);
  const checkedInAt = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.scheduleSlot.updateMany({ where: { id: slotId, status: SlotStatus.BOOKED, patientId }, data: { status: SlotStatus.OCCUPIED, checkedInAt, checkedInById: req.user!.id } });
    if (!updated.count) return null;
    return tx.receipt.upsert({ where: { slotId }, create: { slotId, patientId, reference }, update: {} });
  });
  if (!result) return res.status(409).json({ error: 'This appointment was checked in by another user.' });
  const receipt = result;
  void recordAppointmentNotification({ slotId, userId: patientId, email: existing.patient.email, event: 'CHECKED_IN', occurrenceId: receipt.id, receipt: { id: receipt.id, reference, patientName: `${existing.patient.firstName} ${existing.patient.lastName}`, doctor: `Dr. ${existing.doctor.user.firstName} ${existing.doctor.user.lastName}`, startAt: existing.startAt, checkedInAt }, reference, doctor: `Dr. ${existing.doctor.user.firstName} ${existing.doctor.user.lastName}`, startAt: existing.startAt, doctorUserId: existing.doctor.userId, patientName: `${existing.patient.firstName} ${existing.patient.lastName}` }).catch(() => undefined);
  res.json({ checkedIn: true, reference, receipt });
});

router.get('/appointments/:slotId/receipt', requireAuth, requireRole(Role.PATIENT, Role.FRONT_DESK, Role.MANAGER), async (req, res) => {
  const slotId = Array.isArray(req.params.slotId) ? req.params.slotId[0] : req.params.slotId;
  const receipt = await prisma.receipt.findUnique({ where: { slotId }, include: { slot: { include: { doctor: { include: { user: true, category: true } }, checkedInBy: { select: { firstName: true, lastName: true, role: true } } } }, patient: { select: { id: true, firstName: true, lastName: true, iin: true, phone: true } } } });
  if (!receipt) return res.status(404).json({ error: 'Receipt is not available until check-in succeeds.' });
  if (req.user!.role === Role.PATIENT && receipt.patientId !== req.user!.id) return res.status(403).json({ error: 'You can only view your own receipt.' });
  const { slot, patient } = receipt;
  const emailNotice=await prisma.notification.findFirst({where:{slotId,userId:receipt.patientId,type:'CHECKED_IN',channel:'email'},orderBy:{createdAt:'desc'},select:{status:true}});
  const place = visitPlaceSnapshot(slot.place,slot.doctor);
  const address = [place.clinicName, place.streetAddress, place.city].filter(Boolean).join(', ');
  res.json({ receipt: {
    slotId:slot.id,
    emailStatus: emailNotice?.status??'NOT_SENT',
    id: receipt.id,
    reference: receipt.reference,
    createdAt: receipt.createdAt,
    patientDisplayName: `${patient.firstName} ${patient.lastName}`,
    patientMaskedIin: patient.iin ? `${'•'.repeat(Math.max(0, patient.iin.length - 4))}${patient.iin.slice(-4)}` : null,
    doctor: `Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`,
    specialty: slot.doctor.category.name,
    consultationFee: slot.bookedAt?slot.consultationPriceKzt:slot.doctor.consultationFee,
    clinic: place.clinicName ?? null,
    address: address || null,
    office: place.officeNumber ?? place.office,
    visitPurpose: slot.visitPurpose,
    startAt: slot.startAt,
    endAt: slot.endAt,
    checkedInAt: slot.checkedInAt,
    checkedInBy: slot.checkedInBy ? (slot.checkedInBy.role === Role.PATIENT ? 'Self check-in' : `${slot.checkedInBy.firstName} ${slot.checkedInBy.lastName}`) : null,
    status: slot.status,
  } });
});

router.get('/notifications', requireAuth, async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, type: true, channel: true, status: true, subject: true, message: true, createdAt: true, deliveredAt: true, readAt: true, slotId: true } }),
    prisma.notification.count({ where: { userId: req.user!.id, readAt: null } }),
  ]);
  res.json({ notifications, unreadCount });
});

router.post('/notifications/:id/read',requireAuth,async(req,res)=>{
  const result=await prisma.notification.updateMany({where:{id:String(req.params.id),userId:req.user!.id,readAt:null},data:{readAt:new Date()}});
  res.json({updated:result.count});
});

router.post('/notifications/read-all', requireAuth, async (req, res) => {
  const result = await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
  res.json({ updated: result.count });
});

router.get('/front-desk/appointments', requireAuth, requireRole(Role.FRONT_DESK, Role.MANAGER), async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  // One clinic day (Asia/Almaty) at a time, today by default; a search looks across all dates instead.
  const requestedDay = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' }).format(new Date());
  const dayStart = new Date(`${requestedDay}T00:00:00+05:00`);
  if (Number.isNaN(dayStart.getTime())) return res.status(400).json({ error: 'Choose a valid date.' });
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60_000);
  const appointments = await prisma.scheduleSlot.findMany({
    where: {
      status: { in: [SlotStatus.BOOKED, SlotStatus.OCCUPIED] },
      ...(query ? {} : { startAt: { gte: dayStart, lt: dayEnd } }),
      ...(query ? { OR: [
        { id: { contains: query, mode: 'insensitive' } },
        { patient: { OR: [{ firstName: { contains: query, mode: 'insensitive' } }, { lastName: { contains: query, mode: 'insensitive' } }, { iin: query }] } },
      ] } : {}),
    },
    // Search: newest visits first, so the patient's current booking is on top. A day: in time order.
    orderBy: { startAt: query ? 'desc' : 'asc' },
    take: query ? 50 : 300,
    select: {
      id: true, startAt: true, endAt: true, status: true, visitPurpose: true, checkedInAt: true,
      patient: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      doctor: { select: { office: true, clinicName: true, user: { select: { firstName: true, lastName: true } }, category: { select: { name: true } } } },
    },
  });
  res.json({ appointments: appointments.map((slot) => ({ ...slot, reference: appointmentReference(slot.id), patient: slot.patient ? { id: slot.patient.id, name: `${slot.patient.firstName} ${slot.patient.lastName}`, email: slot.patient.email, phone: slot.patient.phone } : null, doctor: { name: `Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`, specialty: slot.doctor.category.name, office: slot.doctor.office ?? slot.doctor.clinicName } })) });
});

router.get('/front-desk/availability', requireAuth, requireRole(Role.FRONT_DESK, Role.MANAGER), async (req, res) => {
  const date = scheduleDateSchema.parse(typeof req.query.date === 'string' ? req.query.date : localDateAt(new Date(), 'Asia/Almaty'));
  // ?category=Cardiology&category=Neurology or ?category=Cardiology,Neurology
  const rawCategories = ([] as unknown[]).concat(req.query.category ?? []).flatMap((value) => typeof value === 'string' ? value.split(',') : []);
  const categories = Array.from(new Set(rawCategories.map((value) => value.trim()).filter(Boolean)));
  const q = typeof req.query.q === 'string' ? req.query.q.trim().replace(/^(?:dr\.?|doctor)\s+/i, '') : '';
  const bounds = clinicDateBounds(date);
  const now = new Date();
  const dayWindow = { status: SlotStatus.FREE, startAt: { gte: bounds.start, lt: bounds.end }, endAt: { gt: now } };
  // How many doctors have free time that day, per specialty (shown next to each option in the picker).
  const freeDoctors = await prisma.scheduleSlot.findMany({ where: dayWindow, distinct: ['doctorId'], select: { doctor: { select: { category: { select: { name: true } } } } } });
  const specialtyCounts: Record<string, number> = {};
  for (const row of freeDoctors ?? []) specialtyCounts[row.doctor.category.name] = (specialtyCounts[row.doctor.category.name] ?? 0) + 1;
  const slots = await prisma.scheduleSlot.findMany({
    where: {
      ...dayWindow,
      doctor: {
        verificationStatus:'APPROVED',
        ...(categories.length ? { category: { name: { in: categories } } } : {}),
        ...(q ? { user: { AND: q.split(/\s+/).map((term) => ({ OR: [{ firstName: { contains: term, mode: 'insensitive' as const } }, { lastName: { contains: term, mode: 'insensitive' as const } }] })) } } : {}),
      },
    },
    orderBy: { startAt: 'asc' },
    take: 2000,
    select: {
      id: true, startAt: true, endAt: true,
      doctor: { select: { id: true, office: true, officeNumber: true, clinicName: true, consultationFee: true, categoryId: true, category: { select: { name: true } }, user: { select: { firstName: true, lastName: true } } } },
    },
  });
  const byDoctor = new Map<string, { id: string; name: string; specialty: string; office: string | null; consultationFee: number|null; slots: Array<{ id: string; startAt: Date; endAt: Date }> }>();
  for (const slot of slots) {
    const doctor = slot.doctor;
    if (!byDoctor.has(doctor.id)) {
      byDoctor.set(doctor.id, { id: doctor.id, name: `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`, specialty: doctor.category.name, office: doctor.officeNumber ?? doctor.office ?? doctor.clinicName, consultationFee: doctor.consultationFee, slots: [] });
    }
    byDoctor.get(doctor.id)!.slots.push({ id: slot.id, startAt: slot.startAt, endAt: slot.endAt });
  }
  const walkInFees = await currentVisitFees(Array.from(new Map(slots.map((slot) => [slot.doctor.id, slot.doctor])).values()), new Date());
  for (const entry of byDoctor.values()) entry.consultationFee = walkInFees.get(entry.id) ?? entry.consultationFee;
  // Insertion order already follows the earliest free slot, so the soonest doctors come first.
  res.json({ date, specialtyCounts, doctors: Array.from(byDoctor.values()) });
});

router.get('/front-desk/patients/lookup', requireAuth, requireRole(Role.FRONT_DESK, Role.MANAGER), async (req, res) => {
  const { iin } = parsed(walkInLookupSchema, { iin: req.query.iin });
  const patient = await prisma.user.findUnique({ where: { iin }, select: { id: true, firstName: true, lastName: true, email: true, phone: true, iin: true, role: true } });
  if (!patient || patient.role !== Role.PATIENT) return res.status(404).json({ error: 'No patient was found for that IIN.' });
  res.json({ patient: { id: patient.id, firstName: patient.firstName, lastName: patient.lastName, email: patient.email, phone: patient.phone, iin: patient.iin } });
});

router.post('/front-desk/walk-ins', requireAuth, requireRole(Role.FRONT_DESK, Role.MANAGER), async (req, res) => {
  const input = parsed(walkInRegistrationSchema, req.body);
  const slot = await prisma.scheduleSlot.findFirst({ where: { id: input.slotId, doctorId: input.doctorId, doctor:{verificationStatus:'APPROVED'}, status: SlotStatus.FREE, endAt: { gt: new Date() } }, select: { id: true, startAt: true, endAt: true, doctor: { include: { user: { select: { firstName: true, lastName: true } } } } } });
  if (!slot) return res.status(409).json({ error: 'The selected slot is no longer available.' });
  const existing = await prisma.user.findUnique({ where: { iin: input.iin }, select: { id: true, role: true, email: true, firstName: true, lastName: true } });
  if (existing && existing.role !== Role.PATIENT) return res.status(409).json({ error: 'That IIN belongs to a non-patient account.' });
  if (!existing && !isValidIin(input.iin)) return res.status(400).json({ error: 'Enter a valid IIN.', details: [{ path: ['iin'], message: 'Enter a valid IIN.' }] });
  const result = await prisma.$transaction(async (tx) => {
    const patient = existing ?? await tx.user.create({ data: { firstName: input.firstName, lastName: input.lastName, iin: input.iin, email: input.email || `walkin-${randomToken()}@local.happypatient`, phone: input.phone || null, passwordHash: await hashPassword(randomToken()), role: Role.PATIENT }, select: { id: true, email: true, firstName: true, lastName: true } });
    const checkedInAt = new Date();
    const status = getWalkInSlotStatus(slot.startAt, checkedInAt) === 'occupied' ? SlotStatus.OCCUPIED : SlotStatus.BOOKED;
    const consultationType = consultationKey('in-person', await visitKindFor(patient.id,input.doctorId,tx));
    const snapshot = await bookingSnapshot(slot.doctor,consultationType,checkedInAt,tx);
    if (snapshot.consultationPriceKzt === null) throw Object.assign(new Error('A consultation price must be set before booking.'),{status:409});
    const updated = await tx.scheduleSlot.updateMany({ where: { id: slot.id, doctorId: input.doctorId, status: SlotStatus.FREE, endAt: { gt: checkedInAt } }, data: { status, patientId: patient.id, visitPurpose: input.visitPurpose, consultationType, ...snapshot, ...(status === SlotStatus.OCCUPIED ? { checkedInAt, checkedInById: req.user!.id } : {}) } });
    if (!updated.count) throw new WalkInConflict();
    const receipt = status === SlotStatus.OCCUPIED ? await tx.receipt.upsert({ where: { slotId: slot.id }, create: { slotId: slot.id, patientId: patient.id, reference: appointmentReference(slot.id) }, update: {} }) : undefined;
    return { patient, receipt, status, checkedInAt };
  }).catch((error: unknown) => { if (error instanceof WalkInConflict) return null; throw error; });
  if (!result) return res.status(409).json({ error: 'The selected slot was booked by someone else.' });
  const { patient, receipt, status, checkedInAt } = result;
  void recordAppointmentNotification({ slotId: slot.id, userId: patient.id, email: patient.email, event: status === SlotStatus.OCCUPIED ? 'CHECKED_IN' : 'BOOKED', occurrenceId: receipt?.id ?? checkedInAt.toISOString(), receipt: receipt ? { id: receipt.id, reference: receipt.reference, patientName: `${patient.firstName} ${patient.lastName}`, doctor: `Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`, startAt: slot.startAt, checkedInAt } : undefined, reference: appointmentReference(slot.id), doctor: `Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`, startAt: slot.startAt, endAt: slot.endAt, office: slot.doctor.office, doctorUserId: slot.doctor.userId, patientName: `${patient.firstName} ${patient.lastName} (walk-in)` }).catch(() => undefined);
  res.status(201).json({ patient: { id: patient.id, firstName: patient.firstName, lastName: patient.lastName }, slot: { id: slot.id, status }, reference: appointmentReference(slot.id), receipt });
});

router.patch('/doctors/me/schedule/:slotId', requireAuth, requireRole(Role.DOCTOR), requireApprovedDoctor, async (req, res) => {
  const input = parsed(slotUpdateSchema, req.body);
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, include:{user:{select:{firstName:true,lastName:true}}} });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  const slotId = Array.isArray(req.params.slotId) ? req.params.slotId[0] : req.params.slotId;
  const slot = await prisma.scheduleSlot.findFirst({ where: { id: slotId, doctorId: doctor.id }, select: { id: true, status: true, startAt: true, endAt: true, visitPurpose: true, updatedAt: true, place:true, patientId: true, checkedInAt: true, patient: { select: { email: true } } } });
  if (!slot) return res.status(404).json({ error: 'Schedule slot not found.' });
  if(slot.startAt<=new Date())return res.status(409).json({error:'Past or started appointments cannot be changed through availability controls.'});
  if (slot.checkedInAt || (slot.status === SlotStatus.OCCUPIED && slot.patientId)) {
    return res.status(409).json({ error: 'Checked-in appointments cannot be changed through manual availability controls.' });
  }
  if (input.status === SlotStatus.BOOKED && slot.status !== SlotStatus.BOOKED && slot.startAt <= new Date()) {
    return res.status(400).json({ error: 'Past schedule slots cannot be booked.' });
  }
  if (slot.status === SlotStatus.BOOKED && !(input.status === SlotStatus.FREE && input.releaseBooking)) {
    return res.status(409).json({ error: 'Booked appointments cannot be edited as open slots. Explicitly release the appointment first.' });
  }
  if (input.releaseBooking && slot.status !== SlotStatus.BOOKED) {
    return res.status(409).json({ error: 'Only a booked appointment can be released.' });
  }
  if (input.patientId) {
    const patient = await prisma.user.findUnique({ where: { id: input.patientId }, select: { role: true } });
    if (patient?.role !== Role.PATIENT) return res.status(400).json({ error: 'The selected patient account was not found.' });
  }
  const type=input.status===SlotStatus.BOOKED&&input.patientId?consultationKey('in-person',await visitKindFor(input.patientId,doctor.id)):null;
  const snapshot=type?await bookingSnapshot(doctor,type):clearBookingSnapshot;
  if(type&&snapshot.consultationPriceKzt===null)return res.status(409).json({error:'A consultation price must be set before booking.'});
  const updatedCount = await prisma.$transaction(async tx=>{
  const result = await tx.scheduleSlot.updateMany({
    where: { id: slot.id, doctorId: doctor.id, status: slot.status, ...(slot.status === SlotStatus.OCCUPIED ? { patientId: null, checkedInAt: null } : {}) },
    data: {
      status: input.status as SlotStatus,
      patientId: input.status === SlotStatus.BOOKED ? input.patientId : null,
      visitPurpose: input.status === SlotStatus.BOOKED ? input.visitPurpose : null,
      consultationType:type,...snapshot,
    },
  });
  if(result.count&&input.releaseBooking&&slot.patientId)await tx.cancelledAppointment.create({data:{slotId:slot.id,patientId:slot.patientId,doctorId:doctor.id,startAt:slot.startAt,endAt:slot.endAt,visitPurpose:slot.visitPurpose,place:slot.place??undefined,reason:input.cancellationReason??'No reason given',cancelledById:req.user!.id,cancelledByRole:Role.DOCTOR}});
  return result;
  });
  if (updatedCount.count === 0) {
    return res.status(409).json({ error: 'This slot changed while you were viewing it. Refresh the schedule and try again.' });
  }
  const updated = await prisma.scheduleSlot.findFirst({
    where: { id: slot.id, doctorId: doctor.id },
    include: { patient: { select: { id: true, firstName: true, lastName: true, email: true } } },
  });
  if (!updated) return res.status(404).json({ error: 'Schedule slot could not be reloaded after the update.' });
  if (input.releaseBooking && slot.patientId) {
    const doctorName = doctor.user ? `Dr. ${doctor.user.firstName} ${doctor.user.lastName}` : 'your doctor';
    const reason = input.cancellationReason ?? 'No reason given';
    void notifyUser({ userId: slot.patientId, email: slot.patient?.email, slotId: slot.id, type: 'APPOINTMENT_RELEASED', eventKey: `DOCTOR_CANCELLED:${slot.id}:${slot.patientId}:${slot.updatedAt?.toISOString() ?? slot.startAt.toISOString()}`, ...appointmentEmail('DOCTOR_CANCELLED', { doctor: doctorName, reference: appointmentReference(slot.id), slotId: slot.id, startAt: slot.startAt, endAt: slot.endAt, office: doctor.office, frontendUrl: config.FRONTEND_URL, reason }), message: `Your appointment ${appointmentReference(slot.id)} with ${doctorName} on ${formatAlmaty(slot.startAt)} was cancelled by the doctor. Reason: ${reason}. Please book another time.` });
  }
  res.json({ slot: updated });
});

router.delete('/doctors/me/schedule/:slotId',requireAuth,requireRole(Role.DOCTOR),requireApprovedDoctor,async(req,res)=>{
  const removed=await prisma.scheduleSlot.deleteMany({where:{id:String(req.params.slotId),doctor:{userId:req.user!.id},status:'FREE',patientId:null,checkedInAt:null,startAt:{gt:new Date()},medicalEntries:{none:{}},treatments:{none:{}},receipt:null,cancellations:{none:{}}}});
  if(!removed.count)return res.status(409).json({error:'Only your free future times without appointment history can be removed. Booked or historical visits are kept.'});
  res.status(204).end();
});
router.get('/doctors/me/schedule/:slotId', requireAuth, requireRole(Role.DOCTOR), async (req, res) => {
  const slotId = Array.isArray(req.params.slotId) ? req.params.slotId[0] : req.params.slotId;
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select: { id: true } });
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found.' });
  const slot = await prisma.scheduleSlot.findFirst({
    where: { id: slotId, doctorId: doctor.id },
    include: { patient: { select: { id: true, firstName: true, lastName: true, email: true } } },
  });
  if (!slot) return res.status(404).json({ error: 'Schedule slot not found.' });
  res.json({ slot });
});

router.get('/manager/users',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const q=typeof req.query.q==='string'?req.query.q.trim():'';
  const role=req.query.role==='PATIENT'||req.query.role==='DOCTOR'?req.query.role:undefined;
  const users=await prisma.user.findMany({where:{role:role??{in:[Role.PATIENT,Role.DOCTOR]},...(q?{OR:[{firstName:{contains:q,mode:'insensitive'}},{lastName:{contains:q,mode:'insensitive'}},{email:{contains:q,mode:'insensitive'}},{phone:{contains:q}}]}:{})},select:{id:true,email:true,firstName:true,lastName:true,phone:true,role:true,createdAt:true,iin:true,doctor:{select:{verificationStatus:true,category:{select:{name:true}},city:true,clinicName:true,streetAddress:true,office:true}}},orderBy:[{lastName:'asc'},{id:'asc'}]});
  res.json({users:users.map(({iin,...user})=>({...user,maskedIin:iin?'•'.repeat(8)+iin.slice(-4):null}))});
});

router.get('/manager/metrics', requireAuth, requireRole(Role.MANAGER), async (_req, res) => {
  const [totalUsers, patients, doctors, managers, appointments,pendingReviews] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: Role.PATIENT } }),
    prisma.user.count({ where: { role: Role.DOCTOR } }),
    prisma.user.count({ where: { role: Role.MANAGER } }),
    prisma.scheduleSlot.count({where:{status:'BOOKED',patientId:{not:null},startAt:{gte:new Date()}}}),
    prisma.doctor.count({where:{verificationStatus:'PENDING'}}),
  ]);

  res.json({
    totalUsers,
    patients,
    doctors,
    managers,
    appointments,
    pendingReviews,
    recentUsers: await prisma.user.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: { id: true, firstName: true, lastName: true, email: true, role: true, createdAt: true },
    }),
  });
});

router.get('/manager/doctors', requireAuth, requireRole(Role.MANAGER), async (_req, res) => {
  const doctors = await prisma.doctor.findMany({
    include: {
      application: { select: { documentName: true, documentType: true, documentSize: true, submittedAt: true, reviewedAt: true, rejectionReason: true, version: true } },
      user: { select: { id: true, firstName: true, lastName: true, email: true, createdAt: true } },
      category: true,
      location: { select: { id: true, name: true } },
      scheduleSlots: { take: 5, orderBy: { startAt: 'asc' }, select: { startAt: true, endAt: true, status: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    doctors: doctors.map((doctor) => ({
      id: doctor.id,
      userId: doctor.userId,
      name: `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`,
      email: doctor.user.email,
      specialty: doctor.category.name,
      office: doctor.office,
      locationId: doctor.locationId,
      location: doctor.location,
      status: doctor.verificationStatus,
      application: doctor.application,
      createdAt: doctor.createdAt,
      scheduleSlots: doctor.scheduleSlots,
    })),
  });
});

router.patch('/manager/doctors/:id/location',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const parsedLocation=z.object({locationId:z.string().nullable()}).safeParse(req.body);if(!parsedLocation.success)return res.status(400).json({error:'Choose a valid office location.'});
  const doctorId=String(req.params.id);const doctor=await prisma.doctor.findUnique({where:{id:doctorId},select:{id:true,locationId:true}});if(!doctor)return res.status(404).json({error:'Doctor not found.'});
  const location=parsedLocation.data.locationId?await activeOffice(parsedLocation.data.locationId):null;
  if(parsedLocation.data.locationId&&!location)return res.status(400).json({error:'Choose an active office under an active floor, clinic and city.'});
  const updated=await prisma.$transaction(async tx=>{const saved=await tx.doctor.update({where:{id:doctorId},data:doctorPlaceFields(location),include:{location:true}});await tx.referenceDataAudit.create({data:{actorId:req.user!.id,entity:'doctor-office',entityId:doctorId,action:'assigned',oldValue:{locationId:doctor.locationId},newValue:{locationId:location?.id??null}}});return saved;});
  res.json({doctor:updated});
});

router.get('/manager/appointments', requireAuth, requireRole(Role.MANAGER), async (req, res) => {
  const from=typeof req.query.from==='string'?clinicDateBounds(scheduleDateSchema.parse(req.query.from)).start:undefined;
  const to=typeof req.query.to==='string'?clinicDateBounds(scheduleDateSchema.parse(req.query.to)).end:undefined;
  if(from&&to&&from>=to)return res.status(400).json({error:'Choose an end date on or after the start date.'});
  const doctorId=typeof req.query.doctorId==='string'?req.query.doctorId:undefined;
  const status=req.query.status==='BOOKED'||req.query.status==='OCCUPIED'?req.query.status:undefined;
  const appointments = await prisma.scheduleSlot.findMany({
    where: {status:status??{in:['BOOKED','OCCUPIED']},patientId:{not:null},...(doctorId?{doctorId}:{}),...(from||to?{startAt:{...(from?{gte:from}:{}),...(to?{lt:to}:{})}}:{})},
    orderBy: { startAt: 'asc' },
    // Enough for the admin list to search and sort on the client.
    include: {
      doctor: { include: { user: { select: { firstName: true, lastName: true } }, category: true } },
      patient: { select: { firstName: true, lastName: true, email: true } },
    },
  });

  res.json({ appointments: appointments.map((slot) => ({
    id: slot.id,
    reference:appointmentReference(slot.id),doctorId:slot.doctorId,endAt:slot.endAt,location:[visitPlaceSnapshot(slot.place,slot.doctor).city,visitPlaceSnapshot(slot.place,slot.doctor).clinicName,visitPlaceSnapshot(slot.place,slot.doctor).streetAddress,visitPlaceSnapshot(slot.place,slot.doctor).office].filter(Boolean).join(', ')||'Not set',checkedInAt:slot.checkedInAt,
    patient: slot.patient ? `${slot.patient.firstName} ${slot.patient.lastName}` : 'Unknown patient',
    doctor: `Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`,
    specialty: slot.doctor.category.name,
    date: slot.startAt,
    // Same wording as the doctor and patient screens.
    status: slot.status === 'OCCUPIED' ? 'Checked in' : 'Booked',
    purpose: slot.visitPurpose,
  })) });
});

const pricingInput = z.object({
  kind:z.enum(['visit','treatment']), amountKzt:z.number().int().min(0),
  ratePerHourKzt:z.number().int().min(0).nullable().optional(), freeMinutes:z.number().int().min(0).default(0),
  rounding:z.enum(['per_started_hour','per_minute']).default('per_started_hour'), dailyCapKzt:z.number().int().min(0).nullable().optional(),
  doctorId:z.string().nullable().optional(), categoryId:z.string().nullable().optional(),
  consultationType:z.string().trim().refine(value=>value===''||RULE_CONSULTATION_TYPES.includes(value),'Choose a consultation type from the list.').transform(value=>value||null).nullable().optional(), serviceCode:z.string().trim().max(80).nullable().optional(),
  serviceName:z.string().trim().max(120).nullable().optional(), officeId:z.string().nullable().optional(),
  effectiveFrom:z.coerce.date(), effectiveTo:z.coerce.date().nullable().optional(),
});
router.get('/manager/pricing',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const kind=typeof req.query.kind==='string'?req.query.kind:undefined;
  const active=typeof req.query.active==='string'?req.query.active:undefined;
  const rules=await prisma.pricingRule.findMany({where:{kind:kind&&['visit','treatment'].includes(kind)?kind as 'visit'|'treatment':{in:['visit','treatment']},...(active==='true'?{active:true}:active==='false'?{active:false}:{})},include:{category:{select:{name:true}},office:{select:{name:true}},createdBy:{select:{firstName:true,lastName:true}},audits:{orderBy:{createdAt:'desc'},take:10,include:{actor:{select:{firstName:true,lastName:true}}}}},orderBy:[{kind:'asc'},{effectiveFrom:'desc'}]});
  res.json({rules});
});
router.post('/manager/pricing',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const parsedInput=pricingInput.safeParse(req.body);if(!parsedInput.success)return res.status(400).json({error:'Pricing values are invalid.'});
  const input=parsedInput.data;if(input.effectiveTo&&input.effectiveTo<=input.effectiveFrom)return res.status(400).json({error:'End date must follow start date.'});
  if(input.kind==='treatment'&&(!input.serviceName||!input.serviceCode))return res.status(400).json({error:'Enter a treatment name and service code.'});
  const scope={kind:input.kind,doctorId:input.doctorId??null,categoryId:input.categoryId??null,consultationType:input.consultationType??null,serviceCode:input.serviceCode??null,officeId:input.officeId??null};
  const collision=await prisma.pricingRule.findFirst({where:{...scope,active:true,effectiveFrom:{lt:input.effectiveTo??new Date('9999-12-31')},OR:[{effectiveTo:null},{effectiveTo:{gt:input.effectiveFrom}}]}});
  if(collision)return res.status(409).json({error:'An active rule already overlaps this scope and date range.'});
  const rule=await prisma.pricingRule.create({data:{...input,...scope,createdById:req.user!.id}});
  await prisma.pricingRuleAudit.create({data:{ruleId:rule.id,actorId:req.user!.id,action:'created',newValue:rule as unknown as Prisma.InputJsonValue}});
  res.status(201).json({rule});
});
router.patch('/manager/pricing/:id',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const id=String(req.params.id);const old=await prisma.pricingRule.findUnique({where:{id}});if(!old||old.kind==='parking')return res.status(404).json({error:'Pricing rule not found.'});
  if(req.body?.active===false){const effectiveTo=old.effectiveFrom>new Date()?old.effectiveFrom:new Date();const [rule]=await prisma.$transaction([prisma.pricingRule.update({where:{id},data:{active:false,effectiveTo}}),prisma.pricingRuleAudit.create({data:{ruleId:id,actorId:req.user!.id,action:'deactivated',oldValue:old as unknown as Prisma.InputJsonValue,newValue:{active:false,effectiveTo:effectiveTo.toISOString()}}})]);return res.json({rule});}
  const parsedInput=pricingInput.safeParse({...old,...req.body});if(!parsedInput.success)return res.status(400).json({error:'Pricing values are invalid.'});
  const input=parsedInput.data;if(input.effectiveTo&&input.effectiveTo<=input.effectiveFrom)return res.status(400).json({error:'End date must follow start date.'});
  if(input.effectiveFrom<=old.effectiveFrom)return res.status(400).json({error:'A new version must start after the existing version.'});
  const scope={kind:input.kind,doctorId:input.doctorId??null,categoryId:input.categoryId??null,consultationType:input.consultationType??null,serviceCode:input.serviceCode??null,officeId:input.officeId??null};
  const collision=await prisma.pricingRule.findFirst({where:{...scope,id:{not:id},active:true,effectiveFrom:{lt:input.effectiveTo??new Date('9999-12-31')},OR:[{effectiveTo:null},{effectiveTo:{gt:input.effectiveFrom}}]}});
  if(collision)return res.status(409).json({error:'An active rule already overlaps this scope and date range.'});
  const version=await prisma.$transaction(async tx=>{const rule=await tx.pricingRule.create({data:{kind:input.kind,doctorId:input.doctorId??null,categoryId:input.categoryId??null,consultationType:input.consultationType??null,serviceCode:input.serviceCode??null,officeId:input.officeId??null,serviceName:input.serviceName??null,scopeKey:old.scopeKey,amountKzt:input.amountKzt,ratePerHourKzt:input.ratePerHourKzt??null,freeMinutes:input.freeMinutes,rounding:input.rounding,dailyCapKzt:input.dailyCapKzt??null,effectiveFrom:input.effectiveFrom,effectiveTo:input.effectiveTo??null,createdById:req.user!.id,versionOfId:id}});await tx.pricingRule.update({where:{id},data:{effectiveTo:input.effectiveFrom}});await tx.pricingRuleAudit.create({data:{ruleId:rule.id,actorId:req.user!.id,action:'versioned',oldValue:old as unknown as Prisma.InputJsonValue,newValue:rule as unknown as Prisma.InputJsonValue}});return rule;});
  res.status(201).json({rule:version});
});
/** Consultation price for every visit in a patient's list, using three queries in total. */
/** Follow-up when the patient already had a checked-in visit with this doctor; otherwise a first visit. */
export async function visitKindFor(patientId: string, doctorId: string, db: Pick<typeof prisma, 'scheduleSlot'> = prisma): Promise<VisitKind> {
  const earlier = await db.scheduleSlot.count({ where: { patientId, doctorId, status: SlotStatus.OCCUPIED, startAt: { lt: new Date() } } });
  return earlier ? 'follow-up' : 'first';
}
/** What this patient would pay with this doctor now, in person and online; the visit kind follows their history. */
export async function patientConsultationPrices(patientId: string, doctor: { id: string; categoryId: string; consultationFee: number|null }) {
  const now = new Date();
  const visitKind = await visitKindFor(patientId, doctor.id);
  const rules = ((await prisma.pricingRule.findMany({ where: { kind: 'visit', active: true, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }] } })) ?? []) as PricingRule[];
  const priceFor = (channel: ConsultationChannel) => { const rule = resolvePricingRule(rules, 'visit', now, doctor.id, doctor.categoryId, consultationKey(channel, visitKind)); return calculateVisitCost(doctor.consultationFee, rule ? { id: rule.id, amountKzt: rule.amountKzt } : undefined).consultationKzt; };
  return { visitKind, prices: { 'in-person': priceFor('in-person'), online: priceFor('online') } };
}
router.get('/doctors/:doctorId/consultation-prices', requireAuth, requireRole(Role.PATIENT), async (req, res) => {
  const doctor = await prisma.doctor.findUnique({ where: { id: String(req.params.doctorId),verificationStatus:'APPROVED' }, select: { id: true, categoryId: true, consultationFee: true } });
  if (!doctor) return res.status(404).json({ error: 'Doctor not found.' });
  res.json(await patientConsultationPrices(req.user!.id, doctor));
});

/** Visit price for a booking made at `at`, per doctor: the most specific active visit rule, else the doctor's fee. One query. */
export async function currentVisitFees(doctors:Array<{id:string;categoryId:string;consultationFee:number|null}>,at:Date){
  const fees=new Map<string,number|null>();
  if(!doctors.length)return fees;
  const rules=(await prisma.pricingRule.findMany({where:{kind:'visit',effectiveFrom:{lte:at},OR:[{effectiveTo:null},{effectiveTo:{gt:at}}]}}))??[];
  for(const doctor of doctors){
    // Search shows the price of a first in-person visit; the booking screen shows the patient's exact price.
    const rule=resolvePricingRule(rules as PricingRule[],'visit',at,doctor.id,doctor.categoryId,consultationKey('in-person','first'));
    fees.set(doctor.id,calculateVisitCost(doctor.consultationFee,rule?{id:rule.id,amountKzt:rule.amountKzt}:undefined).consultationKzt);
  }
  return fees;
}
async function listPrices(slots:Array<{id:string;doctorId:string;updatedAt:Date;bookedAt?:Date|null;consultationPriceKzt?:number|null;consultationRuleId?:string|null;consultationType?:string|null;doctor:{consultationFee:number|null;categoryId:string}}>,userId:string){
  const prices=new Map<string,number|null>();
  if(!slots.length)return prices;
  const [bookings,rules,treatmentTotals]=await Promise.all([
    prisma.notification.findMany({where:{slotId:{in:slots.map(slot=>slot.id)},userId,type:'BOOKED'},orderBy:{createdAt:'desc'},select:{slotId:true,createdAt:true}}),
    prisma.pricingRule.findMany({where:{kind:'visit'}}),
    prisma.visitTreatment.groupBy({by:['slotId'],where:{slotId:{in:slots.map(slot=>slot.id)}},_sum:{amountKzt:true}}),
  ]);
  const treatmentsBySlot=new Map((treatmentTotals??[]).map(row=>[row.slotId,row._sum.amountKzt??0]));
  const bookedAtBySlot=new Map<string,Date>();
  // Newest first, so the first row seen for a slot is its latest booking.
  for(const row of bookings??[])if(row.slotId&&!bookedAtBySlot.has(row.slotId))bookedAtBySlot.set(row.slotId,row.createdAt);
  for(const slot of slots){
    const bookedAt=slot.bookedAt??bookedAtBySlot.get(slot.id)??slot.updatedAt;
    const visit=bookedAt?resolvePricingRule((rules??[]) as PricingRule[],'visit',bookedAt,slot.doctorId,slot.doctor.categoryId,slot.consultationType??consultationKey('in-person','first')):undefined;
    // The card shows what the visit costs in total: consultation plus any treatments recorded on it.
    const fee=slot.bookedAt?slot.consultationPriceKzt??null:calculateVisitCost(slot.doctor.consultationFee,visit).consultationKzt;
    prices.set(slot.id,fee===null?null:fee+(treatmentsBySlot.get(slot.id)??0));
  }
  return prices;
}
/** Price of a booked visit with the rules in force when it was booked; shared by the list and the breakdown. */
async function visitCostFor(slot:{id:string;doctorId:string;startAt:Date;endAt:Date;updatedAt:Date;bookedAt?:Date|null;consultationPriceKzt?:number|null;consultationRuleId?:string|null;consultationType?:string|null;doctor:{consultationFee:number|null;categoryId:string;locationId:string|null}},userId:string){
  const bookingEvent=await prisma.notification.findFirst({where:{slotId:slot.id,userId,type:'BOOKED'},orderBy:{createdAt:'desc'},select:{createdAt:true}});
  const bookedAt=slot.bookedAt??bookingEvent?.createdAt??slot.updatedAt;
  // The existing BOOKED notification timestamps the booking event; updatedAt is the fallback if that delivery row is absent.
  const rules=await prisma.pricingRule.findMany({where:{kind:'visit',effectiveFrom:{lte:bookedAt},OR:[{effectiveTo:null},{effectiveTo:{gt:bookedAt}}]}});
  const consultationType=slot.consultationType??consultationKey('in-person','first');
  const visit=resolvePricingRule(rules as PricingRule[],'visit',bookedAt,slot.doctorId,slot.doctor.categoryId,consultationType);
  const treatments=(await prisma.visitTreatment.findMany({where:{slotId:slot.id},orderBy:{createdAt:'asc'},select:{serviceName:true,amountKzt:true,ruleId:true,quantity:true,unitPriceKzt:true}}))??[];
  const cost=calculateVisitCost(slot.bookedAt?slot.consultationPriceKzt??null:slot.doctor.consultationFee,slot.bookedAt?(slot.consultationRuleId&&slot.consultationPriceKzt!==null?{id:slot.consultationRuleId,amountKzt:slot.consultationPriceKzt!}:undefined):visit,treatments.map(item=>({label:`${item.serviceName} · ${item.quantity??1} × ${item.unitPriceKzt??item.amountKzt} KZT`,amountKzt:item.amountKzt,...(item.ruleId?{ruleId:item.ruleId}:{})})));
  return {...cost,bookedAt,consultationType};
}
router.get('/me/appointments/:slotId/cost',requireAuth,requireRole(Role.PATIENT),async(req,res)=>{
  const slot=await prisma.scheduleSlot.findFirst({where:{id:String(req.params.slotId),patientId:req.user!.id},include:{doctor:{select:{consultationFee:true,categoryId:true,locationId:true}}}});
  if(!slot)return res.status(404).json({error:'Visit not found.'});
  res.json(await visitCostFor(slot,req.user!.id));
});
/** When the visit was booked: the patient's BOOKED notification, else the slot's last change. Prices are fixed at this time. */
async function bookedAtFor(slot:{id:string;patientId:string|null;updatedAt:Date;bookedAt?:Date|null}){
  if(slot.bookedAt)return slot.bookedAt;
  const event=slot.patientId?await prisma.notification.findFirst({where:{slotId:slot.id,userId:slot.patientId,type:'BOOKED'},orderBy:{createdAt:'desc'},select:{createdAt:true}}):null;
  return event?.createdAt??slot.updatedAt;
}
/** The doctor's own checked-in visit; editable while notes are (from the start until 24 hours after it ended). */
async function doctorVisit(slotId:string,doctorUserId:string){
  const slot=await prisma.scheduleSlot.findFirst({where:{id:slotId,doctor:{userId:doctorUserId}},select:{id:true,status:true,patientId:true,startAt:true,endAt:true,updatedAt:true,bookedAt:true,doctorId:true,doctor:{select:{categoryId:true}}}});
  if(!slot)return null;
  const now=Date.now();
  const editable=slot.status==='OCCUPIED'&&Boolean(slot.patientId)&&slot.startAt.getTime()<=now&&slot.endAt.getTime()>=now-NOTE_WINDOW_MS;
  return {slot,editable};
}
/** Treatments the clinic prices for this visit: one per service, the most specific active rule in force when it was booked. */
async function treatmentChoices(slot:{doctorId:string;doctor:{categoryId:string}},bookedAt:Date){
  const rules=((await prisma.pricingRule.findMany({where:{kind:'treatment',active:true,effectiveFrom:{lte:bookedAt},OR:[{effectiveTo:null},{effectiveTo:{gt:bookedAt}}]}}))??[]) as Array<PricingRule&{serviceName:string|null}>;
  const byService=new Map<string,typeof rules>();
  for(const rule of rules){const key=(rule.serviceCode||rule.serviceName||'').trim().toLowerCase();if(key)byService.set(key,[...(byService.get(key)??[]),rule]);}
  // scope tells the doctor whether a treatment is priced for their specialty (or them) or for every doctor; theirs come first.
  const choices:Array<{key:string;code:string|null;name:string;amountKzt:number;ruleId:string;scope:'doctor'|'specialty'|'general'}>=[];
  for(const [key,group] of byService){const rule=resolvePricingRule(group,'treatment',bookedAt,slot.doctorId,slot.doctor.categoryId);if(rule)choices.push({key,code:rule.serviceCode??null,name:(rule as {serviceName?:string|null}).serviceName||rule.serviceCode||key,amountKzt:rule.amountKzt,ruleId:rule.id,scope:rule.doctorId?'doctor':rule.categoryId?'specialty':'general'});}
  const rank={doctor:0,specialty:0,general:1};
  return choices.sort((a,b)=>rank[a.scope]-rank[b.scope]||a.name.localeCompare(b.name));
}
const treatmentView=(item:{id:string;serviceCode:string|null;serviceName:string;amountKzt:number;quantity?:number;unitPriceKzt?:number|null;createdAt:Date})=>({id:item.id,code:item.serviceCode,name:item.serviceName,amountKzt:item.amountKzt,quantity:item.quantity??1,unitPriceKzt:item.unitPriceKzt??item.amountKzt,createdAt:item.createdAt});
router.get('/doctors/me/visits/:slotId/treatments',requireAuth,requireRole(Role.DOCTOR),async(req,res)=>{
  const visit=await doctorVisit(String(req.params.slotId),req.user!.id);
  if(!visit)return res.status(404).json({error:'Visit not found.'});
  const [added,available]=await Promise.all([
    prisma.visitTreatment.findMany({where:{slotId:visit.slot.id},orderBy:{createdAt:'asc'}}),
    visit.editable?bookedAtFor(visit.slot).then(at=>treatmentChoices(visit.slot,at)):Promise.resolve([]),
  ]);
  res.json({editable:visit.editable,available,added:(added??[]).map(treatmentView)});
});
router.post('/doctors/me/visits/:slotId/treatments',requireAuth,requireRole(Role.DOCTOR),requireApprovedDoctor, async(req,res)=>{
  const input=z.object({key:z.string().trim().min(1).max(120),quantity:z.number().int().min(1).max(30).default(1)}).safeParse(req.body);
  if(!input.success)return res.status(400).json({error:'Choose a treatment from the list.'});
  const visit=await doctorVisit(String(req.params.slotId),req.user!.id);
  if(!visit)return res.status(404).json({error:'Visit not found.'});
  if(!visit.editable)return res.status(409).json({error:'Treatments can be added to a checked-in visit until 24 hours after it ended.'});
  const choice=(await treatmentChoices(visit.slot,await bookedAtFor(visit.slot))).find(item=>item.key===input.data.key.toLowerCase());
  if(!choice)return res.status(400).json({error:'This treatment has no price for this visit.'});
  if(await prisma.visitTreatment.count({where:{slotId:visit.slot.id}})>=30)return res.status(400).json({error:'A visit can have up to 30 treatments.'});
  const created=await prisma.visitTreatment.create({data:{slotId:visit.slot.id,serviceCode:choice.code,serviceName:choice.name.slice(0,120),amountKzt:choice.amountKzt*input.data.quantity,quantity:input.data.quantity,unitPriceKzt:choice.amountKzt,ruleId:choice.ruleId,addedById:req.user!.id}});
  res.status(201).json({treatment:treatmentView(created)});
});
router.delete('/doctors/me/visits/:slotId/treatments/:treatmentId',requireAuth,requireRole(Role.DOCTOR),requireApprovedDoctor, async(req,res)=>{
  const visit=await doctorVisit(String(req.params.slotId),req.user!.id);
  if(!visit)return res.status(404).json({error:'Visit not found.'});
  if(!visit.editable)return res.status(409).json({error:'Treatments can be changed until 24 hours after the visit ended.'});
  const removed=await prisma.visitTreatment.deleteMany({where:{id:String(req.params.treatmentId),slotId:visit.slot.id}});
  if(!removed.count)return res.status(404).json({error:'Treatment not found.'});
  res.status(204).end();
});
router.post('/internal/jobs',rateLimit({windowMs:60_000,max:10}),async(req,res)=>{
  const secret=config.JOBS_SECRET;const supplied=req.header('authorization')?.replace(/^Bearer /,'')??'';
  if(!secret||Buffer.byteLength(secret)!==Buffer.byteLength(supplied)||!timingSafeEqual(Buffer.from(secret),Buffer.from(supplied)))return res.status(401).json({error:'Unauthorized'});
  const released=await releaseUnattendedSlots();const reminders=await sendUpcomingReminders();const emails=await retryPendingEmails();
  res.json({released:released.count,reminders:reminders.count,emails:emails.count});
});
router.get('/time', (_req, res) => res.set('Cache-Control', 'no-store').json(clockState()));
const clockChangeSchema = z.union([
  z.object({ offsetMinutes: z.number().min(-MAX_CLOCK_OFFSET_MS / 60_000).max(MAX_CLOCK_OFFSET_MS / 60_000) }).strict(),
  z.object({ at: z.string().datetime({ offset: true }) }).strict(),
]);
let changingClock = false;
router.post('/manager/time', requireAuth, requireRole(Role.MANAGER), async (req, res) => {
  if (!timeControlEnabled()) return res.status(403).json({ error: 'Time control is turned off on this server (TIME_CONTROL=off).' });
  const input = parsed(clockChangeSchema, req.body);
  const offset = 'offsetMinutes' in input ? input.offsetMinutes * 60_000 : Date.parse(input.at) - realNow();
  if (!Number.isFinite(offset) || Math.abs(offset) > MAX_CLOCK_OFFSET_MS) return res.status(400).json({ error: 'Choose a time within 366 days of real time.' });
  if (changingClock) return res.status(409).json({ error: 'Another time change is still running. Please try again shortly.' });
  changingClock = true;
  try {
    setClockOffset(offset);
    const now = new Date(realNow() + clockOffsetMs());
    const warnings: string[] = [];
    let released: number | null = null;
    let reminders: number | null = null;
    // Status changes already made by jobs are never undone by resetting the clock.
    try { released = (await releaseUnattendedSlots(now)).count; }
    catch { warnings.push('Time changed, but missed-visit processing could not be confirmed.'); }
    try { reminders = (await sendUpcomingReminders(now)).count; }
    catch { warnings.push('Time changed, but reminder processing could not be confirmed.'); }
    try { await retryPendingEmails(now); }
    catch { warnings.push('Time changed, but pending email retries could not be completed.'); }
    return res.set('Cache-Control', 'no-store').json({ ...clockState(), released, reminders, warnings });
  } finally { changingClock = false; }
});
router.get('/manager/statistics',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const from=typeof req.query.from==='string'?new Date(req.query.from):new Date(Date.now()-7*86_400_000);
  const to=typeof req.query.to==='string'?new Date(req.query.to):new Date();
  if(!Number.isFinite(from.getTime())||!Number.isFinite(to.getTime())||from>=to)return res.status(400).json({error:'Invalid date range.'});
  const period=typeof req.query.period==='string'?req.query.period:'day';if(!['day','week','month'].includes(period))return res.status(400).json({error:'Invalid report period.'});res.json(await getAdminStatistics(from,to,period as 'day'|'week'|'month'));
});
router.get('/manager/reference/categories',requireAuth,requireRole(Role.MANAGER),async(_req,res)=>res.json({categories:await prisma.category.findMany({include:{_count:{select:{doctors:true}}},orderBy:{name:'asc'}})}));
router.get('/manager/reference/locations',requireAuth,requireRole(Role.MANAGER),async(_req,res)=>{
  const [locations,doctors]=await Promise.all([
    prisma.location.findMany({orderBy:[{name:'asc'}]}),
    prisma.doctor.findMany({where:{locationId:{not:null}},select:{locationId:true,_count:{select:{scheduleSlots:true}}}}),
  ]);
  // Doctors and their slots are counted at the office and added up for every level above it.
  const byId=new Map(locations.map(item=>[item.id,item]));
  const usage=new Map<string,{doctors:number;slots:number}>();
  for(const doctor of doctors){
    for(let node=byId.get(doctor.locationId!);node;node=node.parentId?byId.get(node.parentId):undefined){
      const current=usage.get(node.id)??{doctors:0,slots:0};
      usage.set(node.id,{doctors:current.doctors+1,slots:current.slots+doctor._count.scheduleSlots});
    }
  }
  res.json({locations:locations.map(location=>({...location,usage:usage.get(location.id)??{doctors:0,slots:0}}))});
});
router.get('/manager/reference/audit',requireAuth,requireRole(Role.MANAGER),async(_req,res)=>{
  const audits=await prisma.referenceDataAudit.findMany({orderBy:{createdAt:'desc'},take:50,include:{actor:{select:{firstName:true,lastName:true}}}});
  res.json({audits});
});
router.post('/manager/reference/locations',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const parsedInput=z.object({name:z.string().trim().min(1).max(120),kind:z.enum(LOCATION_LEVELS as [LocationKind,...LocationKind[]]),parentId:z.string().nullable().optional()}).safeParse(req.body);
  if(!parsedInput.success)return res.status(400).json({error:'Location values are invalid.'});
  const input=parsedInput.data;
  const expected=PARENT_KIND[input.kind];
  if((!expected&&input.parentId)||(expected&&!input.parentId))return res.status(400).json({error:'A city has no parent; a clinic sits in a city, a floor in a clinic and an office on a floor.'});
  if(input.parentId){const parent=await prisma.location.findUnique({where:{id:input.parentId}});if(!parent||parent.kind!==expected||!parent.active)return res.status(400).json({error:'Choose an active parent of the correct type.'});}
  const duplicate=await prisma.location.findFirst({where:{parentId:input.parentId??null,name:{equals:input.name,mode:'insensitive'}}});
  if(duplicate)return res.status(409).json({error:'A location with this name already exists under that parent.'});
  const location=await prisma.$transaction(async tx=>{const created=await tx.location.create({data:{...input,parentId:input.parentId??null}});await tx.referenceDataAudit.create({data:{actorId:req.user!.id,entity:'location',entityId:created.id,action:'created',newValue:{name:created.name,kind:created.kind,parentId:created.parentId}}});return created;});
  res.status(201).json({location});
});
router.patch('/manager/reference/locations/:id',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  // Locations are renamed or (de)activated in place; moving one to another parent is not offered.
  const parsedInput=z.object({name:z.string().trim().min(1).max(120).optional(),active:z.boolean().optional()}).strict().safeParse(req.body);
  if(!parsedInput.success)return res.status(400).json({error:'Location values are invalid.'});
  const input=parsedInput.data;const id=String(req.params.id);
  const old=await prisma.location.findUnique({where:{id}});
  if(!old)return res.status(404).json({error:'Location not found.'});
  if(input.name!==undefined){const duplicate=await prisma.location.findFirst({where:{id:{not:id},parentId:old.parentId,name:{equals:input.name,mode:'insensitive'}}});if(duplicate)return res.status(409).json({error:'A location with this name already exists under that parent.'});}
  if(input.active===false){const children=await prisma.location.count({where:{parentId:id,active:true}});if(children>0)return res.status(409).json({error:'Deactivate active child locations first.'});}
  if(input.active===true&&old.parentId){const parent=await prisma.location.findUnique({where:{id:old.parentId},select:{active:true}});if(!parent?.active)return res.status(409).json({error:'Reactivate the parent location first.'});}
  const location=await prisma.$transaction(async tx=>{
    const updated=await tx.location.update({where:{id},data:{...(input.name!==undefined?{name:input.name}:{}),...(input.active!==undefined?{active:input.active}:{})}});
    // A renamed city, clinic or office changes the place doctors show to patients: copy the new names onto them.
    if(input.name!==undefined&&input.name!==old.name){
      if(old.kind==='city')await tx.doctor.updateMany({where:{locationId:null,city:old.name},data:{city:input.name}});
      const byId=await loadLocations(tx);
      for(const officeId of officesUnder(byId,id)){
        const path=officePath(byId,officeId);
        if(path)await tx.doctor.updateMany({where:{locationId:officeId},data:{office:path.office.name,officeNumber:path.office.name,clinicName:path.clinic.name,city:path.city.name}});
      }
    }
    const action=input.active!==undefined&&input.active!==old.active?(input.active?'reactivated':'deactivated'):input.name!==undefined?'renamed':'updated';
    await tx.referenceDataAudit.create({data:{actorId:req.user!.id,entity:'location',entityId:id,action,oldValue:{name:old.name,active:old.active},newValue:{name:updated.name,active:updated.active}}});
    return updated;
  });
  res.json({location});
});
router.post('/manager/reference/categories',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const parsedInput=z.object({name:z.string().trim().min(2).max(80)}).safeParse(req.body);
  if(!parsedInput.success)return res.status(400).json({error:'Category name is invalid.'});
  const name=parsedInput.data.name;
  const duplicate=await prisma.category.findFirst({where:{name:{equals:name,mode:'insensitive'}}});
  if(duplicate)return res.status(409).json({error:'A category with this name already exists.'});
  const category=await prisma.$transaction(async tx=>{const created=await tx.category.create({data:{name}});await tx.referenceDataAudit.create({data:{actorId:req.user!.id,entity:'category',entityId:created.id,action:'created',newValue:{name:created.name,active:created.active}}});return created;});
  res.status(201).json({category});
});
router.patch('/manager/reference/categories/:id',requireAuth,requireRole(Role.MANAGER),async(req,res)=>{
  const parsedInput=z.object({name:z.string().trim().min(2).max(80).optional(),active:z.boolean().optional()}).safeParse(req.body);
  if(!parsedInput.success)return res.status(400).json({error:'Category values are invalid.'});
  const input=parsedInput.data;const id=String(req.params.id);
  const old=await prisma.category.findUnique({where:{id}});if(!old)return res.status(404).json({error:'Category not found.'});
  if(input.name!==undefined){const duplicate=await prisma.category.findFirst({where:{id:{not:id},name:{equals:input.name,mode:'insensitive'}}});if(duplicate)return res.status(409).json({error:'A category with this name already exists.'});}
  const category=await prisma.$transaction(async tx=>{const updated=await tx.category.update({where:{id},data:input});await tx.referenceDataAudit.create({data:{actorId:req.user!.id,entity:'category',entityId:id,action:input.active!==undefined&&input.active!==old.active?(input.active?'reactivated':'deactivated'):input.name!==undefined?'renamed':'updated',oldValue:{name:old.name,active:old.active},newValue:{name:updated.name,active:updated.active}}});return updated;});
  res.json({category});
});
export default router;
