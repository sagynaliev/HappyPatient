import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Role } from '@prisma/client';
import { clockOffsetMs, MAX_CLOCK_OFFSET_MS, realNow, setClockOffset, installAppClock } from './clock';
const NativeDate = Date;
const accounts = vi.hoisted(() => ({ user: { findUnique: vi.fn() }, resetToken: { findFirst: vi.fn() } }));
const jobs = vi.hoisted(() => ({ release: vi.fn(), reminders: vi.fn(), retry: vi.fn() }));
vi.mock('./prisma', () => ({ prisma: accounts }));
vi.mock('./appointmentLifecycle', async original => ({ ...await original<typeof import('./appointmentLifecycle')>(), releaseUnattendedSlots: jobs.release, sendUpcomingReminders: jobs.reminders }));
vi.mock('./emailDelivery', async original => ({ ...await original<typeof import('./emailDelivery')>(), retryPendingEmails: jobs.retry }));
let app: (typeof import('./app'))['app'];
let sign: (typeof import('./auth'))['signToken'];
beforeAll(async () => {
  process.env.DATABASE_URL ||= 'postgresql://user:pass@localhost:5432/test';
  process.env.JWT_SECRET ||= 'clock-route-secret-over-16-chars';
  ({ app } = await import('./app.js')); ({ signToken: sign } = await import('./auth.js'));
});
beforeEach(() => {
  vi.stubEnv('TIME_CONTROL', 'on'); setClockOffset(0); vi.resetAllMocks();
  jobs.release.mockResolvedValue({ count: 3 }); jobs.reminders.mockResolvedValue({ count: 2 }); jobs.retry.mockResolvedValue({ count: 0 });
});
afterEach(() => { setClockOffset(0); globalThis.Date = NativeDate; vi.unstubAllEnvs(); });
const token = (role: Role) => 'Bearer ' + sign({ id: role + '-user', email: 'staff@example.test', role });
describe('Manager platform time', () => {
  it('exposes uncached platform and real time to all clients', async () => {
    const r = await request(app).get('/api/time').expect(200);
    expect(r.body).toMatchObject({ enabled: true, offsetMinutes: 0, offsetMs: 0 });
    expect(r.headers['cache-control']).toBe('no-store');
  });
  it('requires authentication', async () => {
    await request(app).post('/api/manager/time').send({ offsetMinutes: 10 }).expect(401);
    expect(jobs.release).not.toHaveBeenCalled();
  });
  it.each([Role.PATIENT, Role.DOCTOR, Role.FRONT_DESK])('denies %s time changes', async role => {
    await request(app).post('/api/manager/time').set('Authorization', token(role)).send({ offsetMinutes: 10 }).expect(403);
    expect(clockOffsetMs()).toBe(0); expect(jobs.release).not.toHaveBeenCalled();
  });
  it('moves time and processes due rules against the chosen platform time', async () => {
    installAppClock();
    const r = await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ offsetMinutes: 90 }).expect(200);
    expect(r.body).toMatchObject({ offsetMinutes: 90, released: 3, reminders: 2, warnings: [] });
    expect(Date.parse(r.body.now) - Date.parse(r.body.realNow)).toBe(90 * 60_000);
    expect(jobs.release).toHaveBeenCalledWith(expect.any(Date));
    expect(Math.abs(jobs.release.mock.calls[0][0].getTime() - realNow() - 90 * 60_000)).toBeLessThan(100);
    expect(jobs.reminders).toHaveBeenCalledOnce(); expect(jobs.retry).toHaveBeenCalledOnce();
  });
  it('supports backwards adjustment and reset to real time', async () => {
    await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ offsetMinutes: -60 }).expect(200);
    const r = await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ offsetMinutes: 0 }).expect(200);
    expect(r.body.offsetMs).toBe(0); expect(r.body.now).toBe(r.body.realNow);
  });
  it('accepts an exact instant including the Almaty UTC offset', async () => {
    const at = new Date(realNow() + 24 * 60 * 60_000).toISOString();
    const r = await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ at }).expect(200);
    expect(Math.abs(Date.parse(r.body.now) - Date.parse(at))).toBeLessThan(100);
  });
  it.each([{}, { offsetMinutes: '10' }, { offsetMinutes: null }, { offsetMinutes: MAX_CLOCK_OFFSET_MS / 60_000 + 1 }, { at: 'invalid' }, { at: '2200-01-01T00:00:00Z' }, { offsetMinutes: 1, at: '2026-01-01T00:00:00Z' }])('rejects invalid input %j without changing time', async body => {
    await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send(body).expect(400);
    expect(clockOffsetMs()).toBe(0); expect(jobs.release).not.toHaveBeenCalled();
  });
  it('respects TIME_CONTROL=off', async () => {
    vi.stubEnv('TIME_CONTROL', 'off');
    await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ offsetMinutes: 10 }).expect(403);
    expect((await request(app).get('/api/time')).body.enabled).toBe(false);
    expect(jobs.release).not.toHaveBeenCalled();
  });
  it.each([-2, 2])('keeps reset-code validation on real time with a %i day shift', async days => {
    installAppClock(); setClockOffset(days * 24 * 60 * 60_000);
    accounts.user.findUnique.mockResolvedValue({ id: 'patient-1' });
    accounts.resetToken.findFirst.mockResolvedValue(null);
    await request(app).post('/api/auth/verify-reset-code').send({ email: 'patient@example.test', code: '123456' }).expect(400);
    const expiry = accounts.resetToken.findFirst.mock.calls[0][0].where.expiresAt.gt.getTime();
    expect(Math.abs(expiry - realNow())).toBeLessThan(100);
  });
  it('keeps password reset expiry and recovery cooldown on real time', async () => {
    installAppClock(); setClockOffset(2 * 24 * 60 * 60_000);
    accounts.resetToken.findFirst.mockResolvedValueOnce(null);
    await request(app).post('/api/auth/reset-password').send({ token: 'x'.repeat(32), password: 'NewPassword@123' }).expect(400);
    expect(Math.abs(accounts.resetToken.findFirst.mock.calls[0][0].where.expiresAt.gt.getTime() - realNow())).toBeLessThan(100);
    accounts.user.findUnique.mockResolvedValue({ id: 'patient-1' });
    accounts.resetToken.findFirst.mockResolvedValueOnce({ id: 'recent-code' });
    await request(app).post('/api/auth/forgot-password').send({ email: 'patient@example.test' }).expect(200);
    const since = accounts.resetToken.findFirst.mock.calls[1][0].where.createdAt.gt.getTime();
    expect(Math.abs(since - (realNow() - 60_000))).toBeLessThan(100);
  });
  it('rejects overlapping changes while due rules are still processing', async () => {
    let complete!: (value: { count: number }) => void;
    jobs.release.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
    const first = request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ offsetMinutes: 10 }).then(value => value);
    await vi.waitFor(() => expect(jobs.release).toHaveBeenCalledOnce());
    try {
      await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ offsetMinutes: 20 }).expect(409);
      expect(clockOffsetMs()).toBe(10 * 60_000);
    } finally { complete({ count: 0 }); }
    expect((await first).status).toBe(200);
  });
  it('reports partial processing failures without pretending the clock stayed unchanged', async () => {
    jobs.release.mockRejectedValue(new Error('database unavailable'));
    const r = await request(app).post('/api/manager/time').set('Authorization', token(Role.MANAGER)).send({ offsetMinutes: 10 }).expect(200);
    expect(r.body).toMatchObject({ offsetMinutes: 10, released: null, reminders: 2 });
    expect(r.body.warnings).toContain('Time changed, but missed-visit processing could not be confirmed.');
    expect(jobs.retry).toHaveBeenCalledOnce();
  });
});
