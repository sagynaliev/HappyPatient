import { Router } from 'express';
import { Role } from '@prisma/client';
import { prisma } from './prisma';
import { requireAuth, requireRole } from './middleware';
import { config } from './config';
import { deliveryJson, deliverNotification } from './emailDelivery';
import { appointmentEmail } from './email/appointment';
import { rateLimit } from './rateLimit';

export const receiptDeliveryRouter=Router();
receiptDeliveryRouter.post('/appointments/:slotId/receipt/retry-email',requireAuth,requireRole(Role.PATIENT,Role.FRONT_DESK,Role.MANAGER),rateLimit({windowMs:60_000,max:5}),async(req,res)=>{
  const receipt=await prisma.receipt.findUnique({where:{slotId:String(req.params.slotId)},include:{patient:{select:{id:true,email:true,firstName:true,lastName:true}},slot:{include:{doctor:{include:{user:{select:{firstName:true,lastName:true}}}}}}}});
  if(!receipt||(req.user!.role===Role.PATIENT&&receipt.patientId!==req.user!.id))return res.status(404).json({error:'Receipt not found.'});
  if(!config.RESEND_API_KEY)return res.status(503).json({error:'Email is temporarily unavailable. Your receipt is ready to download or print.'});
  const {slot,patient}=receipt;
  if(!slot.checkedInAt)return res.status(409).json({error:'Check-in is required before a receipt can be emailed.'});
  const eventKey=`CHECKED_IN:${slot.id}:${patient.id}:${receipt.id}:patient`;
  const doctor=`Dr. ${slot.doctor.user.firstName} ${slot.doctor.user.lastName}`;
  const content=appointmentEmail('CHECKED_IN',{slotId:slot.id,reference:receipt.reference,doctor,startAt:slot.startAt,endAt:slot.endAt,frontendUrl:config.FRONTEND_URL});
  const payload=deliveryJson({email:patient.email,...content,receipt:{id:receipt.id,reference:receipt.reference,patientName:`${patient.firstName} ${patient.lastName}`,doctor,startAt:slot.startAt,checkedInAt:slot.checkedInAt}});
  const notification=await prisma.notification.upsert({where:{eventKey},create:{eventKey,userId:patient.id,slotId:slot.id,type:'CHECKED_IN',subject:content.subject,message:'Your visit registration receipt is ready.',channel:'email',status:'PENDING',nextAttemptAt:new Date(),deliveryPayload:payload},update:{}});
  if(notification.status!=='DELIVERED'){
    await prisma.notification.updateMany({where:{id:notification.id,status:{notIn:['DELIVERED','SENDING']}},data:{channel:'email',status:'PENDING',deliveryPayload:payload,attempts:0,nextAttemptAt:new Date()}});
    await deliverNotification(await prisma.notification.findUniqueOrThrow({where:{id:notification.id}}),true);
  }
  const latest=await prisma.notification.findUniqueOrThrow({where:{id:notification.id},select:{status:true}});
  return res.json({emailStatus:latest.status});
});
