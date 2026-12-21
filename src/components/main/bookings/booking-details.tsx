"use client";

import { BookingPhoto } from "./booking-photo";
import BookingArchiveActions from "./archive-booking-button";
import { CalendarIcon } from "@/icons";
import EditBookingCustomer from "./edit-booking-customer";
import { useState } from "react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  formatBookingDate,
  formatBookingMoney,
  type BookingRow,
} from "@/lib/bookings/types";

import ShareBooking from "./share-booking";
import BookingActions from "./booking-actions";
import BookingHistory from "./booking-history";
import BookingCalculation from "./booking-calculation";
import BookingPayments from "./booking-payments";

type Props = {
  booking: BookingRow & {netPaid?:number;archivedAt?:string|null};
  fullPage?: boolean;
  onClose?: () => void;
  onEdit?: (id: string, mode: "edit" | "extend") => void;
};

const tabs = ["overview", "payment", "history"] as const;

export default function BookingDetails({ booking, onClose, onEdit, fullPage }: Props) {
  const t = useTranslations("bookings");
  const agreementT = useTranslations("agreement");
  const [tab, setTab] = useState<(typeof tabs)[number]>("overview");

  const actions = !booking.archivedAt && booking.netPaid !== undefined && (
    <BookingActions key={booking.version} booking={{...booking,netPaid:booking.netPaid}} compact />
  );
  const content = <>
        <div className={fullPage ? "space-y-5" : "booking-details-scroll space-y-4"}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
            <div>
              <p className="font-semibold">{booking.customerName}</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {booking.customerPhone}
              </p>
              {booking.customerId && <EditBookingCustomer id={booking.customerId}/>}
            </div>
            <span className="rounded-full border border-gray-300 px-3 py-1 text-xs dark:border-gray-600">
              {t(`statuses.${booking.status}`)}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {tabs.map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={tab === value ? "default" : "outline"}
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
              >
                {t(`layout.${value}`)}
              </Button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                  <h3 className="text-sm text-gray-500">
                    {t("layout.period")}
                  </h3>
                  <p className="mt-2 font-medium">
                    {formatBookingDate(booking.startDate)}
                    {" — "}
                    {formatBookingDate(booking.endDate)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    {t("paidDays", { count: booking.paidDays })}
                  </p>
                </section>

                <section className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                  <h3 className="text-sm text-gray-500">{t("total")}</h3>
                  <p className="mt-2 text-2xl font-semibold">
                    {formatBookingMoney(booking.total)}
                  </p>
                  <p className="mt-2 text-xs text-gray-500">
                    {t("layout.pricingHint")}
                  </p>
                </section>
              </div>

              {actions}
              {booking.netPaid !== undefined && booking.netPaid > booking.total && (
                <p className="font-semibold text-amber-600">{t("credit", { amount: formatBookingMoney(booking.netPaid - booking.total) })}</p>
              )}
              <BookingPhoto photo={booking.photo} />
              <BookingCalculation booking={booking} />

              <section>
                <h3 className="font-semibold">{t("layout.note")}</h3>
                <p className="mt-2 text-sm break-words whitespace-pre-wrap text-gray-600 dark:text-gray-400">
                  {booking.notes || t("layout.noNote")}
                </p>
              </section>
            </div>
          )}

          {tab === "payment" && (
            <BookingPayments key={booking.id} bookingId={booking.id} />
          )}

          {tab === "history" && (
            <BookingHistory
              key={booking.id}
              bookingId={booking.id}
              version={booking.version}
            />
          )}
        </div>
        <div className={fullPage ? "flex flex-wrap gap-3" : "booking-details-actions"}>
          <ShareBooking id={booking.id} />
          {!fullPage && <BookingArchiveActions booking={booking} onDeleted={onClose} />}
          {booking.status !== "CANCELLED" && (
            <Link
              href={`/agreements/${booking.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              {agreementT("button")}
            </Link>
          )}
          {onEdit && !booking.archivedAt &&
            (booking.status === "RESERVED" || booking.status === "ISSUED") && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onEdit(booking.id, "edit")}
                >
                  {t("editBooking")}
                </Button>
                <Button
                  type="button"
                  onClick={() => onEdit(booking.id, "extend")}
                >
                  {t("extendBooking")}
                </Button>
              </>
            )}
          {!fullPage && <Button type="button" variant="outline" onClick={onClose}>
            {t("layout.close")}
          </Button>}
        </div>
  </>;
  if (fullPage) return (
    <article className="mx-auto w-full max-w-screen-2xl space-y-5 text-gray-900 dark:text-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/bookings" className={buttonVariants({variant:"ghost"})}>← {t("backToBookings")}</Link>
        <div className="flex flex-wrap gap-2">
          <ShareBooking id={booking.id} />
          {!booking.archivedAt && (booking.status === "RESERVED" || booking.status === "ISSUED") && (
            <>
              <Link href={`/bookings/${booking.id}?mode=edit`} prefetch={false} className={buttonVariants()}>
                {t("editBooking")}
              </Link>
              <Link href={`/bookings/${booking.id}?mode=extend`} prefetch={false} className={buttonVariants({variant:"outline"})}>
                {t("extendBooking")}
              </Link>
            </>
          )}
        </div>
      </div>
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-s-4 border-brand-500 bg-gray-900 px-5 py-6 text-white sm:px-8 dark:bg-gray-800">
        <div className="min-w-0">
          <p className="text-sm font-medium text-brand-300">{t("reference", {id: booking.id.slice(0,8).toUpperCase()})}</p>
          <h1 className="mt-2 break-words text-2xl font-bold sm:text-3xl">{booking.customerName}</h1>
          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-gray-100 tabular-nums">
            <CalendarIcon aria-hidden="true" className="size-4 shrink-0 text-brand-400" />
            {formatBookingDate(booking.startDate)} — {formatBookingDate(booking.endDate)}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-baseline justify-between gap-2 border-t border-white/15 pt-3 sm:block sm:w-auto sm:border-0 sm:pt-0 sm:text-end">
          <p className="text-sm text-gray-300">{t("total")}</p>
          <p className="text-xl font-semibold tabular-nums sm:text-3xl">{formatBookingMoney(booking.total)}</p>
        </div>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(17rem,1fr)_minmax(0,3fr)]">
        <aside className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900">
          <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-800 dark:bg-gray-800 dark:text-brand-300">{t(`statuses.${booking.status}`)}</span>
          <p className="font-medium">{booking.customerPhone}</p>
          {booking.customerId && <EditBookingCustomer id={booking.customerId}/>}
          <p className="text-sm">{t("paidDays", {count:booking.paidDays})}</p>
          {actions}
          <BookingArchiveActions booking={booking} fullPage />
          <BookingPhoto photo={booking.photo} />
          {booking.notes && <p className="whitespace-pre-wrap break-words border-t pt-3 text-sm">{booking.notes}</p>}
          {booking.status !== "CANCELLED" && <Link href={`/agreements/${booking.id}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({variant:"outline"})}>{agreementT("button")}</Link>}
        </aside>
        <section className="min-w-0 space-y-5 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 dark:border-gray-700 dark:bg-gray-900">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 sm:inline-flex dark:bg-gray-800">
            {tabs.map(value => <Button key={value} className="min-w-0 px-1 text-xs sm:px-4 sm:text-sm" variant={tab === value ? "default" : "ghost"} aria-pressed={tab === value} onClick={() => setTab(value)}>{t(`layout.${value}`)}</Button>)}
          </div>
          {tab === "overview" && <BookingCalculation booking={booking}/>}
          {tab === "payment" && <BookingPayments bookingId={booking.id}/>}
          {tab === "history" && <BookingHistory bookingId={booking.id} version={booking.version}/>}
        </section>
      </div>
    </article>
  );
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <SheetContent
        side="right"
        className="booking-details-sheet border-divider dark:border-divider dark:bg-surface"
      >
        <SheetHeader>
          <SheetTitle>
            {t("reference", { id: booking.id.slice(0, 8) })}
          </SheetTitle>
          <SheetDescription>{t("layout.cardHint")}</SheetDescription>
        </SheetHeader>
        {content}
      </SheetContent>
    </Sheet>
  );
}
