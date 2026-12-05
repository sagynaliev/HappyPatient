import { createHash } from 'node:crypto';
import { Router, Request, Response } from 'express';
import { Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from './prisma';
import { hashPassword, signToken } from './auth';
import { requireAuth, requireRole } from './middleware';
import { registrationSchema } from './validation';
import { rateLimit } from './rateLimit';
import { notifyUser } from './appointmentNotifications';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
const documentSchema = z.object({ name: z.string().trim().min(1).max(180), type: z.enum(['application/pdf', 'image/png', 'image/jpeg']), base64: z.string().min(4).max(Math.ceil(MAX_DOCUMENT_BYTES / 3) * 4) });
const professionalSchema = z.object({ categoryId: z.string().min(1).max(100), document: documentSchema });
const registerDoctorSchema = registrationSchema.extend(professionalSchema.shape);
const decisionSchema = z.object({ version: z.number().int().positive(), reason: z.string().trim().max(1000).optional() });
const metadata = { documentName: true, documentType: true, documentSize: true, submittedAt: true, reviewedAt: true, rejectionReason: true, version: true } as const;
const applicationLimit = rateLimit({ windowMs: 15 * 60_000, max: 10 });
const route = (handler: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: (error?: unknown) => void) => { void handler(req, res).catch(next); };

export function qualificationDocument(input: z.infer<typeof documentSchema>) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.base64)) throw new Error('INVALID_DOCUMENT');
  const bytes = Buffer.from(input.base64, 'base64');
  const valid = input.type === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-' : input.type === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!valid || !bytes.length || bytes.length > MAX_DOCUMENT_BYTES) throw new Error('INVALID_DOCUMENT');
  return { documentName: input.name.replace(/[\r\n/\\\x00-\x1f]/g, '_'), documentType: input.type, documentBytes: bytes, documentSize: bytes.length, documentHash: createHash('sha256').update(bytes).digest('hex') };
}

export const doctorApplicationsRouter = Router();
doctorApplicationsRouter.post('/auth/doctor/register', applicationLimit, route(async (req, res) => {
  const input = registerDoctorSchema.parse(req.body);
  let document: ReturnType<typeof qualificationDocument>;
  try { document = qualificationDocument(input.document); } catch { return res.status(400).json({ error: 'Choose a valid PDF, JPG or PNG document up to 5 MB.' }); }
  if (!await prisma.category.findFirst({ where: { id: input.categoryId, active: true } })) return res.status(400).json({ error: 'Choose an available specialty.' });
  const { categoryId, document: _document, password, ...profile } = input;
  const passwordHash = await hashPassword(password);
  const user = await prisma.$transaction(tx => tx.user.create({ data: { ...profile, passwordHash, role: Role.DOCTOR, doctor: { create: { categoryId, consultationFee: null, verificationStatus: 'PENDING', application: { create: document } } } }, include: { doctor: { select: { verificationStatus: true } } } }));
  void notifyUser({ userId: user.id, type: 'DOCTOR_APPLICATION', eventKey: `APPLICATION_SUBMITTED:${user.id}:1`, subject: 'Application received', message: 'Your doctor application is under review. We will notify you when a manager makes a decision.' });
  return res.status(201).json({ user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, phone: user.phone, role: user.role, doctorVerificationStatus: 'PENDING' }, token: signToken({ id: user.id, email: user.email, role: user.role }) });
}));

doctorApplicationsRouter.get('/doctors/me/application', requireAuth, requireRole(Role.DOCTOR), route(async (req, res) => {
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select: { id: true, verificationStatus: true, category: { select: { id: true, name: true } }, application: { select: metadata } } });
  if (!doctor) return res.status(404).json({ error: 'Doctor account not found.' });
  res.set('Cache-Control', 'no-store').json({ doctor });
}));

