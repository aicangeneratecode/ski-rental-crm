import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import ComponentCard from "@/components/common/component-card";
import { loadBookingData } from "./load-booking-data";
import Bookings from "@/components/main/bookings";
import { requireStaff } from "@/lib/require-staff";
import { getBelgradeDate } from "@/lib/bookings/today";

export const metadata: Metadata = {
  title: "Аренды | TOP RIDE",
};

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    customerId?: string;
    repeat?: string;
    startDate?: string;
    endDate?: string;
    bookingId?: string;
    new?:string;view?:string;
  }>;
}) {
  await requireStaff();
  setRequestLocale("ru");

  const t = await getTranslations("bookings");
  const query = await searchParams;
  const data = await loadBookingData().catch(() => null);

  return (
    <>
      {data ? (
        <Bookings
          {...data}
          key={JSON.stringify(query)} initialActive={query.view==="active"}
          today={getBelgradeDate()}
          prefillCustomerId={query.customerId}
          repeatBookingId={query.repeat}
          prefillStartDate={query.startDate ?? (query.new==="1"? getBelgradeDate():undefined)}
          prefillEndDate={query.endDate}
          openBookingId={query.bookingId}
        />
      ) : (
        <ComponentCard title={t("offlineTitle")}>
          <p className="text-sm text-gray-500">{t("offlineBody")}</p>
        </ComponentCard>
      )}
    </>
  );
}
