import { getBelgradeDate } from "./today";
import { freeProtection, isProtection } from "@/lib/equipment/protection";
import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";

import { calculateRental } from "./pricing";
import type { BookingErrorCode, CreateBookingInput } from "./schema";

export class BookingError extends Error {
  constructor(public readonly code: BookingErrorCode) {
    super(code);
    this.name = "BookingError";
  }
}

export async function createBookingRecord(
  values: CreateBookingInput,
  staffId: string,
): Promise<string> {
  const db = getDb();

  const startDate = new Date(`${values.startDate}T00:00:00.000Z`);
  const endDate = new Date(`${values.endDate}T00:00:00.000Z`);

  const equipmentIds = values.items.map((item) => item.equipmentId);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await db.$transaction(
        async (tx) => {
          const customer = await tx.customer.findUnique({
            where: { id: values.customerId },
            select: { id: true, mergedIntoId: true },
          });

          if (!customer || customer.mergedIntoId) {
            throw new BookingError("customerMissing");
          }

          const equipment = await tx.equipment.findMany({
            where: {
              id: { in: equipmentIds },
            },
            select: {
              id: true,
              code: true,
              name: true,
              dailyRate: true,
              pooled: true,
              tariff: true,
              status: true,
            },
          });

          if (
            equipment.length !== equipmentIds.length ||
            equipment.some((item) => item.status !== "READY")
          ) {
            throw new BookingError("equipmentUnavailable");
          }

          if (
            values.items.some(
              (item) =>
                (item.quantity ?? 1) !== 1 &&
                !equipment.find((record) => record.id === item.equipmentId)
                  ?.pooled,
            )
          ) {
            throw new BookingError("invalid");
          }

          const overlap = await tx.bookingItem.findFirst({
            where: {
              equipmentId: {
                in: equipment
                  .filter((item) => !item.pooled)
                  .map((item) => item.id),
              },
              booking: {
                status: {
                  in: ["RESERVED", "ISSUED"],
                },
                startDate: { lte: endDate },
                endDate: { gte: startDate },
              },
            },
            select: { id: true },
          });

          if (overlap) {
            throw new BookingError("datesUnavailable");
          }

          const protectionItems = values.items.flatMap((item) => {
            const record = equipment.find((entry) => entry.id === item.equipmentId);
            return record && isProtection(record.tariff)
              ? [{ tariff: record.tariff, quantity: item.quantity ?? 1 }]
              : [];
          });
          await checkProtectionStock(tx, protectionItems, values, getBelgradeDate());

          const selectedItems = values.items.map((item) => {
            const record = equipment.find(
              (entry) => entry.id === item.equipmentId,
            );

            if (!record) {
              throw new BookingError("equipmentUnavailable");
            }

            return {
              ...item,
              dailyRate: item.dailyRate ?? record.dailyRate,
              equipmentCode: record.code,
              equipmentName: record.name,
            };
          });

          let pricing: ReturnType<typeof calculateRental>;
          try {
            pricing = calculateRental({
              startDate: values.startDate,
              endDate: values.endDate,
              travelDay: values.travelDay,
              discountDays: values.discountDays ?? 0,
              discountPercent: values.discountPercent,
              discountFixed: values.discountFixed,
              items: selectedItems,
            });
          } catch (error) {
            if (
              error instanceof Error &&
              error.message === "DISCOUNT_EXCEEDS_SUBTOTAL"
            ) {
              throw new BookingError("discountExceedsTotal");
            }
            throw error;
          }

          // Денежные поля в PostgreSQL имеют тип Int.
          if (pricing.standardSubtotal > 2_147_483_647) {
            throw new BookingError("amountTooLarge");
          }

          const booking = await tx.booking.create({
            data: {
              customerId: values.customerId,
              createdById: staffId,
              startDate,
              endDate,
              status: "RESERVED",
              travelDay: values.travelDay,
              discountDays: values.discountDays ?? 0,
              discountPercent: values.discountPercent,
              paidDays: pricing.paidDays,
              subtotal: pricing.subtotal,
              discountAmount: pricing.discountAmount,
              total: pricing.total,
              notes: values.notes,
              photo: values.photo
                ? { create: { jpeg: Buffer.from(values.photo, "base64") } }
                : undefined,
              items: {
                create: selectedItems.map((item, index) => ({
                  equipmentId: item.equipmentId,
                  equipmentCode: item.equipmentCode,
                  equipmentName: item.equipmentName,
                  dailyRate: item.dailyRate,
                  complimentary: item.complimentary,
                  quantity: item.quantity ?? 1,
                  amount: pricing.lines[index].amount,
                })),
              },
            },
            select: { id: true },
          });

          await tx.bookingEvent.create({
            data: {
              bookingId: booking.id,
              actorId: staffId,
              kind: "CREATED",
              bookingVersion: 1,
            },
          });
          return booking.id;
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 10000,
        },
      );
    } catch (error) {
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";

      if (!retryable) {
        throw error;
      }

      if (attempt === 2) {
        throw new BookingError("busy");
      }
    }
  }

  throw new BookingError("busy");
}

export async function checkProtectionStock(
  tx: Prisma.TransactionClient,
  items: { tariff: string; quantity: number }[],
  { startDate, endDate }: Pick<CreateBookingInput, "startDate" | "endDate">,
  today: string,
  editingId?: string,
) {
  if (!items.length) return;
  const requested = new Map<string, number>();
  for (const { tariff, quantity } of items) {
    requested.set(tariff, (requested.get(tariff) ?? 0) + quantity);
  }
  const tariffs = [...requested.keys()];
  const limits = await tx.tariffRate.findMany({
    where: { code: { in: tariffs } },
    select: { code: true, stockLimit: true },
  });
  const reservations = await tx.bookingItem.findMany({
    where: {
      equipment: { tariff: { in: tariffs } },
      booking: {
        archivedAt: null,
        OR: [
          { status: "ISSUED" },
          {
            status: "RESERVED",
            startDate: { lte: new Date(endDate) },
            endDate: { gte: new Date(startDate) },
          },
        ],
      },
    },
    select: {
      quantity: true,
      bookingId: true,
      equipment: { select: { tariff: true } },
      booking: { select: { startDate: true, endDate: true, status: true } },
    },
  });
  for (const [tariff, quantity] of requested) {
    const limit = limits.find((row) => row.code === tariff)?.stockLimit ?? 4;
    const rows = reservations
      .filter((row) => row.equipment.tariff === tariff)
      .map(({ booking, bookingId, quantity }) => ({
        bookingId,
        quantity,
        status: booking.status,
        startDate: booking.startDate.toISOString().slice(0, 10),
        endDate: booking.endDate.toISOString().slice(0, 10),
      }));
    if (quantity > freeProtection(limit, rows, startDate, endDate, editingId, today)) {
      throw new BookingError("datesUnavailable");
    }
  }
}
