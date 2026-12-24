import { Prisma } from "@/generated/prisma/client";
import { isProtection } from "@/lib/equipment/protection";
import { getDb } from "@/lib/db";
import { getBelgradeDate } from "./today";
import type { BookingAction, StatusError } from "./status-schema";

export class StatusChangeError extends Error {
  constructor(public readonly code: StatusError) {
    super(code);
    this.name = "StatusChangeError";
  }
}

/** Single transactional implementation shared by the app and database integration tests. */
export async function changeBookingStatusRecord(
  id: string,
  version: number,
  action: BookingAction,
  staffId: string,
  today = getBelgradeDate(),
  reason = "",
  debt = 0,
  method: "CASH" | "CARD" | "TRANSFER" = "CASH",
  actionDate?: string,
): Promise<void> {
  const operationDate = actionDate ?? today;
  const expectedStatus = action === "return" ? "ISSUED" : "RESERVED";
  const nextStatus =
    action === "issue"
      ? "ISSUED"
      : action === "return"
        ? "RETURNED"
        : "CANCELLED";

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await getDb().$transaction(
        async (tx) => {
          const booking = await tx.booking.findUnique({
            where: { id },
            select: {
              status: true,
              version: true,
              startDate: true,
              endDate: true,
              archivedAt: true,
              total: true,
              items: {
                select: {
                  equipmentId: true,
                  quantity: true,
                  equipment: {
                    select: { status: true, pooled: true, tariff: true },
                  },
                },
              },
            },
          });

          if (
            !booking ||
            booking.archivedAt ||
            booking.version !== version ||
            booking.status !== expectedStatus
          ) {
            throw new StatusChangeError("conflict");
          }

          if (action === "issue") {
            const start = booking.startDate.toISOString().slice(0, 10);
            const end = booking.endDate.toISOString().slice(0, 10);
            if (operationDate > end) throw new StatusChangeError("outsideDates");
            if (operationDate < start) {
              // One-day early pickup only, by explicit reason and with stock availability.
              const previousDay = new Date(
                Date.parse(start + "T00:00:00Z") - 86_400_000,
              )
                .toISOString()
                .slice(0, 10);
              if (operationDate < previousDay)
                throw new StatusChangeError("outsideDates");
              if (reason.trim().length < 8)
                throw new StatusChangeError("earlyReasonRequired");
            }
            if (booking.items.length === 0) {
              throw new StatusChangeError("equipmentUnavailable");
            }

            // Reconcile stale equipment status against the latest physical
            // handover event. A CHECK_IN proves the previous customer returned
            // this item even if their booking was never closed in the CRM.
            for (const item of booking.items) {
              if (item.equipment.pooled || item.equipment.status === "READY") continue;
              const latestMovement = await tx.equipmentMaintenance.findFirst({
                where: { equipmentId: item.equipmentId },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                select: { kind: true },
              });
              if (latestMovement?.kind !== "CHECK_IN") {
                // For a historical rental, a previous booking that had
                // already ended by the entered handover date is stale
                // occupancy, not a current physical conflict.
                const endedBooking = await tx.bookingItem.findFirst({
                  where: {
                    equipmentId: item.equipmentId,
                    booking: {
                      id: { not: id },
                      status: "ISSUED",
                      endDate: { lt: new Date(operationDate + "T00:00:00Z") },
                    },
                  },
                  select: { id: true },
                });
                if (!endedBooking) throw new StatusChangeError("equipmentUnavailable");
              }
              await tx.equipment.updateMany({
                where: { id: item.equipmentId, status: item.equipment.status },
                data: { status: "READY", version: { increment: 1 } },
              });
            }

            // Actual handover can differ from the reserved dates. Recheck the
            // shared stock inside this transaction, before recording any payment.
            const requested = new Map<string, number>();
            for (const { equipment, quantity } of booking.items) {
              if (isProtection(equipment.tariff)) {
                requested.set(
                  equipment.tariff,
                  (requested.get(equipment.tariff) ?? 0) + quantity,
                );
              }
            }
            if (requested.size) {
              const codes = [...requested.keys()];
              const day = new Date(operationDate + "T00:00:00Z");
              const limits = await tx.tariffRate.findMany({
                where: { code: { in: codes } },
                select: { code: true, stockLimit: true },
              });
              const occupied = await tx.bookingItem.findMany({
                where: {
                  equipment: { tariff: { in: codes } },
                  booking: {
                    archivedAt: null,
                    id: { not: id },
                    OR: [
                      { status: "ISSUED" },
                      {
                        status: "RESERVED",
                        startDate: { lte: day },
                        endDate: { gte: day },
                      },
                    ],
                  },
                },
                select: {
                  equipment: { select: { tariff: true } },
                  quantity: true,
                  booking: { select: { status: true } },
                },
              });
              for (const [code, count] of requested) {
                const limit =
                  limits.find((l) => l.code === code)?.stockLimit ?? 4;
                const used = occupied.filter(
                  (item) => item.equipment.tariff === code,
                );
                const inUse = used.reduce(
                  (sum, item) =>
                    sum +
                    (item.booking.status === "ISSUED" ? item.quantity : 0),
                  0,
                );
                if (count > limit)
                  throw new StatusChangeError("equipmentUnavailable");
                if (count + inUse > limit)
                  throw new StatusChangeError("stillIssued");
                if (
                  operationDate < start &&
                  used.reduce((sum, item) => sum + item.quantity, count) > limit
                )
                  throw new StatusChangeError("equipmentReservedToday");
              }
            }

            const issuedItems = await tx.bookingItem.findMany({
              where: {
                equipmentId: {
                  in: booking.items
                    .filter((item) => !item.equipment.pooled)
                    .map((item) => item.equipmentId),
                },
                booking: { id: { not: id }, status: "ISSUED" },
              },
              select: {
                id: true,
                equipmentId: true,
                booking: { select: { endDate: true } },
              },
            });
            for (const issuedItem of issuedItems) {
              const latestMovement = await tx.equipmentMaintenance.findFirst({
                where: { equipmentId: issuedItem.equipmentId },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                select: { kind: true },
              });
              const previousBookingEnded =
                issuedItem.booking.endDate.toISOString().slice(0, 10) < operationDate;
              if (latestMovement?.kind !== "CHECK_IN" && !previousBookingEnded) {
                throw new StatusChangeError("stillIssued");
              }
            }
            if (operationDate < start) {
              const otherReservationToday = await tx.bookingItem.findFirst({
                where: {
                  equipmentId: {
                    in: booking.items
                      .filter((item) => !item.equipment.pooled)
                      .map((item) => item.equipmentId),
                  },
                  booking: {
                    id: { not: id },
                    status: "RESERVED",
                    startDate: { lte: new Date(operationDate + "T00:00:00Z") },
                    endDate: { gte: new Date(operationDate + "T00:00:00Z") },
                  },
                },
                select: { id: true },
              });
              if (otherReservationToday)
                throw new StatusChangeError("equipmentReservedToday");
            }
          }

          const result = await tx.booking.updateMany({
            where: { id, version, status: expectedStatus, archivedAt: null },
            data: { status: nextStatus, version: { increment: 1 } },
          });
          if (result.count !== 1) throw new StatusChangeError("conflict");

          if (action === "issue" || action === "return") {
            if (action === "issue") {
              const payments = await tx.payment.findMany({
                where: { bookingId: id, voidedAt: null },
                select: { kind: true, amount: true },
              });
              const netPaid = payments.reduce(
                (sum, p) => sum + (p.kind === "PAYMENT" ? p.amount : -p.amount),
                0,
              );
              const balance = Math.max(0, booking.total - netPaid);
              if (!Number.isSafeInteger(debt) || debt < 0 || debt > balance)
                throw new StatusChangeError("invalid");
              if (balance > debt) {
                await tx.payment.create({
                  data: {
                    bookingId: id,
                    createdById: staffId,
                    requestId: crypto.randomUUID(),
                    kind: "PAYMENT",
                    method,
                    amount: balance - debt,
                    note: "Оплата при выдаче",
                  },
                });
              }
            }
            await tx.equipmentMaintenance.createMany({
              data: booking.items.map((item) => ({
                equipmentId: item.equipmentId,
                actorId: staffId,
                bookingId: id,
                kind:
                  action === "issue"
                    ? ("CHECK_OUT" as const)
                    : ("CHECK_IN" as const),
                condition: action === "issue" ? "OK" : "",
                note: item.equipment.pooled
                  ? `Общий инвентарь: ${item.quantity} шт. ${action === "return" ? "Возврат принят." : "Выдано."}`
                  : action === "return"
                    ? "Возврат принят."
                    : "",
              })),
            });
          }

          await tx.bookingEvent.create({
            data: {
              bookingId: id,
              actorId: staffId,
              kind:
                action === "issue"
                  ? "ISSUED"
                  : action === "return"
                    ? "RETURNED"
                    : "CANCELLED",
              bookingVersion: version + 1,
              details:
                action === "issue"
                  ? "Фактическая дата выдачи: " + operationDate +
                    (operationDate < booking.startDate.toISOString().slice(0, 10)
                      ? ". Досрочная выдача. Причина: " + reason.trim()
                      : "")
                  : action === "return"
                    ? "Фактическая дата принятия: " + operationDate
                    : "",
            },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 10000,
        },
      );
      return;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        if (attempt < 2) continue;
        throw new StatusChangeError("conflict");
      }
      throw error;
    }
  }
}
