import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Notification } from '@prisma/client';
const mocks=vi.hoisted(()=>({send:vi.fn(),findSlot:vi.fn(),findMany:vi.fn(),updateMany:vi.fn()}));
vi.mock('resend',()=>({Resend:class{emails={send:mocks.send};}}));
vi.mock('./config',()=>({config:{RESEND_API_KEY:'fake-test-key',RESEND_FROM_EMAIL:'clinic@example.test'}}));
vi.mock('./prisma',()=>({prisma:{notification:{updateMany:mocks.updateMany,findMany:mocks.findMany},scheduleSlot:{findUnique:mocks.findSlot}}}));
import { deliverNotification, retryPendingEmails } from './emailDelivery';
let row:Notification;
beforeEach(()=>{
  vi.resetAllMocks();row={id:'mail',eventKey:'REMINDER:booking1:2h',userId:'p1',slotId:'s1',type:'VISIT_REMINDER',subject:'Upcoming visit',message:'Synthetic reminder',channel:'email',status:'PENDING',error:null,deliveryPayload:{email:'p@example.test',html:'<p>Synthetic reminder</p>',text:'Synthetic reminder'},attempts:0,lockedUntil:null,nextAttemptAt:new Date(0),createdAt:new Date(),deliveredAt:null,readAt:null};
  mocks.updateMany.mockImplementation(async({where,data})=>{if(where.attempts&&(row.status==='DELIVERED'||row.lockedUntil&&row.lockedUntil>new Date()))return {count:0};if(where.lockedUntil instanceof Date&&row.lockedUntil?.getTime()!==where.lockedUntil.getTime())return {count:0};row={...row,...data,attempts:data.attempts?.increment?row.attempts+1:row.attempts};return {count:1};});
  mocks.findMany.mockImplementation(async()=>row.status==='FAILED'?[{...row}]:[]);mocks.send.mockResolvedValue({error:null});
});
describe('durable notification recovery',()=>{
  it('claims one lease across concurrent workers and retains the stable provider key',async()=>{
    await Promise.all([deliverNotification({...row}),deliverNotification({...row})]);expect(mocks.send).toHaveBeenCalledTimes(1);expect(mocks.send.mock.calls[0][1]).toEqual({idempotencyKey:row.eventKey});expect(row.status).toBe('DELIVERED');
  });
  it('retains a failed email and retries without a new appointment event',async()=>{
    mocks.send.mockResolvedValueOnce({error:{message:'private provider response'}});expect(await deliverNotification({...row})).toBe(false);expect(row.status).toBe('FAILED');expect(row.nextAttemptAt).toBeInstanceOf(Date);expect(row.error).not.toContain('private');
    row.nextAttemptAt=new Date(0);expect(await retryPendingEmails()).toEqual({count:1});expect(row.status).toBe('DELIVERED');expect(mocks.send).toHaveBeenCalledTimes(2);expect(mocks.send.mock.calls[0][1]).toEqual(mocks.send.mock.calls[1][1]);
    await deliverNotification({...row},true);expect(mocks.send).toHaveBeenCalledTimes(2);
  });
  it.each(['FREE','OCCUPIED'])('cancels an obsolete reminder for a %s visit',async status=>{
    row.deliveryPayload={...(row.deliveryPayload as object),bookingVersion:'2026-12-01T00:00:00.000Z'};mocks.findSlot.mockResolvedValue({status,patientId:'p1',bookedAt:new Date('2026-12-01'),updatedAt:new Date(),startAt:new Date(Date.now()+3600000)});await deliverNotification({...row});expect(row.status).toBe('CANCELLED');expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not send to a previous patient after a slot is reused',async()=>{
    row.deliveryPayload={...(row.deliveryPayload as object),bookingVersion:'2026-12-01T00:00:00.000Z'};mocks.findSlot.mockResolvedValue({status:'BOOKED',patientId:'p2',bookedAt:new Date('2026-12-02'),startAt:new Date(Date.now()+3600000)});await deliverNotification({...row});expect(row.status).toBe('CANCELLED');expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not send after the visit has started',async()=>{row.deliveryPayload={...(row.deliveryPayload as object),expiresAt:new Date(Date.now()-1000).toISOString()};await deliverNotification({...row});expect(row.status).toBe('CANCELLED');expect(mocks.send).not.toHaveBeenCalled();});
});
