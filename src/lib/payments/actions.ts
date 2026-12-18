"use server";

import { z } from "zod";
import { getDb } from "@/lib/db";
import { correctionFor } from "./correction";
import { revalidatePath } from "next/cache";

import { classifyDatabaseError, logDatabaseError } from "@/lib/db-errors";
import { getStaffSession } from "@/lib/require-staff";
import { PaymentOperationError, savePaymentRecord } from "./repository";
import { paymentSchema, type PaymentResult } from "./schema";

export async function savePayment(input: unknown): Promise<PaymentResult> {
  const session = await getStaffSession();
  if (!session) return { ok: false, error: "authRequired" };
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  let paymentId: string;
  try {
    paymentId = await savePaymentRecord(parsed.data, session.user.id);
  } catch (error) {
    if (error instanceof PaymentOperationError) {
      return { ok: false, error: error.code };
    }
    logDatabaseError("savePayment", error);
    return { ok: false, error: classifyDatabaseError(error) };
  }

  for (const path of ["/bookings", "/calendar", "/customers", "/"]) {
    revalidatePath(path);
  }
  return { ok: true, id: paymentId };
}

const correctionSchema = z.object({
    bookingId: z.string().uuid(),
    version: z.number().int().positive(),
    paymentId: z.string().uuid(),
    refundId: z.string().uuid().nullable(),
});

export async function correctPickupPayment(input: unknown): Promise<PaymentResult> {
  const session = await getStaffSession();
  if (!session) return { ok: false, error: "authRequired" };
  const parsed = correctionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { bookingId, version, paymentId, refundId } = parsed.data;
  try {
    await getDb().$transaction(async (tx) => {
      const updated = await tx.booking.updateMany({
        where: { id: bookingId, version },
        data: { version: { increment: 1 } },
      });
      if (!updated.count) throw new PaymentOperationError("conflict");
      const entries = await tx.payment.findMany({
        where: { bookingId, voidedAt: null },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      const index = entries.findIndex((item) => item.id === paymentId);
      const correction = correctionFor(entries, index);
      if (!correction || correction.refundId !== refundId) {
        throw new PaymentOperationError("conflict");
      }
      const ids = refundId ? [paymentId, refundId] : [paymentId];
      const result = await tx.payment.updateMany({
        where: { bookingId, id: { in: ids }, voidedAt: null },
        data: { voidedAt: new Date(), voidedById: session.user.id },
      });
      if (result.count !== ids.length) throw new PaymentOperationError("conflict");
    });
  } catch (error) {
    if (error instanceof PaymentOperationError) return { ok: false, error: error.code };
    logDatabaseError("correctPickupPayment", error);
    return { ok: false, error: classifyDatabaseError(error) };
  }
  for (const path of ["/", "/bookings", `/bookings/${bookingId}`, "/customers", "/reports", "/reports/ledger"]) {
    revalidatePath(path);
  }
  return { ok: true, id: paymentId };
}
