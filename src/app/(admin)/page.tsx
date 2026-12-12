import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import ComponentCard from "@/components/common/component-card";
import {loadOverview} from "@/lib/reports/overview";
import TodayDashboard from "@/components/main/today";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/require-staff";
import { getBelgradeDate } from "@/lib/bookings/today";
import type { BookingRow } from "@/lib/bookings/types";

export const metadata: Metadata = {
  title: "Сегодня | TOP RIDE",
};

export const dynamic = "force-dynamic";

async function loadRows(today: string): Promise<(BookingRow & { netPaid: number })[]> {
  const day = new Date(`${today}T00:00:00.000Z`);

  const bookings = await getDb().booking.findMany({
    where: {
      archivedAt: null,
      OR: [
        {
          status: "RESERVED",
          startDate: { lte: day },
        },
        {
          status: "ISSUED",
          endDate: { lte: day },
        },
      ],
    },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
    select: {
      id: true,
      version: true,
        customerId: true,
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
      payments: { select: { amount: true, kind: true } },
      notes: true,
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
  });

  return bookings.map((booking) => ({
    id: booking.id,
    version: booking.version,
    customerId: booking.customerId,
    customerName: booking.customer.name,
    customerPhone: booking.customer.phone,
    startDate: booking.startDate.toISOString().slice(0, 10),
    endDate: booking.endDate.toISOString().slice(0, 10),
    status: booking.status,
    paidDays: booking.paidDays,
    travelDay: booking.travelDay,
    discountDays: booking.discountDays,
      discountPercent: booking.discountPercent,
    subtotal: booking.subtotal,
    discountAmount: booking.discountAmount,
    total: booking.total,
    netPaid: booking.payments.reduce((sum, p) => sum + (p.kind === "PAYMENT" ? p.amount : -p.amount), 0),
    notes: booking.notes,
    items: booking.items.map((item) => ({
      id: item.id,
      code: item.equipmentCode,
      name: item.equipmentName,
      size: item.equipment.size,
      quantity: item.quantity,
      complimentary: item.complimentary,
      dailyRate: item.dailyRate,
      amount: item.amount,
    })),
  }));
}

export default async function Page() {
  await requireStaff();
  setRequestLocale("ru");

  const t = await getTranslations("todayLive");
  const today = getBelgradeDate();
  const [rows,overview]=await Promise.all([loadRows(today).catch(()=>null),loadOverview(today).catch(error=>{console.error("Overview unavailable",error);return null})]);

  if (rows === null) {
    return (
      <ComponentCard title={t("offlineTitle")}>
        <p className="text-sm text-gray-500">{t("offlineBody")}</p>
      </ComponentCard>
    );
  }

  return <TodayDashboard overview={overview} rows={rows} today={today} />;
}
