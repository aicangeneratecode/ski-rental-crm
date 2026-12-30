import { BookingPhoto } from "./booking-photo";
import BookingArchiveActions from "./archive-booking-button";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { PencilIcon, ArrowRightIcon } from "@/icons";
import { formatBookingDate, formatBookingMoney } from "@/lib/bookings/types";
import {
  rentalBalance,
  rentalAttention,
  type RentalRow,
} from "./booking-list-utils";

interface Props {
  rows: RentalRow[];
  compact: boolean;
  today: string;
  onOpen: (id: string) => void;
  onEdit: (id: string, mode: "edit" | "extend") => void;
}

const tones = {
  ISSUED: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  RESERVED: "bg-brand-500/10 text-brand-700 dark:text-brand-300",
  RETURNED: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
  CANCELLED: "bg-red-500/10 text-red-700 dark:text-red-300",
};

export default function RentalTable({
  rows,
  compact,
  today,
  onOpen,
  onEdit,
}: Props) {
  const t = useTranslations("bookings");
  const d = useTranslations("dashboard");
  return (
    <div className="topride-surface topride-data-table overflow-hidden rounded-2xl border">
      <table
        className="rental-table w-full text-start text-sm"
        data-compact={compact}
      >
        <thead>
          <tr>
            {(
              [
                "client",
                "dates",
                "status",
                "total",
                "balance",
                "actions",
              ] as const
            ).map((label) => (
              <th key={label} scope="col" className="text-start text-gray-500">
                {d(label)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const due = row.status === "CANCELLED" ? 0 : rentalBalance(row);
            const edit = row.status === "RESERVED";
            return (
              <tr key={row.id} className="border-t border-divider">
                <td>
                  <div className="flex items-center gap-2">
                  <BookingPhoto compact photo={row.photo} />
                  <button
                    type="button"
                    onClick={() => onOpen(row.id)}
                    className="block w-full min-w-0 text-start hover:text-brand-500"
                  >
                    <strong className="block truncate font-semibold">
                      {row.customerName}
                    </strong>
                    <span className="block truncate text-xs text-gray-500">
                      {row.customerPhone} · #{row.id.slice(0, 8)}
                    </span>
                  </button>
                  </div>
                </td>
                <td>
                  <span className="block">
                    {formatBookingDate(row.startDate)} –{" "}
                  </span>
                  {formatBookingDate(row.endDate)}
                </td>
                <td>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${tones[row.status]}`}
                  >
                    {t("statuses." + row.status)}
                  </span>
                  {rentalAttention(row, today) && (
                    <span className="mt-1 block text-xs text-red-600 dark:text-red-300">
                      {row.status === "ISSUED"
                        ? d("late")
                        : t("workspace.missed")}
                    </span>
                  )}
                </td>
                <td className="font-semibold">
                  <span>{d("total")}</span>
                  {formatBookingMoney(row.total)}
                </td>
                <td
                  className={
                    due
                      ? "font-semibold text-amber-700 dark:text-amber-300"
                      : "text-gray-500"
                  }
                >
                  <span>{d("balance")}</span>
                  {row.netPaid > row.total
                    ? t("credit", { amount: formatBookingMoney(row.netPaid - row.total) })
                    : due ? formatBookingMoney(due) : "—"}
                </td>
                <td>
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onOpen(row.id)}
                    >
                      {t("workspace.openDetails")}
                    </Button>
                    {!row.archivedAt && (edit || row.status === "ISSUED") && (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="max-sm:order-first max-sm:w-auto max-sm:gap-1 max-sm:px-2 max-sm:text-brand-600 dark:max-sm:text-brand-300"
                        title={t("editBooking")}
                        aria-label={t("editBooking")}
                        onClick={() => onEdit(row.id, "edit")}
                      >
                        <PencilIcon aria-hidden="true" />
                        <span className="sm:hidden">{t("editBooking")}</span>
                      </Button>
                    )}
                    <BookingArchiveActions booking={row} />
                    <Link
                      className={buttonVariants({
                        variant: "ghost",
                        size: "icon-sm",
                      })}
                      title={d("open")}
                      aria-label={d("open")}
                      prefetch={false}
                      target="_blank" rel="noopener noreferrer"
                      href={"/bookings/" + row.id}
                    >
                      <ArrowRightIcon />
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
