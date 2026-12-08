/** Process-local platform clock for classroom demonstrations. A restart resets it. */
const RealDate = Date;
let offsetMs = 0;
export const MAX_CLOCK_OFFSET_MS = 366 * 24 * 60 * 60_000;
export const timeControlEnabled = () => process.env.TIME_CONTROL !== 'off';
export const clockOffsetMs = () => timeControlEnabled() ? offsetMs : 0;
export const realNow = () => RealDate.now();

export function setClockOffset(ms: number) {
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_CLOCK_OFFSET_MS) throw new RangeError('Choose a time within 366 days of real time.');
  offsetMs = timeControlEnabled() ? Math.round(ms) : 0;
}

export function clockState() {
  const real = realNow();
  const offset = clockOffsetMs();
  return { now: new Date(real + offset).toISOString(), realNow: new Date(real).toISOString(), offsetMinutes: offset / 60_000, offsetMs: offset, enabled: timeControlEnabled() };
}

/** Business rules follow platform time; authentication explicitly uses realNow instead. */
export function installAppClock() {
  if ((globalThis.Date as unknown as { appClock?: boolean }).appClock) return;
  class AppDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(realNow() + clockOffsetMs());
      else super(...(args as [number]));
    }
    static now() { return realNow() + clockOffsetMs(); }
  }
  Object.defineProperty(AppDate, 'appClock', { value: true });
  globalThis.Date = AppDate as unknown as DateConstructor;
}
