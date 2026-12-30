"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import RentalDatePicker from "@/components/ui/rental-date-picker";
import { getBelgradeDate } from "@/lib/bookings/today";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { changeBookingStatus } from "@/lib/bookings/status-actions";
import type {
  BookingAction,
  StatusError,
} from "@/lib/bookings/status-schema";
import type { BookingRow } from "@/lib/bookings/types";

const confirmationKeys = {
  issue: "confirmIssue",
  complete: "confirmComplete",
  return: "confirmReturn",
  cancel: "confirmCancel",
} as const;

export default function BookingActions({
  booking,
  compact = false,
}: {
  booking: BookingRow & { netPaid: number };
  compact?: boolean;
}) {
  const t = useTranslations("bookings.operations");
  const paymentsT = useTranslations("payments");
  const today = getBelgradeDate();
  const expired = booking.endDate < today;
  const balance = Math.max(0, booking.total - booking.netPaid);
  const [leaveDebt, setLeaveDebt] = useState(false);
  const [debtText, setDebtText] = useState("");
  const [method, setMethod] = useState<"CASH" | "CARD" | "TRANSFER">("CASH");
  const debt = leaveDebt ? Number(debtText) : 0;
  const validDebt = !leaveDebt || (Number.isSafeInteger(debt) && debt > 0 && debt <= balance);
  const router = useRouter();

  const [selected, setSelected] = useState<BookingAction | null>(null);
  const [earlyReason, setEarlyReason] = useState("");
  const [actionDate, setActionDate] = useState("");
  const [error, setError] = useState<StatusError | null>(null);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [refreshing, startTransition] = useTransition();

  const busy = saving || refreshing || completed;

  const collects = selected === "issue" || selected === "complete";
  const invalidDate = selected === "complete" && balance > debt &&
    (!actionDate || actionDate < booking.startDate || actionDate > today);
  const actions: BookingAction[] =
    booking.status === "RESERVED"
      ? expired ? ["complete", "issue", "cancel"] : ["issue", "cancel"]
      : booking.status === "ISSUED"
        ? ["return"]
        : [];

  async function confirm() {
    if (!selected || busy) return;

    setSaving(true);
    setError(null);

    try {
      const result = await changeBookingStatus({
        id: booking.id,
        version: booking.version,
        action: selected,
        debt: collects ? debt : 0,
        method,
        reason: selected === "issue" ? earlyReason : "",
        actionDate: selected === "complete" && balance === debt ? today : actionDate,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setCompleted(true);
      setSelected(null);

      startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("database");
    } finally {
      setSaving(false);
    }
  }

  if (actions.length === 0) return null;

  return (
    <div className={compact ? "space-y-2" : "space-y-3 border-t border-gray-100 pt-3 dark:border-gray-800"}>
      {completed ? (
        <p role="status" className="text-sm text-green-600">
          {t("saved")}
        </p>
      ) : selected ? (
        <div className="space-y-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
          <p className="text-sm">
            {t(confirmationKeys[selected])}
          </p>
          {selected !== "complete" && <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
            Дата фактической {selected === "issue" ? "выдачи" : selected === "return" ? "приёмки" : "операции"}
            <input
              type="date"
              required
              value={actionDate}
              onChange={(event) => setActionDate(event.target.value)}
              className="mt-2 block w-full rounded-lg border bg-transparent p-2 text-sm"
            />
          </label>}
          {collects && balance > 0 && (
            <div className="grid gap-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={leaveDebt} onChange={event => setLeaveDebt(event.target.checked)} />
                {t("leaveDebt")}
              </label>
              {leaveDebt && <label>{t("debtAmount")}
                <input type="number" min={1} max={balance} step={1} value={debtText}
                  className="mt-1 block w-full rounded-lg border bg-transparent p-2"
                  onChange={event => setDebtText(event.target.value)} />
              </label>}
              {validDebt && balance > debt && <label>{paymentsT("method")}
                <select className="ms-2 rounded-lg border bg-transparent p-2" value={method}
                  onChange={event => setMethod(event.target.value as typeof method)}>
                  {(["CASH", "CARD", "TRANSFER"] as const).map(value =>
                    <option key={value} value={value}>{paymentsT(`methods.${value}`)}</option>)}
                </select>
              </label>}
              {selected === "complete" && validDebt && balance > debt && (
                <RentalDatePicker
                  label={t("paymentDate")}
                  value={actionDate}
                  onChange={setActionDate}
                  min={booking.startDate}
                  max={today}
                  disabled={busy}
                />
              )}
              <p aria-live="polite">{validDebt ? t(selected === "complete" ? "recordPaid" : "receiveNow", {amount: balance - debt}) : t("debtRange", {amount: balance})}</p>
            </div>
          )}
          {selected === "issue" && (
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
              {t("earlyReasonLabel")}
              <Textarea rows={2} maxLength={500} className="mt-2"
                value={earlyReason} onChange={(event) => setEarlyReason(event.target.value)}
                placeholder={t("earlyReasonPlaceholder")} />
              <span className="mt-1 block font-normal text-gray-500">{t("earlyReasonHint")}</span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={busy || (selected !== "complete" && !actionDate) || invalidDate || (collects && !validDebt)}
              onClick={confirm}
            >
              {t(saving ? "pending" : "confirm")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setSelected(null);
                setError(null);
              }}
            >
              {t("back")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="booking-status-buttons flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action}
              type="button"
              variant={action === "cancel" || (expired && action === "issue") ? "outline" : "default"}
              disabled={busy}
              onClick={() => {
                setActionDate(action === "issue" || action === "complete" ? booking.startDate.slice(0, 10) : booking.endDate.slice(0, 10));
                setLeaveDebt(false);
                setDebtText("");
                setMethod("CASH");
                setSelected(action);
                setError(null);
              }}
            >
              {t(action === "cancel" && expired ? "noShow" : action)}
            </Button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {t(`errors.${error}`)}
        </p>
      )}
    </div>
  );
}