"use server";

import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/require-staff";
import { readWorkspaceSettings } from "@/lib/settings/workspace";

export async function getBookingCard(id: string) {
  await requireStaff();
  if (!z.uuid().safeParse(id).success) return null;
  const [booking, settings] = await Promise.all([
    getDb().booking.findUnique({
      where: { id },
      select: {
        customer: { select: { name: true } },
        status: true,
        startDate: true,
        endDate: true,
        paidDays: true,
        discountAmount: true,
        discountDays: true,
        travelDay: true,
        total: true,
        payments: { select: { amount: true, kind: true } },
        items: {
          orderBy: { equipmentCode: "asc" },
          select: {
            equipmentName: true,
            equipment: { select: { size: true } },
            quantity: true,
            complimentary: true,
            amount: true,
          },
        },
      },
    }),
    readWorkspaceSettings(),
  ]);
  if (!booking) return null;

  const { customer, payments, startDate, endDate, ...details } = booking;
  return {
    ...details,
    reference: id.slice(0, 8).toUpperCase(),
    name: customer.name,
    start: startDate.toISOString().slice(0, 10),
    end: endDate.toISOString().slice(0, 10),
    paid: payments.reduce(
      (sum, p) => sum + (p.kind === "PAYMENT" ? p.amount : -p.amount),
      0,
    ),
    address: settings.contactAddress || "Vojislava Ilića 102a, Beograd",
    phone: settings.contactPhone || "+381 62 125 5039",
  };
}
