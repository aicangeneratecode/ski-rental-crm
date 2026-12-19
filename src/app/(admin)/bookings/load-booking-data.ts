import {readTariffRates} from "@/lib/equipment/tariff-settings";
import {isProtection} from "@/lib/equipment/protection";
import { getDb } from "@/lib/db";

function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

export async function loadBookingData(id?: string) {
  const db = getDb();

  const [customers, equipment, bookings,rates] = await Promise.all([
    db.customer.findMany({
      where: { mergedIntoId: null },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        phone: true,
      },
    }),
    db.equipment.findMany({
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        size: true,
        dailyRate: true,
        tariff: true,
        pooled: true,
        status: true,
        bookingItems: {
          where: {
            booking: {
              status: { in: ["RESERVED", "ISSUED"] },
              archivedAt:null,
            },
          },
          select: {
            quantity:true,
            booking: {
              select: {
                id: true,
                status: true,
                startDate: true,
                endDate: true,
              },
            },
          },
        },
      },
    }),
    db.booking.findMany({
      where: id ? { id } : undefined,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        version: true,
        customerId: true,
        createdAt: true,
        archivedAt: true,
        startDate: true,
        endDate: true,
        status: true,
        paidDays: true,
        travelDay: true,
        discountDays: true,
        discountPercent: true,
        subtotal: true,
        discountAmount: true,
        total: true,
        notes: true,
        photo: { select: { id: true } },
        payments: { where: { voidedAt: null },
          select: {
            kind: true,
            amount: true,
          },
        },
        customer: {
          select: {
            name: true,
            phone: true,
          },
        },
        items: {
          orderBy: { equipmentCode: "asc" },
          select: {
            id: true,
            equipmentId: true,
            equipmentCode: true,
            quantity: true,
            equipmentName: true,
            equipment: { select: { size: true } },
            complimentary: true,
            dailyRate: true,
            amount: true,
          },
        },
      },
    }),
    readTariffRates(),
  ]);

  return {
    customers,
    equipment: equipment.map((item) => ({
      id: item.id,
      code: item.code,
      name: item.name,
      size: item.size,
      dailyRate: item.dailyRate,
      tariff: item.tariff,
      pooled: item.pooled,
      status: item.status,
      stockLimit:isProtection(item.tariff)?rates.find(r=>r.code===item.tariff)?.stockLimit??4:undefined,
      reservations: item.bookingItems.map(({ booking,quantity }) => ({
        quantity,
        bookingId: booking.id,
        status: booking.status,
        startDate: dateOnly(booking.startDate),
        endDate: dateOnly(booking.endDate),
      })),
    })),
    rows: bookings.map((booking) => ({
      id: booking.id,
      version: booking.version,
      customerId: booking.customerId,
      createdAt: booking.createdAt.toISOString(),
      archivedAt: booking.archivedAt?.toISOString() ?? null,
      customerName: booking.customer.name,
      customerPhone: booking.customer.phone,
      startDate: dateOnly(booking.startDate),
      endDate: dateOnly(booking.endDate),
      status: booking.status,
      paidDays: booking.paidDays,
      travelDay: booking.travelDay,
      discountDays: booking.discountDays,
      discountPercent: booking.discountPercent,
      subtotal: booking.subtotal,
      discountAmount: booking.discountAmount,
      total: booking.total,
      notes: booking.notes,
      photo: booking.photo,
      netPaid: booking.payments.reduce(
        (sum, payment) =>
          sum + (payment.kind === "PAYMENT" ? payment.amount : -payment.amount),
        0,
      ),
      items: booking.items.map((item) => ({
        id: item.id,
        equipmentId: item.equipmentId,
        code: item.equipmentCode,
        name: item.equipmentName,
        size: item.equipment.size,
        quantity: item.quantity,
        complimentary: item.complimentary,
        dailyRate: item.dailyRate,
        amount: item.amount,
      })),
    })),
  };
}
