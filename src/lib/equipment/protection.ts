export const protectionCodes = [
  "protection-top",
  "protection-bottom",
  "kneepads",
] as const;
export function isProtection(code: string) {
  return protectionCodes.some((c) => c === code);
}
interface Reservation {
  startDate: string;
  endDate: string;
  status?: string;
  quantity?: number;
  bookingId?: string;
}
// Mirror the reservation checks: use peak simultaneous occupancy, not the
// sum of all reservations touching the range. The transaction remains authoritative.
export function freeProtection(
  limit: number,
  reservations: Reservation[],
  start: string,
  end: string,
  editingId?: string,
) {
  let peak = 0;
  const changes = new Map<number, number>();
  function add(day: number, n: number) {
    changes.set(day, (changes.get(day) ?? 0) + n);
  }
  for (const r of reservations) {
    if (
      (editingId && editingId === r.bookingId) ||
      !(r.status === "ISSUED" || r.status === "RESERVED")
    )
      continue;
    const held = r.status === "ISSUED" && r.endDate < start;
    if (!held && (r.endDate < start || r.startDate > end)) continue;
    const qty = r.quantity ?? 1;
    add(Date.parse(held || r.startDate < start ? start : r.startDate), qty);
    add(Date.parse(held || r.endDate > end ? end : r.endDate) + 86400000, -qty);
  }
  let current = 0;
  for (const day of [...changes.keys()].sort((a, b) => a - b)) {
    current += changes.get(day)!;
    peak = Math.max(peak, current);
  }
  return Math.max(0, limit - peak);
}
