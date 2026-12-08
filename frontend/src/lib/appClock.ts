/**
 * Website side of the demo clock: reads the server's app time once at start-up and shifts the browser's
 * Date by the same offset, so screens that compare with "now" agree with the server.
 */
import { API_URL } from "./api";

const RealDate = Date;
let offsetMs = 0;

export const appClockOffsetMinutes = () => offsetMs / 60_000;

/** Apply a server response, including reset-to-zero, without changing the device clock. */
export function updateAppClock(state: { offsetMs?: number; offsetMinutes?: number; enabled?: boolean }) {
  const next = state.enabled === false ? 0 : state.offsetMs ?? (state.offsetMinutes ?? 0) * 60_000;
  if (!Number.isFinite(next)) return;
  const changed = next !== offsetMs;
  offsetMs = next;
  if (offsetMs) install();
  if (changed) window.dispatchEvent(new Event("hp:clock-change"));
}

function install() {
  if ((globalThis.Date as unknown as { appClock?: boolean }).appClock) return;
  class AppDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(RealDate.now() + offsetMs);
      else super(...(args as [number]));
    }
    static now() {
      return RealDate.now() + offsetMs;
    }
  }
  Object.defineProperty(AppDate, "appClock", { value: true });
  globalThis.Date = AppDate as unknown as DateConstructor;
}

/** Never blocks start-up for long: without an answer the site keeps real time. */
export async function syncAppClock() {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(`${API_URL}/time`, { signal: controller.signal, cache: "no-store" });
    if (response.ok) updateAppClock(await response.json());
  } catch {
    // Keep the last known clock during a temporary network error.
  } finally { window.clearTimeout(timer); }
}
