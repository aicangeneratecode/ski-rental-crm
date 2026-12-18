import { getBelgradeDate } from "@/lib/bookings/today";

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
  today = getBelgradeDate(),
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
    const issued = r.status === "ISSUED";
    const from = issued && r.startDate > today ? today : r.startDate;
    // Only an already overdue issue has no reliable return date.
    const until = issued && r.endDate < today ? end : r.endDate;
    if (until < start || from > end) continue;
    const qty = r.quantity ?? 1;
    add(Date.parse(from < start ? start : from), qty);
    add(Date.parse(until > end ? end : until) + 86400000, -qty);
  }
  let current = 0;
  for (const day of [...changes.keys()].sort((a, b) => a - b)) {
    current += changes.get(day)!;
    peak = Math.max(peak, current);
  }
  return Math.max(0, limit - peak);
}
