import { getTariff } from "../equipment/tariffs";
import type { BookingRow } from "@/lib/bookings/types";

export type AgreementBooking = Omit<BookingRow, "customerPhone" | "notes">;
export type AgreementFields = {
  number: string;
  date: string;
  fullName: string;
  passportNumber: string;
  passportIssuer: string;
  passportDate: string;
};
export function agreementDate(value: string) {
  return value ? value.split("-").reverse().join(".") : "________________";
}
export function rentalCalendarDays(start: string, end: string) {
  return (
    Math.round(
      (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
        86400000,
    ) + 1
  );
}
export function agreementNumber(id: string) {
  return `TR-${id}`;
}

function agreementGroup(tariff: string) {
  const category = getTariff(tariff)?.category;
  if (category === "boards" || category === "skis") return 0;
  if (tariff === "boots" || category === "ski-boots" ||
      category === "snowboard-boots" || category === "clothes") return 1;
  return 2;
}

type AgreementLine = { equipment: { tariff: string }; dailyRate: number };

export function compareAgreementLines(a: AgreementLine, b: AgreementLine) {
  return agreementGroup(a.equipment.tariff) - agreementGroup(b.equipment.tariff)
    || b.dailyRate - a.dailyRate;
}
