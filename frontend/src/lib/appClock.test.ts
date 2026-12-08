import { afterEach, describe, expect, it, vi } from 'vitest';
import { appClockOffsetMinutes, syncAppClock, updateAppClock } from './appClock';
const NativeDate = Date;
afterEach(() => { updateAppClock({ offsetMs: 0 }); globalThis.Date = NativeDate; vi.unstubAllGlobals(); });
describe('browser platform clock', () => {
  it('preserves sub-minute precision and resets an already shifted clock', () => {
    const changed = vi.fn(); window.addEventListener('hp:clock-change', changed);
    try {
      updateAppClock({ offsetMs: 90_500 });
      expect(appClockOffsetMinutes()).toBe(90_500 / 60_000);
      expect(Math.abs(Date.now() - NativeDate.now() - 90_500)).toBeLessThan(20);
      updateAppClock({ offsetMs: 0 });
      expect(appClockOffsetMinutes()).toBe(0);
      expect(Math.abs(Date.now() - NativeDate.now())).toBeLessThan(20);
      expect(changed).toHaveBeenCalledTimes(2);
    } finally { window.removeEventListener('hp:clock-change', changed); }
  });
  it('applies disabled and zero-offset responses on synchronization', async () => {
    updateAppClock({ offsetMinutes: 10 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ offsetMs: 0, enabled: false }) }));
    await syncAppClock(); expect(appClockOffsetMinutes()).toBe(0);
  });
  it('ignores invalid offsets and preserves the last clock on network failure', async () => {
    updateAppClock({ offsetMinutes: 10 }); updateAppClock({ offsetMs: NaN });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await syncAppClock(); expect(appClockOffsetMinutes()).toBe(10);
  });
});
