import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { buildDays, type ReportPeriod } from "./report-data";

// Outstanding now, on rentals overlapping the selected period. Future reservations
// have a balance, but do not represent a debt until equipment has been issued.
export async function loadDebt(period?: ReportPeriod) {
  const dates = period
    ? Prisma.sql`AND b."startDate"<=${period.to}::date AND b."endDate">=${period.from}::date`
    : Prisma.empty;
  const [row] = await getDb().$queryRaw<{ amount: bigint }[]>`
 SELECT COALESCE(SUM(GREATEST(0,b.total-COALESCE(p.paid,0))),0)::bigint AS amount FROM "Booking" b
 LEFT JOIN (SELECT "bookingId", SUM(CASE WHEN kind='PAYMENT' THEN amount ELSE -amount END) AS paid
 FROM "Payment" WHERE "voidedAt" IS NULL GROUP BY "bookingId") p ON p."bookingId"=b.id
 WHERE b.status IN ('ISSUED','RETURNED') ${dates}`;
  return Number(row.amount);
}

export async function loadOverview(today: string) {
  const db = getDb();
  const day = new Date(today + "T00:00:00Z");
  const from = new Date(day.getTime() - 29 * 86400000)
    .toISOString()
    .slice(0, 10);
  const [debt, issued, returns, events, activity] = await Promise.all([
    loadDebt(),
    db.bookingItem.aggregate({
      _sum: { quantity: true },
      where: { booking: { status: "ISSUED", archivedAt: null } },
    }),
    db.booking.findMany({
      where: { archivedAt: null, status: "ISSUED", endDate: { gte: day } },
      orderBy: [{ endDate: "asc" }, { id: "asc" }],
      take: 5,
      select: {
        id: true,
        endDate: true,
        customer: { select: { name: true } },
        items: { select: { quantity: true } },
      },
    }),
    db.bookingEvent.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
      select: {
        id: true,
        kind: true,
        createdAt: true,
        bookingId: true,
        booking: { select: { customer: { select: { name: true } } } },
      },
    }),
    db.$queryRaw<{ day: string; net: bigint; bookings: bigint }[]>`
 WITH bounds AS (SELECT
 (${from}::date::timestamp AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'UTC' AS first,
 ((${today}::date+1)::timestamp AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'UTC' AS last)
 SELECT (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Belgrade')::date::text AS day,
 SUM(net)::bigint AS net,SUM(count)::bigint AS bookings FROM (
 SELECT "createdAt", CASE WHEN kind='PAYMENT' THEN amount ELSE -amount END AS net, 0 AS count
 FROM "Payment",bounds WHERE "voidedAt" IS NULL AND "createdAt">=first AND "createdAt"<last
 UNION ALL
 SELECT "createdAt", 0, 1 FROM "Booking",bounds WHERE "createdAt">=first AND "createdAt"<last
 ) entries GROUP BY 1`,
  ]);
  const days = buildDays({ from, to: today, days: 30 }).map(({ day }) => {
    const row = activity.find((r) => r.day === day);
    return {
      day,
      net: Number(row?.net ?? 0),
      bookings: Number(row?.bookings ?? 0),
    };
  });
  return {
    debt,
    issued: issued._sum.quantity ?? 0,
    days,
    returns: returns.map((r) => ({
      id: r.id,
      name: r.customer.name,
      date: r.endDate.toISOString().slice(0, 10),
      count: r.items.reduce((n, i) => n + i.quantity, 0),
    })),
    events: events.map((e) => ({
      id: e.id,
      kind: e.kind,
      bookingId: e.bookingId,
      name: e.booking.customer.name,
      time: e.createdAt.toISOString(),
    })),
  };
}
export type Overview = Awaited<ReturnType<typeof loadOverview>>;
