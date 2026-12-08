import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Role } from '@prisma/client';

// Run only against a migrated, disposable database. Never uses the application URL implicitly.
describe.skipIf(!process.env.SPRINT4_DATABASE_URL)('30-story acceptance: real PostgreSQL workflows',()=>{
  let db:(typeof import('./prisma'))['prisma'];let app:(typeof import('./app'))['app'];let sign:(typeof import('./auth'))['signToken'];
  const prefix='accept-'+Date.now();let categoryId:string;let doctorId:string;let doctorUserId:string;let doctorToken:string;let patientToken:string;let managerToken:string;let deskToken:string;let otherToken:string;let patientId:string;let patientIin:string;let bookedId:string;let ruleId:string;
  let serial=Date.now()%8000;
  async function uniqueIin(){for(;;){const base='9001015'+String(++serial).padStart(4,'0');let n=base.split('').reduce((s,d,i)=>s+Number(d)*(i+1),0)%11;if(n===10)n=base.split('').reduce((s,d,i)=>s+Number(d)*(i+3),0)%11;if(n===10)continue;const value=base+n;if(!await db.user.findUnique({where:{iin:value}}))return value;}}
  const auth=(id:string,role:Role)=>'Bearer '+sign({id,email:id+'@example.test',role});
  const document={name:'qualification.pdf',type:'application/pdf',base64:Buffer.from('%PDF-1.4\nSynthetic qualification for acceptance testing\n%%EOF').toString('base64')};
  const slot=async(delta:number,patient?:string,status:'FREE'|'BOOKED'|'OCCUPIED'='FREE')=>db.scheduleSlot.create({data:{doctorId,startAt:new Date(Date.now()+delta),endAt:new Date(Date.now()+delta+30*60_000),patientId:patient??null,status,...status==='OCCUPIED'?{checkedInAt:new Date()}:{} }});
  beforeAll(async()=>{
    process.env.DATABASE_URL=process.env.SPRINT4_DATABASE_URL!;process.env.RESEND_API_KEY='';process.env.GROQ_API_KEY='';process.env.JWT_SECRET||='acceptance-local-secret-over-16';
    ({prisma:db}=await import('./prisma.js'));({app}=await import('./app.js'));({signToken:sign}=await import('./auth.js'));
    categoryId=(await db.category.create({data:{name:prefix+' Cardiology'}})).id;
    for(const [name,role] of [['manager',Role.MANAGER],['desk',Role.FRONT_DESK],['patient',Role.PATIENT],['other',Role.PATIENT]] as const){const id=prefix+'-'+name;await db.user.create({data:{id,email:id+'@example.test',firstName:'Synthetic',lastName:name,role,passwordHash:'unused',...name==='patient'?{iin:await uniqueIin()}:{} }});}
    patientId=prefix+'-patient';patientIin=(await db.user.findUniqueOrThrow({where:{id:patientId}})).iin!;
    patientToken=auth(patientId,Role.PATIENT);otherToken=auth(prefix+'-other',Role.PATIENT);managerToken=auth(prefix+'-manager',Role.MANAGER);deskToken=auth(prefix+'-desk',Role.FRONT_DESK);
    await db.location.upsert({where:{id:'acceptance-supported-city'},create:{id:'acceptance-supported-city',name:'Acceptance City',kind:'city'},update:{active:true}});
  },20000);
  afterAll(async()=>{vi.useRealTimers();if(db)await db.$disconnect();});
  it('registers one Pending doctor with a private qualification and authenticates it',async()=>{
    const input={firstName:'Acceptance',lastName:prefix,email:prefix+'-doctor@example.test',phone:'+7701'+String(Date.now()).slice(-7),iin:await uniqueIin(),password:'Acceptance@12345',categoryId,document};
    const r=await request(app).post('/api/auth/doctor/register').send(input).expect(201);doctorUserId=r.body.user.id;doctorToken='Bearer '+r.body.token;
    const doctor=await db.doctor.findUniqueOrThrow({where:{userId:doctorUserId}});doctorId=doctor.id;
    expect(doctor.verificationStatus).toBe('PENDING');expect(doctor.consultationFee).toBeNull();
    const count=await db.user.count();await request(app).post('/api/auth/doctor/register').send(input).expect(409);expect(await db.user.count()).toBe(count);
    const login=await request(app).post('/api/auth/login').send({email:input.email,password:input.password}).expect(200);expect(login.body.user.doctorVerificationStatus).toBe('PENDING');
  });
  it('keeps pending doctors out of search and prevents publishing availability',async()=>{
    const results=await request(app).get('/api/doctors?q='+prefix).expect(200);expect(results.body.doctors.some((d:{id:string})=>d.id===doctorId)).toBe(false);
    await request(app).post('/api/doctors/me/schedule').set('Authorization',doctorToken).send({date:'2099-12-01',startTime:'09:00',endTime:'10:00'}).expect(403);
    await request(app).get('/api/doctors/'+doctorId+'/schedule').set('Authorization',patientToken).expect(404);
  });
  it('allows only the doctor and Manager to download the document',async()=>{
    const own=await request(app).get('/api/doctors/me/application/document').set('Authorization',doctorToken).expect(200);expect(own.headers['cache-control']).toBe('no-store');
    await request(app).get('/api/manager/doctors/'+doctorId+'/document').set('Authorization',managerToken).expect(200);
    await request(app).get('/api/manager/doctors/'+doctorId+'/document').set('Authorization',patientToken).expect(403);
    const status=await request(app).get('/api/doctors/me/application').set('Authorization',doctorToken).expect(200);expect(JSON.stringify(status.body)).not.toContain('documentBytes');
  });
  it('persists required rejection feedback and prevents repeated decisions',async()=>{
    await request(app).post('/api/manager/doctors/'+doctorId+'/reject').set('Authorization',managerToken).send({version:1,reason:'short'}).expect(400);
    await request(app).post('/api/manager/doctors/'+doctorId+'/reject').set('Authorization',managerToken).send({version:1,reason:'Please upload a readable qualification document.'}).expect(200);
    await request(app).post('/api/manager/doctors/'+doctorId+'/approve').set('Authorization',managerToken).send({version:1}).expect(409);
    const saved=await db.doctorApplication.findUniqueOrThrow({where:{doctorId}});expect(saved.rejectionReason).toContain('readable');expect(saved.reviewerId).toBe(prefix+'-manager');
    expect(await db.notification.count({where:{eventKey:'APPLICATION_DECISION:'+doctorId+':1'}})).toBe(1);
  });
  it('resubmits the corrected qualification and approves its current version once',async()=>{
    await request(app).put('/api/doctors/me/application').set('Authorization',doctorToken).send({categoryId,document:{...document,name:'updated.pdf'}}).expect(200);
    await request(app).post('/api/manager/doctors/'+doctorId+'/approve').set('Authorization',managerToken).send({version:1}).expect(409);
    const decisions=await Promise.all([1,2].map(()=>request(app).post('/api/manager/doctors/'+doctorId+'/approve').set('Authorization',managerToken).send({version:2})));
    expect(decisions.map(r=>r.status).sort()).toEqual([200,409]);expect((await db.doctor.findUniqueOrThrow({where:{id:doctorId}})).verificationStatus).toBe('APPROVED');
    expect(await db.notification.count({where:{eventKey:'APPLICATION_DECISION:'+doctorId+':2'}})).toBe(1);
  });
  it('saves a private practice only inside a supported city and shows it to patients',async()=>{
    await request(app).put('/api/doctors/me/location').set('Authorization',doctorToken).send({locationId:null,city:'Unlisted city',clinicName:null,streetAddress:'10 Test Street',officeNumber:'101'}).expect(400);
    await request(app).put('/api/doctors/me/location').set('Authorization',doctorToken).send({locationId:null,city:'Acceptance City',clinicName:null,streetAddress:'10 Test Street',officeNumber:'101'}).expect(200);
    const r=await request(app).get('/api/doctors?q='+prefix+'&city=Acceptance%20City').expect(200);expect(r.body.doctors.find((d:{id:string})=>d.id===doctorId).streetAddress).toBe('10 Test Street');
  });
  it('removes only unused free future availability and preserves booked times',async()=>{
    const open=await slot(48*3600000);await request(app).delete('/api/doctors/me/schedule/'+open.id).set('Authorization',doctorToken).expect(204);expect(await db.scheduleSlot.findUnique({where:{id:open.id}})).toBeNull();
    const booked=await slot(49*3600000,patientId,'BOOKED');await request(app).delete('/api/doctors/me/schedule/'+booked.id).set('Authorization',doctorToken).expect(409);expect(await db.scheduleSlot.findUnique({where:{id:booked.id}})).not.toBeNull();
  });
  it('rejects missing prices, then books a priced slot once under simultaneous requests',async()=>{
    const target=await slot(24*3600_000);bookedId=target.id;
    await request(app).post('/api/doctors/'+doctorId+'/schedule/'+bookedId+'/book').set('Authorization',patientToken).send({visitPurpose:'Synthetic acceptance visit',channel:'in-person'}).expect(409);
    const rule=await request(app).post('/api/manager/pricing').set('Authorization',managerToken).send({kind:'visit',doctorId,amountKzt:1000,effectiveFrom:'2020-01-01T00:00:00Z'}).expect(201);ruleId=rule.body.rule.id;
    const responses=await Promise.all([patientToken,otherToken].map(token=>request(app).post('/api/doctors/'+doctorId+'/schedule/'+bookedId+'/book').set('Authorization',token).send({visitPurpose:'Synthetic acceptance visit',channel:'in-person'})));
    expect(responses.map(r=>r.status).sort()).toEqual([201,409]);
    const booked=await db.scheduleSlot.findUniqueOrThrow({where:{id:bookedId}});patientId=booked.patientId!;patientToken=patientId===prefix+'-patient'?patientToken:otherToken;otherToken=auth(patientId===prefix+'-patient'?prefix+'-other':prefix+'-patient',Role.PATIENT);
    expect(booked.consultationPriceKzt).toBe(1000);expect(booked.bookedAt).toBeInstanceOf(Date);expect(booked.place).toMatchObject({streetAddress:'10 Test Street'});
  });
  it('keeps a booking price and address after Manager prices and doctor practice change',async()=>{
    await request(app).patch('/api/manager/pricing/'+ruleId).set('Authorization',managerToken).send({amountKzt:0,effectiveFrom:new Date(Date.now()-60000).toISOString()}).expect(201);
    await request(app).put('/api/doctors/me/location').set('Authorization',doctorToken).send({locationId:null,city:'Acceptance City',clinicName:null,streetAddress:'20 New Street',officeNumber:'202'}).expect(200);
    const cost=await request(app).get('/api/me/appointments/'+bookedId+'/cost').set('Authorization',patientToken).expect(200);expect(cost.body.consultationKzt).toBe(1000);expect(cost.body).not.toHaveProperty('parking');
    const mine=await request(app).get('/api/me/appointments').set('Authorization',patientToken).expect(200);expect(mine.body.appointments.find((a:{id:string})=>a.id===bookedId).doctor.office).toBe('101');
    const fresh=await slot(26*3600_000);await request(app).post('/api/doctors/'+doctorId+'/schedule/'+fresh.id+'/book').set('Authorization',patientToken).send({visitPurpose:'Free priced visit',channel:'in-person'}).expect(201);expect((await db.scheduleSlot.findUniqueOrThrow({where:{id:fresh.id}})).consultationPriceKzt).toBe(0);
  });
  it('rolls back an unavailable reschedule and moves a valid booking without losing its original charge',async()=>{
    const busy=await slot(27*3600_000,prefix+'-other','BOOKED');
    await request(app).post('/api/appointments/'+bookedId+'/reschedule').set('Authorization',patientToken).send({newSlotId:busy.id}).expect(409);expect((await db.scheduleSlot.findUniqueOrThrow({where:{id:bookedId}})).patientId).toBe(patientId);
    const target=await slot(28*3600_000);await request(app).post('/api/appointments/'+bookedId+'/reschedule').set('Authorization',patientToken).send({newSlotId:target.id}).expect(201);
    const old=await db.scheduleSlot.findUniqueOrThrow({where:{id:bookedId}});expect(old.patientId).toBeNull();expect(old.bookedAt).toBeNull();expect((await db.scheduleSlot.findUniqueOrThrow({where:{id:target.id}})).consultationPriceKzt).toBe(1000);expect(await db.cancelledAppointment.count({where:{slotId:bookedId}})).toBe(1);bookedId=target.id;
  });
  it('enforces the same 10-minute check-in and release cutoff and reuses a released running slot cleanly',async()=>{
    const late=await slot(-10*60_000,patientId,'BOOKED');const {releaseUnattendedSlots}=await import('./appointmentLifecycle.js');
    await request(app).post('/api/appointments/'+late.id+'/check-in').set('Authorization',patientToken).expect(409);
    await releaseUnattendedSlots();expect((await db.scheduleSlot.findUniqueOrThrow({where:{id:late.id}})).status).toBe('FREE');
    const original=await db.user.findUniqueOrThrow({where:{id:prefix+'-patient'}});
    await request(app).post('/api/front-desk/walk-ins').set('Authorization',deskToken).send({slotId:late.id,doctorId,iin:original.iin,firstName:'Synthetic',lastName:'patient',visitPurpose:'Reused missed slot'}).expect(201);
    const saved=await db.scheduleSlot.findUniqueOrThrow({where:{id:late.id}});expect(saved.status).toBe('OCCUPIED');expect(saved.patientId).toBe(original.id);expect(saved.visitPurpose).toBe('Reused missed slot');expect(await db.expiredAppointment.count({where:{slotId:late.id}})).toBe(1);
  });
  it('creates one receipt for arrival and shows recoverable email state without undoing check-in',async()=>{
    const current=await slot(-60_000,patientId,'BOOKED');await request(app).post('/api/appointments/'+current.id+'/check-in').set('Authorization',patientToken).expect(200);
    await request(app).post('/api/appointments/'+current.id+'/check-in').set('Authorization',patientToken).expect(409);
    expect(await db.receipt.count({where:{slotId:current.id}})).toBe(1);
    const receipt=await request(app).get('/api/appointments/'+current.id+'/receipt').set('Authorization',patientToken).expect(200);expect(receipt.body.receipt.emailStatus).toBe('NOT_SENT');
    await request(app).post('/api/appointments/'+current.id+'/receipt/retry-email').set('Authorization',patientToken).expect(503);expect((await db.scheduleSlot.findUniqueOrThrow({where:{id:current.id}})).status).toBe('OCCUPIED');
    await request(app).get('/api/appointments/'+current.id+'/receipt').set('Authorization',otherToken).expect(403);
  });
  it('records an exact positive treatment quantity and protects price totals after deactivation',async()=>{
    const rule=await request(app).post('/api/manager/pricing').set('Authorization',managerToken).send({kind:'treatment',categoryId,serviceCode:prefix+'-ECG',serviceName:'Synthetic ECG',amountKzt:2500,effectiveFrom:'2020-01-01T00:00:00Z'}).expect(201);
    const current=await slot(-1000,patientId,'OCCUPIED');const add=()=>request(app).post('/api/doctors/me/visits/'+current.id+'/treatments').set('Authorization',doctorToken);
    await add().send({key:prefix+'-ecg',quantity:0}).expect(400);const line=await add().send({key:prefix+'-ecg',quantity:3}).expect(201);expect(line.body.treatment).toMatchObject({quantity:3,unitPriceKzt:2500,amountKzt:7500});
    await request(app).patch('/api/manager/pricing/'+rule.body.rule.id).set('Authorization',managerToken).send({active:false}).expect(200);
    const cost=await request(app).get('/api/me/appointments/'+current.id+'/cost').set('Authorization',patientToken).expect(200);expect(cost.body.totalKzt).toBe(7500);expect(cost.body.lines[1].label).toContain('3 × 2500');
  });
  it('protects individual clinical records across list/detail/export and preserves edited chronology',async()=>{
    const current=await slot(-2000,patientId,'OCCUPIED');const created=await request(app).post('/api/medical-history').set('Authorization',doctorToken).send({appointmentId:current.id,category:'test',title:'Private synthetic result',body:'Synthetic private content'}).expect(201);const entry=created.body.entry;
    await request(app).get('/api/medical-history/'+entry.id).set('Authorization',otherToken).expect(404);
    for(const role of [managerToken,deskToken]){await request(app).get('/api/medical-history/'+entry.id).set('Authorization',role).expect(404);await request(app).get('/api/medical-history/export').set('Authorization',role).expect(404);}
    const before=await db.medicalEntry.findUniqueOrThrow({where:{id:entry.id}});
    await request(app).patch('/api/medical-history/'+entry.id).set('Authorization',doctorToken).send({category:'test',title:'Corrected result',body:'Corrected synthetic content'}).expect(200);
    const after=await db.medicalEntry.findUniqueOrThrow({where:{id:entry.id}});expect(after.createdAt).toEqual(before.createdAt);expect(after.patientSequence).toBe(before.patientSequence);expect(after.patientId).toBe(before.patientId);
    await expect(db.medicalEntry.delete({where:{id:entry.id}})).rejects.toThrow();await expect(db.medicalEntry.update({where:{id:entry.id},data:{createdAt:new Date(0)}})).rejects.toThrow();
  });
  it('keeps Manager views operational and supports combined doctor and date filters',async()=>{
    const list=await request(app).get('/api/manager/appointments?doctorId='+doctorId+'&from=2020-01-01&to=2099-12-31').set('Authorization',managerToken).expect(200);expect(list.body.appointments.length).toBeGreaterThan(0);expect(list.body.appointments.every((a:{doctorId:string})=>a.doctorId===doctorId)).toBe(true);expect(list.body.appointments[0]).toHaveProperty('reference');expect(JSON.stringify(list.body)).not.toContain('Synthetic private content');
    const users=await request(app).get('/api/manager/users?q='+prefix).set('Authorization',managerToken).expect(200);expect(users.body.users.every((u:{role:string})=>['PATIENT','DOCTOR'].includes(u.role))).toBe(true);expect(JSON.stringify(users.body)).not.toContain('passwordHash');
    await request(app).post('/api/manager/integrity/run').set('Authorization',managerToken).expect(404);await request(app).post('/api/manager/time').set('Authorization',patientToken).send({offsetMinutes:10}).expect(403);await request(app).patch('/api/manager/users/'+patientId).set('Authorization',managerToken).send({role:'MANAGER'}).expect(404);
    const stats=await request(app).get('/api/manager/statistics?from=2098-01-01&to=2098-02-01').set('Authorization',managerToken).expect(200);expect(stats.body.utilization).toBeNull();expect(stats.body.noShowRate).toBeNull();
  });
});
