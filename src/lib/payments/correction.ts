type Entry = {
  id: string;
  kind: "PAYMENT" | "REFUND";
  method: string;
  amount: number;
  note: string;
  createdAt: Date;
};

// Active entries ordered newest first. Never infer a correction from amount alone.
export function correctionFor(entries: Entry[], index: number) {
  const payment = entries[index];
  if (payment?.kind !== "PAYMENT" || payment.note !== "Оплата при выдаче") return null;
  if (index === 0) return { refundId: null };
  const refund = entries[index - 1];
  if (
    refund.kind !== "REFUND" ||
    refund.amount !== payment.amount ||
    refund.method !== payment.method ||
    refund.createdAt <= payment.createdAt
  ) return null;
  return { refundId: refund.id };
}
