import { clearBookingSnapshot, visitPlaceSnapshot } from './bookingSnapshot';
import { prisma } from './prisma';
import { NO_CHECKIN_GRACE_MS } from './visitTime';
import { config } from './config';
import { formatAlmaty, sendMissedVisitEmail, sendReminderEmail } from './appointmentNotifications';
import { reminderEmail } from './email/appointment';
import { brandedEmail, platformUrl } from './email/layout';
import { deliveryJson } from './emailDelivery';

export async function releaseUnattendedSlots(now = new Date()) {
  const where = { status: 'BOOKED' as const, checkedInAt: null, startAt: { lte: new Date(now.getTime() - NO_CHECKIN_GRACE_MS) } };
  const { count, emails } = await prisma.$transaction(async (tx) => {
    const candidates = await tx.scheduleSlot.findMany({
      where,
      include: { patient: { select: { email: true } } },
    });
    const emails: Parameters<typeof sendMissedVisitEmail>[0][] = [];
    let count = 0;
    for (const slot of candidates) {
      // The conditional write acquires the row lock. Recheck the booking version so
      // concurrent jobs, check-in, or rebooking cannot expire a different visit.
      const released = await tx.scheduleSlot.updateMany({
        where: { ...where, id: slot.id, patientId: slot.patientId, updatedAt: slot.updatedAt },
        data: { status: 'FREE', patientId: null, visitPurpose: null, consultationType: null, checkedInAt: null, checkedInById: null, ...clearBookingSnapshot },
      });
      if (!released.count) continue;
      await tx.expiredAppointment.create({ data: {
        appointmentId: slot.id, slotId: slot.id, doctorId: slot.doctorId,
        place:slot.place??undefined, patientId: slot.patientId, startAt: slot.startAt, endAt: slot.endAt,
        bookingVersion: slot.updatedAt, reason: 'auto_release_no_checkin', status: 'expired', createdAt: now,
      } });
      if (slot.patientId) {
        const notice = {
          eventKey: `MISSED:${slot.id}:${slot.updatedAt.toISOString()}`,
          subject: 'Missed visit — your time was released',
          message: `You were not checked in within 10 minutes of your ${formatAlmaty(slot.startAt)} visit, so the time was released. You can book a new time whenever you like.`,
        };
        await tx.notification.create({ data: {
          ...notice, userId: slot.patientId, slotId: slot.id, type: 'VISIT_MISSED',
          ...(slot.patient?.email&&config.RESEND_API_KEY?{channel:'email',status:'PENDING',nextAttemptAt:now,deliveryPayload:deliveryJson({email:slot.patient.email,...brandedEmail({title:notice.subject,message:notice.message,tone:'warning',status:'Missed',action:{label:'View past appointments',url:`${platformUrl(config.FRONTEND_URL)}/appointments?tab=past`}})})}:{channel:'in-app',status:'RECORDED'}),
        } });
        if (slot.patient?.email) emails.push({ ...notice, email: slot.patient.email });
      }
      count += 1;
    }
    return { count, emails };
  });
  await Promise.all(emails.map(sendMissedVisitEmail));
  return { count };
}

type PlaceNode={name:string;parent?:PlaceNode|null};
/** Where the visit is, from the widest place to the room: "Almaty, Central Clinic, Floor 2, Room 204". */
export function visitPlace(doctor:{streetAddress?:string|null;clinicName?:string|null;office?:string|null;officeNumber?:string|null;city?:string|null},office?:PlaceNode|null){
  // The street goes right after the clinic, before its floor and room.
  if(office){const names:string[]=[];for(let node:PlaceNode|null|undefined=office;node;node=node.parent)names.unshift(node.name);return [...names.slice(0,2),doctor.streetAddress,...names.slice(2)].filter(Boolean).join(', ');}
  // A doctor who typed their own place (not from the clinic list).
  const room=doctor.officeNumber??doctor.office;
  return [doctor.city,doctor.clinicName,doctor.streetAddress,room?`Office ${room}`:null].filter(Boolean).join(', ')||'clinic';
}
export async function sendUpcomingReminders(now = new Date()) {
  const windows = Array.from(new Set(config.REMINDER_LEAD_HOURS.split(',').map(Number).filter(h => Number.isFinite(h) && h > 0))).sort((a,b)=>b-a);
  let sent = 0;
  for (const hours of windows) {
    let cursor: string | undefined;
    while (true) {
      const slots = await prisma.scheduleSlot.findMany({ where: { status: 'BOOKED', startAt: { gt: now, lte: new Date(now.getTime()+hours*3600000) }, patientId: { not: null }, ...(cursor ? { id: { gt: cursor } } : {}) }, include: { patient: true, doctor: { include: { user: true, location: { include: { parent: { include: { parent: { include: { parent: true } } } } } } } } }, orderBy: { id: 'asc' }, take: 200 });
      for (const slot of slots) {
        if (!slot.patient) continue;
        if (hours > Math.min(...windows) && slot.startAt.getTime()-now.getTime() <= Math.min(...windows)*3600000) continue;
        const kind = hours+'h', version = slot.bookedAt ?? slot.updatedAt;
        const key = `REMINDER:${slot.id}:${version.toISOString()}:${kind}`;
        const office=visitPlace(visitPlaceSnapshot(slot.place,slot.doctor),slot.place?null:slot.doctor.location);
        const content=reminderEmail({doctor:`Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`,reference:`HP-${slot.id.slice(-8).toUpperCase()}`,slotId:slot.id,startAt:slot.startAt,endAt:slot.endAt,office,frontendUrl:config.FRONTEND_URL});
        try {
          await prisma.$transaction(async tx => {
            await tx.reminderSent.create({ data: { appointmentId: slot.id, bookingVersion: version, kind, sentAt: now } });
            await tx.notification.create({ data: { eventKey:key,userId:slot.patientId!,slotId:slot.id,type:'VISIT_REMINDER',subject:content.subject,message:`Your visit with Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName} is ${formatAlmaty(slot.startAt)} at ${office}.`,...(slot.patient?.email&&config.RESEND_API_KEY?{channel:'email',status:'PENDING',nextAttemptAt:now,deliveryPayload:deliveryJson({email:slot.patient.email,html:content.html,text:content.text,expiresAt:slot.startAt.toISOString(),bookingVersion:version.toISOString()})}:{channel:'in-app',status:'RECORDED'}) } });
          });
        } catch (error) {
          if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') continue;
          throw error;
        }
        await sendReminderEmail({ eventKey: key, email: slot.patient.email, slotId: slot.id, doctor: `Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`, reference: `HP-${slot.id.slice(-8).toUpperCase()}`, startAt: slot.startAt, endAt: slot.endAt, office: visitPlace(visitPlaceSnapshot(slot.place,slot.doctor),slot.place?null:slot.doctor.location), bookingVersion: version });
        sent++;
      }
      if (slots.length < 200) break;
      cursor = slots[slots.length-1].id;
    }
  }
  return { count: sent };
}
