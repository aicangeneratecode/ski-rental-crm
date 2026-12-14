"use client";

import { useRouter } from "@/i18n/navigation";
import type { BookingCustomer, BookingEquipment } from "@/lib/bookings/types";
import type { RentalRow } from "./booking-list-utils";
import BookingDetails from "./booking-details";
import BookingForm from "./booking-form";

interface Props {
  booking: RentalRow;
  customers: BookingCustomer[];
  equipment: BookingEquipment[];
  mode: "edit" | "extend";
}

export default function BookingPageEditor({ booking, customers, equipment, mode }: Props) {
  const router = useRouter();

  return (
    <>
      <BookingDetails booking={booking} fullPage />
      <BookingForm
        key={`${booking.id}-${booking.version}-${mode}`}
        booking={booking}
        customers={customers}
        equipment={equipment}
        editMode={mode}
        onClose={() => router.replace(`/bookings/${booking.id}`)}
      />
    </>
  );
}
