export const NO_CHECKIN_GRACE_MS = 10 * 60_000;
export const WALK_IN_WINDOW_MS = 30 * 60_000;
export function getWalkInSlotStatus(visitStart: Date, now: Date): 'occupied' | 'booked' {
  // A slot starting exactly 30 minutes from now remains booked until arrival.
  return visitStart.getTime() - now.getTime() < WALK_IN_WINDOW_MS ? 'occupied' : 'booked';
}
