"use server";

import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/require-staff";
import { z } from "zod";

export async function quickSearch(value: string) {
  await requireStaff();
  const parsed = z.string().trim().min(2).max(80).safeParse(value);
  if (!parsed.success) return [];
  const db = getDb();
  const q = parsed.data.replace(/^#/, "");
  if (q.length < 2) return [];
  const person = {
    mergedIntoId: null,
    OR: [
      { name: { contains: q, mode: "insensitive" as const } },
      { phone: { contains: q } },
    ],
  };
  const [customers, bookings] = await Promise.all([
    db.customer.findMany({
      where: person,
      select: { id: true, name: true, phone: true },
      orderBy: { name: "asc" },
      take: 4,
    }),
    db.$queryRaw<{ id: string; name: string; startDate: string }[]>`
 SELECT b.id,c.name,b."startDate"::text AS "startDate"
 FROM "Booking" b JOIN "Customer" c ON c.id=b."customerId"
 WHERE b."archivedAt" IS NULL AND
 (position(lower(${q}) in lower(b.id::text))=1 OR position(lower(${q}) in lower(c.name))>0 OR position(${q} in c.phone)>0)
 ORDER BY b."createdAt" DESC LIMIT 5`,
  ]);
  return [
    ...customers.map((c) => ({
      href: "/customers?id=" + c.id,
      name: c.name,
      info: c.phone,
      kind: "customers" as const,
    })),
    ...bookings.map((b) => ({
      href: "/bookings/" + b.id,
      name: b.name,
      info:
        "#" +
        b.id.slice(0, 8) +
        " · " +
        b.startDate.split("-").reverse().join("."),
      kind: "bookings" as const,
    })),
  ];
}
