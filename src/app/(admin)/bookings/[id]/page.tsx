import { notFound } from "next/navigation";
import { z } from "zod";
import BookingDetails from "@/components/main/bookings/booking-details";
import BookingPageEditor from "@/components/main/bookings/booking-page-editor";
import { loadBookingData } from "../load-booking-data";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/require-staff";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const booking = await getDb().booking.findUnique({
    where: { id },
    select: { customer: { select: { name: true } } },
  });
  if (!booking) notFound();
  return { title: `${booking.customer.name} · #${id.slice(0, 8).toUpperCase()} | TOP RIDE` };
}

export default async function BookingPage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
  params: Promise<{ id: string }>;
}) {
  await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { mode } = await searchParams;
  if (mode === "edit" || mode === "extend") {
    const { rows, customers, equipment } = await loadBookingData(id);
    const [row] = rows;
    if (!row) notFound();
    if (!row.archivedAt && (row.status === "RESERVED" || row.status === "ISSUED")) {
      return <BookingPageEditor booking={row} customers={customers} equipment={equipment} mode={mode} />;
    }
    return <BookingDetails fullPage booking={row} />;
  }

  const booking = await getDb().booking.findUnique({
    where: { id },
    omit: { createdAt: true, updatedAt: true },
    include: {
      photo: { select: { id: true } },
      payments: { where: { voidedAt: null }, select: { kind: true, amount: true } },
      customer: { select: { name: true, phone: true } },
      items: {
        orderBy: { equipmentCode: "asc" },
        include: { equipment: { select: { size: true } } },
      },
    },
  });
  if (!booking) notFound();
  const { customer, payments, items, startDate, endDate, archivedAt, ...rest } =
    booking;
  return (
    <BookingDetails
      fullPage
      booking={{
        ...rest,
        archivedAt: archivedAt?.toISOString() ?? null,
        netPaid: payments.reduce(
          (sum, p) => sum + (p.kind === "PAYMENT" ? p.amount : -p.amount),
          0,
        ),
        customerName: customer.name,
        customerPhone: customer.phone,
        startDate: startDate.toISOString().slice(0, 10),
        endDate: endDate.toISOString().slice(0, 10),
        items: items.map(
          ({ equipment, equipmentCode, equipmentName, ...line }) => ({
            ...line,
            code: equipmentCode,
            name: equipmentName,
            size: equipment.size,
          }),
        ),
      }}
    />
  );
}
