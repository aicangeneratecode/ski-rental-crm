"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import DeleteRecordButton from "@/components/common/delete-record-button";
import { canArchiveBookingStatus } from "@/lib/deletion/policy";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArchiveIcon, HorizontalDotsIcon } from "@/icons";
import { useRouter } from "@/i18n/navigation";
import { changeBookingArchive, type ArchiveBookingResult } from "@/lib/bookings/archive-actions";

type Failure = Extract<ArchiveBookingResult, { ok: false }>["error"];
const errorKey: Record<Failure, string> = {
  authRequired: "errors.authRequired",
  invalid: "errors.invalid",
  notFound: "errors.notFound",
  conflict: "errors.conflict",
  activeBooking: "errors.activeBooking",
  schemaOutdated: "errors.schemaOutdated",
  databaseUnavailable: "errors.databaseUnavailable",
  database: "errors.database",
};

type ArchiveActionsProps = {
  booking: { id: string; version: number; status: string; customerName?: string; archivedAt?: string | null };
  onDeleted?: () => void;
  fullPage?: boolean;
};

export function BookingMoreActions(props: ArchiveActionsProps) {
  const t = useTranslations("bookings");
  const { booking } = props;
  if (!canArchiveBookingStatus(booking.status) && booking.status !== "ISSUED") return null;

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={t("moreActions", { id: booking.id.slice(0, 8).toUpperCase() })}
        className="ms-auto grid size-11 shrink-0 place-items-center rounded-xl border border-divider text-gray-600 sm:hidden dark:text-gray-300"
      >
        <HorizontalDotsIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="grid gap-1 border border-divider p-1.5 [&>button]:justify-start">
        <BookingArchiveActions {...props} />
      </PopoverContent>
    </Popover>
  );
}

export default function BookingArchiveActions({ booking, onDeleted, fullPage }: ArchiveActionsProps) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const issued = booking.status === "ISSUED" && !booking.archivedAt;
  if (!issued && !canArchiveBookingStatus(booking.status)) return null;

  const { id, version, archivedAt } = booking;
  const label = t("reference", { id: id.slice(0, 8).toUpperCase() });
  return (
    <>
      {!issued && <ArchiveBookingButton key={version} id={id} version={version} label={label} archived={Boolean(archivedAt)} />}
      {(issued || archivedAt) && (
        <DeleteRecordButton
          kind="booking"
          id={id}
          version={version}
          label={booking.customerName ? `${label} · ${booking.customerName}` : label}
          onDeleted={fullPage ? () => router.replace("/bookings") : onDeleted}
        />
      )}
    </>
  );
}

function ArchiveBookingButton({
  id, version, label, archived,
}: { id: string; version: number; label: string; archived: boolean }) {
  const t = useTranslations("bookingArchive");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const [refreshing, startTransition] = useTransition();
  const busy = saving || refreshing;

  async function confirm() {
    if (busy || finished) return;
    setSaving(true);
    setError(null);
    try {
      const response = await changeBookingArchive({
        id, version, operation: archived ? "restore" : "archive",
      });
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setFinished(true);
      setOpen(false);
      startTransition(() => router.refresh());
    } catch {
      setError("database");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button
        type="button" size="sm" variant="ghost"
        disabled={busy || finished}
        onClick={() => { setError(null); setOpen(true); }}
        title={t(archived ? "restore" : "archive")}
        aria-label={t(archived ? "restoreLabel" : "archiveLabel", { name: label })}
        className="gap-1.5"
      >
        <ArchiveIcon className="size-4" />
        <span>{t(archived ? "restore" : "archive")}</span>
      </Button>

      <Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
        <DialogContent role="alertdialog" showCloseButton={false} className="sm:max-w-md dark:bg-surface">
          <DialogHeader>
            <DialogTitle>{t(archived ? "restoreTitle" : "archiveTitle")}</DialogTitle>
            <DialogDescription>{t(archived ? "restoreQuestion" : "archiveQuestion", { name: label })}</DialogDescription>
          </DialogHeader>
          <p className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 dark:border-gray-800 dark:bg-gray-800 dark:text-gray-300">
            {t(archived ? "restoreHint" : "archiveHint")}
          </p>
          {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{t(errorKey[error] as "errors.invalid")}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>{t("no")}</Button>
            <Button type="button" disabled={busy} onClick={confirm}>
              {t(saving ? "saving" : archived ? "yesRestore" : "yesArchive")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
