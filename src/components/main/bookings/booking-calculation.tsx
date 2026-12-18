"use client";

import { fixedDiscountFor } from "@/lib/bookings/pricing";
import EquipmentAvailabilityLink from "./equipment-availability-link";
import { useTranslations } from "next-intl";
import { formatBookingMoney, type BookingRow } from "@/lib/bookings/types";

export default function BookingCalculation({
  booking,
}: {
  booking: BookingRow;
}) {
  const t = useTranslations("bookingCalculation");

  return (
    <section className="space-y-3">
      <h3 className="font-semibold">{t("title")}</h3>
      <p className="text-xs text-gray-500">{t("hint")}</p>

      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <span>{t("paidDays", { count: booking.paidDays })}{booking.discountDays ? ` · Бесплатных дней по скидке: ${booking.discountDays}` : ""}</span>
        <span>
          {t("travelDay")}: {t(booking.travelDay ? "enabled" : "disabled")}
        </span>
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-gray-200 sm:block dark:border-gray-700">
        <table className="w-full min-w-[460px] text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              <th scope="col" className="p-3 text-start">
                {t("item")}
              </th>
              <th scope="col" className="p-3 text-end">
                {t("rate")}
              </th>
              <th scope="col" className="p-3 text-end">
                {t("amount")}
              </th>
            </tr>
          </thead>
          <tbody>
            {booking.items.map((item) => (
              <tr
                key={item.id}
                className="border-t border-gray-100 dark:border-gray-800"
              >
                <td className="p-3">
                  <p className="font-medium">
                    <EquipmentAvailabilityLink id={item.equipmentId} label={item.name} />
                    {(item.quantity ?? 1) > 1 ? ` × ${item.quantity}` : ""}
                  </p>
                  <p className="text-xs text-gray-500">{item.code}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {t("size")}: {item.size?.trim() || "—"}
                  </p>
                  {item.complimentary && (
                    <p className="mt-1 text-xs text-green-600">{t("free")}</p>
                  )}
                </td>
                <td className="p-3 text-end whitespace-nowrap">
                  {formatBookingMoney(item.dailyRate)}
                </td>
                <td className="p-3 text-end whitespace-nowrap">
                  {formatBookingMoney(item.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 sm:hidden">
        {booking.items.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border border-gray-200 p-3 dark:border-gray-700"
          >
            <p className="font-semibold break-words">
              <EquipmentAvailabilityLink id={item.equipmentId} label={item.name} />
              {(item.quantity ?? 1) > 1 ? ` × ${item.quantity}` : ""}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {item.code} · {t("size")}: {item.size?.trim() || "—"}
            </p>
            {item.complimentary && (
              <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                {t("free")}
              </p>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-gray-500 dark:text-gray-400">
                  {t("rate")}
                </dt>
                <dd className="mt-1 font-medium">
                  {formatBookingMoney(item.dailyRate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500 dark:text-gray-400">
                  {t("amount")}
                </dt>
                <dd className="mt-1 font-semibold">
                  {formatBookingMoney(item.amount)}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <dl className="space-y-3 rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-800">
        <div className="flex justify-between gap-4">
          <dt>{t("subtotal")}</dt>
          <dd className="shrink-0">{formatBookingMoney(booking.subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>
            {booking.discountPercent > 0 && !booking.discountDays && !fixedDiscountFor(booking)
              ? t("discount", { percent: booking.discountPercent })
              : t("fixedDiscount")}
          </dt>
          <dd className="shrink-0">
            −{formatBookingMoney(booking.discountAmount)}
          </dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-gray-200 pt-3 text-lg font-semibold dark:border-gray-700">
          <dt>{t("total")}</dt>
          <dd className="shrink-0">{formatBookingMoney(booking.total)}</dd>
        </div>
      </dl>
    </section>
  );
}
