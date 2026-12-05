import { Notification, Prisma } from '@prisma/client';
import { Resend } from 'resend';
import { prisma } from './prisma';
import { config } from './config';
import { registrationReceiptPdf, RegistrationReceiptData } from './registrationReceipt';

export type EmailPayload = { email: string; html: string; text: string; receipt?: RegistrationReceiptData; bookingVersion?: string; expiresAt?: string };
export const deliveryJson = (payload: EmailPayload) => JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue;

/** A persisted lease plus the provider idempotency key make retries safe across restarts/workers. */
export async function deliverNotification(notification: Notification, force = false): Promise<boolean> {
  if (!config.RESEND_API_KEY || !notification.deliveryPayload || notification.status === 'DELIVERED' || notification.status === 'CANCELLED') return notification.status === 'DELIVERED';
  const payload = notification.deliveryPayload as unknown as EmailPayload;
  if (!payload.email || !payload.html || !payload.text) return false;
  const now = new Date(); const lease = new Date(now.getTime() + 120_000);
  if (payload.expiresAt && Date.parse(payload.expiresAt) <= now.getTime()) { await prisma.notification.updateMany({ where: { id: notification.id, status: { not: 'DELIVERED' } }, data: { status: 'CANCELLED', lockedUntil: null, nextAttemptAt: null } }); return false; }
  if (payload.bookingVersion && notification.slotId) {
    const slot = await prisma.scheduleSlot.findUnique({ where: { id: notification.slotId }, select: { status: true, patientId: true, bookedAt: true, updatedAt: true, startAt: true } });
    if (!slot || slot.status !== 'BOOKED' || slot.patientId !== notification.userId || (slot.bookedAt ?? slot.updatedAt).toISOString() !== payload.bookingVersion || slot.startAt <= now) {
      await prisma.notification.updateMany({ where: { id: notification.id, status: { not: 'DELIVERED' } }, data: { status: 'CANCELLED', lockedUntil: null, nextAttemptAt: null } }); return false;
    }
  }
  const claimed = await prisma.notification.updateMany({ where: { id: notification.id, attempts: { lt: 8 }, status: { in: ['PENDING', 'FAILED', 'SENDING'] }, AND: [{ OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] }, ...(force ? [] : [{ OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }] }])] }, data: { status: 'SENDING', lockedUntil: lease, attempts: { increment: 1 } } });
  if (!claimed.count) return false;
  try {
    const receipt = payload.receipt ? { ...payload.receipt, startAt: new Date(payload.receipt.startAt), checkedInAt: new Date(payload.receipt.checkedInAt) } : undefined;
    const result = await new Resend(config.RESEND_API_KEY).emails.send({ from: config.RESEND_FROM_EMAIL ?? 'onboarding@resend.dev', to: payload.email, subject: notification.subject, html: payload.html, text: payload.text, ...(receipt ? { attachments: [{ filename: `HappyPatient-registration-${receipt.reference}.pdf`, content: registrationReceiptPdf(receipt), contentType: 'application/pdf' }] } : {}) }, { idempotencyKey: notification.eventKey });
    if (result.error) throw new Error('Provider rejected delivery');
    await prisma.notification.updateMany({ where: { id: notification.id, lockedUntil: lease }, data: { status: 'DELIVERED', deliveredAt: new Date(), error: null, lockedUntil: null, nextAttemptAt: null } });
    return true;
  } catch {
    await prisma.notification.updateMany({ where: { id: notification.id, lockedUntil: lease }, data: { status: 'FAILED', error: 'Email delivery failed. A retry is scheduled.', lockedUntil: null, nextAttemptAt: new Date(now.getTime() + Math.min(30, 2 ** (notification.attempts ?? 0)) * 60_000) } });
    return false;
  }
}

export async function queueExistingEmail(eventKey: string, payload: EmailPayload) {
  await prisma.notification.updateMany({ where: { eventKey, OR: [{ channel: 'in-app' }, { status: { in: ['RECORDED', 'FAILED', 'PENDING'] } }] }, data: { channel: 'email', status: 'PENDING', deliveryPayload: deliveryJson(payload), nextAttemptAt: new Date() } });
  const notification = await prisma.notification.findUnique({ where: { eventKey } });
  return notification ? deliverNotification(notification) : false;
}

export async function retryPendingEmails(now = new Date()) {
  if (!config.RESEND_API_KEY) return { count: 0 };
  const pending = await prisma.notification.findMany({ where: { channel: 'email', attempts: { lt: 8 }, deliveryPayload: { not: Prisma.DbNull }, status: { in: ['PENDING', 'FAILED', 'SENDING'] }, AND: [{ OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }] }, { OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] }] }, orderBy: { createdAt: 'asc' }, take: 100 });
  let count = 0; for (const row of pending) if (await deliverNotification(row)) count++;
  return { count };
}