doctorApplicationsRouter.put('/doctors/me/application', requireAuth, requireRole(Role.DOCTOR), applicationLimit, route(async (req, res) => {
  const input = professionalSchema.parse(req.body);
  let document: ReturnType<typeof qualificationDocument>;
  try { document = qualificationDocument(input.document); } catch { return res.status(400).json({ error: 'Choose a valid PDF, JPG or PNG document up to 5 MB.' }); }
  if (!await prisma.category.findFirst({ where: { id: input.categoryId, active: true } })) return res.status(400).json({ error: 'Choose an available specialty.' });
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id } });
  if (!doctor || doctor.verificationStatus !== 'REJECTED') return res.status(409).json({ error: 'Only a rejected application can be resubmitted. Refresh to see its current status.' });
  const saved = await prisma.$transaction(async tx => {
    const changed = await tx.doctor.updateMany({ where: { id: doctor.id, verificationStatus: 'REJECTED' }, data: { verificationStatus: 'PENDING', categoryId: input.categoryId } });
    if (!changed.count) return null;
    return tx.doctorApplication.update({ where: { doctorId: doctor.id }, data: { ...document, submittedAt: new Date(), reviewedAt: null, reviewerId: null, rejectionReason: null, version: { increment: 1 } }, select: metadata });
  });
  if (!saved) return res.status(409).json({ error: 'The application changed. Refresh and try again.' });
  res.json({ application: saved, verificationStatus: 'PENDING' });
}));

async function documentResponse(req: Request, res: Response, doctorId: string) {
  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { userId: true } });
  if (!doctor || (req.user!.role !== Role.MANAGER && doctor.userId !== req.user!.id)) return res.status(404).json({ error: 'Document unavailable.' });
  const application = await prisma.doctorApplication.findUnique({ where: { doctorId }, select: { documentBytes: true, documentName: true, documentType: true } });
  if (!application) return res.status(404).json({ error: 'No document was submitted for this established account.' });
  res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Type': application.documentType, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(application.documentName)}` }).send(Buffer.from(application.documentBytes));
}
doctorApplicationsRouter.get('/doctors/me/application/document', requireAuth, requireRole(Role.DOCTOR), route(async (req, res) => {
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id }, select: { id: true } });
  if (!doctor) return res.status(404).json({ error: 'Document unavailable.' });
  return documentResponse(req, res, doctor.id);
}));
doctorApplicationsRouter.get('/manager/doctors/:id/document', requireAuth, requireRole(Role.MANAGER), route((req, res) => documentResponse(req, res, String(req.params.id))));

for (const action of ['approve', 'reject'] as const) doctorApplicationsRouter.post(`/manager/doctors/:id/${action}`, requireAuth, requireRole(Role.MANAGER), route(async (req, res) => {
  const input = decisionSchema.parse(req.body);
  if (action === 'reject' && (!input.reason || input.reason.length < 10)) return res.status(400).json({ error: 'Explain what the doctor needs to correct (at least 10 characters).' });
  const doctorId = String(req.params.id);
  const status = action === 'approve' ? 'APPROVED' : 'REJECTED';
  const saved = await prisma.$transaction(async tx => {
    const application = await tx.doctorApplication.findUnique({ where: { doctorId }, select: { version: true } });
    if (!application || application.version !== input.version) return null;
    const decision = await tx.doctor.updateMany({ where: { id: doctorId, verificationStatus: 'PENDING' }, data: { verificationStatus: status } });
    if (!decision.count) return null;
    await tx.doctorApplication.update({ where: { doctorId }, data: { reviewedAt: new Date(), reviewerId: req.user!.id, rejectionReason: action === 'reject' ? input.reason : null } });
    return tx.doctor.findUniqueOrThrow({ where: { id: doctorId }, include: { user: { select: { id: true, email: true, firstName: true, lastName: true } }, category: true, application: { select: metadata } } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  if (!saved) return res.status(409).json({ error: 'This application has already changed. Refresh before making a decision.' });
  await notifyUser({ userId: saved.user.id, email: saved.user.email, type: 'DOCTOR_APPLICATION', eventKey: `APPLICATION_DECISION:${doctorId}:${input.version}`, subject: action === 'approve' ? 'Your doctor account is approved' : 'Your application needs an update', message: action === 'approve' ? 'Your doctor account is approved. Choose your practice address and publish your available times to start accepting patients.' : `Your application was not approved. Please update and resubmit it. Reason: ${input.reason}` });
  return res.json({ ok: true, doctor: { id: saved.id, status: saved.verificationStatus, application: saved.application } });
}));
