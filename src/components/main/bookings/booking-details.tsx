"use client";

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

import BookingHistory from "./booking-history";
import BookingCalculation from "./booking-calculation";
import BookingPayments from "./booking-payments";

type Props = {
  booking: BookingRow;
  fullPage?: boolean;
  onClose?: () => void;
  onEdit?: (id: string, mode: "edit" | "extend") => void;
};

const tabs = ["overview", "payment", "history"] as const;

export default function BookingDetails({ booking, onClose, onEdit, fullPage }: Props) {
  const t = useTranslations("bookings");
  const agreementT = useTranslations("agreement");
  const [tab, setTab] = useState<(typeof tabs)[number]>("overview");

  const content = <>
        <div className={fullPage ? "space-y-5" : "booking-details-scroll space-y-4"}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
            <div>
              <p className="font-semibold">{booking.customerName}</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {booking.customerPhone}
              </p>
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
          {onEdit &&
            (booking.status === "RESERVED" || booking.status === "ISSUED") && (
              <>
                {booking.status === "RESERVED" && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onEdit(booking.id, "edit")}
                  >
                    {t("editBooking")}
                  </Button>
                )}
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
  if (fullPage) return <article className="mx-auto w-full max-w-5xl space-y-5"><Link href="/bookings" className={buttonVariants({variant:"outline"})}>← К броням</Link><h1 className="text-2xl font-bold">Бронь {t("reference", {id: booking.id.slice(0,8).toUpperCase()})}</h1>{content}</article>;
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <SheetContent
        side="right"
        style={{ width: "min(100vw, 640px)", maxWidth: "none" }}
        className="booking-details-sheet border-[#e9e6e1] dark:border-[#313337] dark:bg-[#1b1e21]"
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
