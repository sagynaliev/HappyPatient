import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { clockOffsetMs, clockState, installAppClock, MAX_CLOCK_OFFSET_MS, realNow, setClockOffset } from './clock';
const NativeDate = Date;
let auth: typeof import('./auth');
let secret: string;
beforeAll(async () => {
  process.env.DATABASE_URL ||= 'postgresql://user:pass@localhost:5432/test';
  process.env.JWT_SECRET ||= 'clock-test-secret-over-16-chars';
  auth = await import('./auth.js');
  secret = (await import('./config.js')).config.JWT_SECRET;
});
beforeEach(() => { vi.stubEnv('TIME_CONTROL', 'on'); setClockOffset(0); });
afterEach(() => { setClockOffset(0); globalThis.Date = NativeDate; vi.unstubAllEnvs(); });
describe('platform clock', () => {
  it('moves business time forward/back, preserves explicit dates, and resets', () => {
    installAppClock();
    for (const offset of [90 * 60_000, -60 * 60_000, 0]) {
      setClockOffset(offset);
      expect(Math.abs(Date.now() - realNow() - offset)).toBeLessThan(20);
      expect(Math.abs(new Date().getTime() - realNow() - offset)).toBeLessThan(20);
      expect(new Date('2026-01-01T00:00:00Z').toISOString()).toBe('2026-01-01T00:00:00.000Z');
    }
  });
  it('installs only once and reports precise server offset', () => {
    installAppClock(); const installed = Date; installAppClock(); expect(Date).toBe(installed);
    setClockOffset(12_345); const state = clockState();
    expect(Date.parse(state.now) - Date.parse(state.realNow)).toBe(12_345);
    expect(state.offsetMs).toBe(12_345);
  });
  it('uses real time while disabled and rejects invalid offsets', () => {
    vi.stubEnv('TIME_CONTROL', 'off'); setClockOffset(60_000);
    expect(clockOffsetMs()).toBe(0); expect(clockState().enabled).toBe(false);
    for (const value of [NaN, Infinity, MAX_CLOCK_OFFSET_MS + 1]) expect(() => setClockOffset(value)).toThrow();
  });
  it('does not expire existing sessions or issue shifted JWT timestamps', () => {
    const user = { id: 'manager-1', email: 'manager@example.test', role: Role.MANAGER };
    const token = auth.signToken(user); installAppClock(); setClockOffset(180 * 24 * 60 * 60_000);
    expect(auth.verifyToken(token).id).toBe(user.id);
    const issued = jwt.decode(auth.signToken(user)) as { iat: number };
    expect(Math.abs(issued.iat - realNow() / 1000)).toBeLessThan(2);
  });
  it('does not revive expired sessions when platform time goes backwards', () => {
    const token = jwt.sign({ id: 'manager-1', email: 'manager@example.test', role: Role.MANAGER, iat: Math.floor(realNow() / 1000) - 3600 }, secret, { expiresIn: 60 });
    installAppClock(); setClockOffset(-2 * 24 * 60 * 60_000);
    expect(() => auth.verifyToken(token)).toThrow('jwt expired');
  });
});
