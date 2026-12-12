import { notFound } from "next/navigation";
import { z } from "zod";
import BookingDetails from "@/components/main/bookings/booking-details";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/require-staff";

export const dynamic = "force-dynamic";
export default async function BookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const booking = await getDb().booking.findUnique({
    where: { id },
    omit: { createdAt: true, updatedAt: true },
    include: {
      payments: { select: { kind: true, amount: true } },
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
