"use server";

import { z } from "zod";
import { getDb } from "@/lib/db";
import { bookingCategoryOrder } from "@/lib/equipment/tariffs";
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
        discountPercent: true,
        subtotal: true,
        discountDays: true,
        travelDay: true,
        total: true,
        payments: { where: { voidedAt: null }, select: { amount: true, kind: true } },
        items: {
          orderBy: { equipmentCode: "asc" },
          select: {
            equipmentName: true,
            equipment: { select: { size: true, tariff: true } },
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
  const grouped = new Map<string, (typeof details.items)[number]>();
  for (const item of details.items) {
    const key = JSON.stringify([
      item.equipmentName,
      item.equipment.size,
      item.equipment.tariff,
      item.complimentary,
    ]);
    const previous = grouped.get(key);
    if (previous) {
      grouped.set(key, {
        ...previous,
        quantity: previous.quantity + item.quantity,
        amount: previous.amount + item.amount,
      });
    } else {
      grouped.set(key, { ...item });
    }
  }
  const items = [...grouped.values()].sort((a, b) => {
    const category = bookingCategoryOrder(a.equipment.tariff) - bookingCategoryOrder(b.equipment.tariff);
    if (category) return category;
    const unitPriceA = a.quantity > 0 ? a.amount / a.quantity : a.amount;
    const unitPriceB = b.quantity > 0 ? b.amount / b.quantity : b.amount;
    return unitPriceA - unitPriceB || a.equipmentName.localeCompare(b.equipmentName, "ru");
  });
  return {
    ...details,
    items,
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
