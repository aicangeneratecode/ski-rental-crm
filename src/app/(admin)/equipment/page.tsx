import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import ComponentCard from "@/components/common/component-card";
import EquipmentCatalog from "@/components/main/equipment";
import { getDb } from "@/lib/db";
import { equipmentSchema } from "@/lib/equipment/schema";
import { getBelgradeDate } from "@/lib/bookings/today";
import { freeProtection, protectionCodes } from "@/lib/equipment/protection";
import { readTariffRates } from "@/lib/equipment/tariff-settings";
import type { EquipmentRow } from "@/lib/equipment/types";
import { requireStaff } from "@/lib/require-staff";

export const metadata: Metadata = { title: "Оборудование | TOP RIDE" };
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ i?: string }>;
}) {
  await requireStaff();
  setRequestLocale("ru");
  const { i } = await searchParams;
  const t = await getTranslations("inventory");
  let rows: EquipmentRow[] = [];
  let tariffRates: Record<string, number | null> = {};
  const today = getBelgradeDate();
  const stock: { code: string; free: number; limit: number }[] = [];
  let problem: "setup" | "offline" | null = null;
  if (!process.env.DATABASE_URL) problem = "setup";
  else {
    try {
      const [records, loadedRates] = await Promise.all([
        getDb().equipment.findMany({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          include: {
            bookingItems: {
              where: {
                booking: {
                  archivedAt: null,
                  status: { in: ["RESERVED", "ISSUED"] },
                },
              },
              select: {
                quantity: true,
                booking: {
                  select: {
                    id: true,
                    startDate: true,
                    endDate: true,
                    status: true,
                    customer: {
                      select: {
                        name: true,
                        phone: true,
                      },
                    },
                  },
                },
              },
            },
          },
        }),
        readTariffRates(),
      ]);
      tariffRates = Object.fromEntries(
        loadedRates.map((r) => [r.code, r.rate]),
      );
      rows = records.map((record) => ({
        ...equipmentSchema.parse(record),
        id: record.id,
        version: record.version,
        bookings: record.bookingItems
          .map(({ booking, quantity }) => {
            if (booking.status !== "RESERVED" && booking.status !== "ISSUED") {
              throw new Error("INVALID_ACTIVE_BOOKING_STATUS");
            }

            return {
              id: booking.id,
              quantity,
              startDate: booking.startDate.toISOString().slice(0, 10),
              endDate: booking.endDate.toISOString().slice(0, 10),
              status: booking.status,
              customerName: booking.customer.name,
              customerPhone: booking.customer.phone,
            };
          })
          .sort(
            (a, b) =>
              a.startDate.localeCompare(b.startDate) ||
              a.id.localeCompare(b.id),
          ),
      }));
      for (const code of protectionCodes) {
        const limit = loadedRates.find((r) => r.code === code)?.stockLimit ?? 4;
        const group = rows.filter((r) => r.tariff === code);
        const free = freeProtection(
          limit,
          group.flatMap((r) =>
            r.bookings.map((b) =>
              b.status === "ISSUED" && b.startDate > today
                ? { ...b, startDate: today }
                : b,
            ),
          ),
          today,
          today,
        );
        stock.push({
          code,
          free: group.some((r) => r.status === "READY") ? free : 0,
          limit,
        });
      }
      for (const row of rows) {
        row.availableToday =
          row.status !== "READY"
            ? ""
            : row.pooled
              ? "quantity"
              : row.bookings.some((b) => b.status === "ISSUED")
                ? "inUse"
                : row.bookings.some(
                      (b) => b.startDate <= today && b.endDate >= today,
                    )
                  ? "reserved"
                  : "free";
      }
    } catch {
      problem = "offline";
    }
  }
  return (
    <>
      {problem && <PageBreadcrumb pageTitle={t("title")} />}
      {problem ? (
        <ComponentCard title={t(`${problem}Title`)}>
          <p className="text-gray-600 dark:text-gray-300">
            {t(`${problem}Body`)}
          </p>
          <code className="block rounded-lg bg-gray-50 p-4 text-sm text-gray-800 dark:bg-gray-900 dark:text-gray-200">
            npm run db:setup
          </code>
        </ComponentCard>
      ) : (
        <EquipmentCatalog
          rows={rows}
          stock={stock}
          readOnly={false}
          initialSelectedId={i}
          tariffRates={tariffRates}
        />
      )}
    </>
  );
}
