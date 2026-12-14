"use client";

import EquipmentAvailabilityLink from "./equipment-availability-link";
import {freeProtection,protectionCodes} from "@/lib/equipment/protection";
import EditBookingCustomer from "./edit-booking-customer";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import RentalDatePicker from "@/components/ui/rental-date-picker";
import { getBelgradeDate } from "@/lib/bookings/today";
import { formatBookingDate } from "@/lib/bookings/types";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { createBooking } from "@/lib/bookings/actions";
import { updateBooking } from "@/lib/bookings/update-actions";
import type { RentalRow } from "./booking-list-utils";
import BookingEquipmentPicker from "./booking-equipment-picker";
import BookingInlineCustomer from "./booking-inline-customer";
import BookingCustomerPicker from "./booking-customer-picker";
import { calculateRental } from "@/lib/bookings/pricing";
import {
  createBookingSchema,
  type BookingErrorCode,
  type CreateBookingInput,
} from "@/lib/bookings/schema";
import {
  formatBookingMoney,
  type BookingCustomer,
  type BookingEquipment,
} from "@/lib/bookings/types";

type Props = {
  customers: BookingCustomer[];
  equipment: BookingEquipment[];
  onClose: () => void;
  onSaved?: () => void;
  booking?: RentalRow;
  editMode?: "edit" | "extend";
  initialCustomerId?: string;
  repeatFrom?: RentalRow;
  initialStartDate?: string;
  initialEndDate?: string;
};

export default function BookingForm({
  customers,
  equipment,
  onClose,
  onSaved,
  booking,
  editMode = "edit",
  initialCustomerId,
  repeatFrom,
  initialStartDate,
  initialEndDate,
}: Props) {
  const t = useTranslations("bookings");
  const d=useTranslations("dashboard");
  const router = useRouter();
  const [customerQuery, setCustomerQuery] = useState(
    booking?.customerName ??
      customers.find((c) => c.id === initialCustomerId)?.name ??
      "",
  );
  const [discountMode, setDiscountMode] = useState<"percent" | "fixed" | "days">(
    booking?.discountDays ? "days" : booking && booking.discountPercent === 0 && booking.discountAmount > 0
      ? "fixed"
      : "percent",
  );
  const issued = booking?.status === "ISSUED";
  const extending = Boolean(booking && editMode === "extend");
  const [expanded, setExpanded] = useState(false);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [addedCustomers, setAddedCustomers] = useState<BookingCustomer[]>([]);
  const [error, setError] = useState<BookingErrorCode | null>(null);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateBookingInput>({
    resolver: zodResolver(createBookingSchema),
    defaultValues: {
      customerId: booking?.customerId ?? initialCustomerId ?? "",
      startDate: booking?.startDate ?? initialStartDate ?? "",
      endDate: booking?.endDate ?? initialEndDate ?? initialStartDate ?? "",
      travelDay: booking?.travelDay ?? false,
      discountPercent: booking?.discountPercent ?? 0,
      discountDays: booking?.discountDays ?? 0,
      discountFixed:
        booking && !booking.discountDays && booking.discountPercent === 0 ? booking.discountAmount : 0,
      notes: booking?.notes ?? "",
      items:
        booking?.items
          .filter((item) => Boolean(item.equipmentId))
          .map((item) => ({
            equipmentId: item.equipmentId!,
            complimentary: item.complimentary,
            quantity: item.quantity ?? 1,
          })) ??
        repeatFrom?.items
          .filter(
            (item) =>
              Boolean(item.equipmentId) &&
              equipment.some(
                (e) =>
                  e.id === item.equipmentId &&
                  (e.status === undefined || e.status === "READY"),
              ),
          )
          .map((item) => ({
            equipmentId: item.equipmentId!,
            complimentary: false,
            quantity: item.quantity ?? 1,
          })) ??
        [],
    },
  });

  const selectedCustomerId = useWatch({ control, name: "customerId" });
  const startDate = useWatch({ control, name: "startDate" });
  const endDate = useWatch({ control, name: "endDate" });
  const travelDay = useWatch({ control, name: "travelDay" });
  const discountPercent = useWatch({
    control,
    name: "discountPercent",
  });
  const discountDays = useWatch({control, name: "discountDays"});
  const discountFixed = useWatch({ control, name: "discountFixed" });
  const items = useWatch({ control, name: "items" });
  const selectedCount = items.reduce(
    (sum, item) => sum + (Number.isFinite(item.quantity) ? item.quantity! : 1), 0,
  );
  const customerOptions = [
    ...addedCustomers,
    ...customers.filter(
      (customer) => !addedCustomers.some((added) => added.id === customer.id),
    ),
  ];

  let calendarDays = 0;

  try {
    calendarDays = calculateRental({
      startDate,
      endDate,
      travelDay: false,
      discountPercent: 0,
      items: [
        {
          equipmentId: "date-check",
          dailyRate: 0,
          complimentary: false,
        },
      ],
    }).calendarDays;
  } catch {
    // Пока даты не заполнены, выбор оборудования недоступен.
  }

  const datesValid = calendarDays >= 1 && calendarDays <= 366;

  const today = getBelgradeDate();
  const conflictsFor = (item: BookingEquipment) =>
    item.pooled || !datesValid ? [] : item.reservations.filter(reservation =>
      (!booking || reservation.bookingId !== booking.id) &&
      ((reservation.startDate <= endDate && reservation.endDate >= startDate) ||
        (reservation.status === "ISSUED" && reservation.endDate < today))
    );
  const isOccupied = (item: BookingEquipment) => conflictsFor(item).length > 0;

  const stock=new Map<string,{limit:number;free:number;requested:number}>();
  if(datesValid)for(const code of protectionCodes){
    const rows=equipment.filter(e=>e.tariff===code);
    if(!rows.length)continue;
    const limit=rows[0].stockLimit??4;
    const reservations = rows.flatMap(row=>row.reservations.map(r=>
      r.status==="ISSUED" && r.startDate>today ? {...r,startDate:today} : r
    ));
    const free=freeProtection(limit,reservations,startDate,endDate,booking?.id);
    const requested=items.reduce((sum,i)=>sum+(rows.some(r=>r.id===i.equipmentId)?i.quantity??1:0),0);
    stock.set(code,{limit,free,requested});
  }
  const exceeds=(code:string)=>{const row=stock.get(code);return !!row&&row.requested>row.free};
  const full=(code:string)=>{const row=stock.get(code);return !!row&&row.requested>=row.free};
  const selectedUnavailable = items.some((selected) => {
    const record = equipment.find((item) => item.id === selected.equipmentId);
    return !record || isOccupied(record)||exceeds(record.tariff);
  });

  let pricing: ReturnType<typeof calculateRental> | null = null;

  try {
    if (datesValid) {
      pricing = calculateRental({
        startDate,
        endDate,
        travelDay,
        discountPercent,
        discountDays,
        discountFixed,
        items: items.map((item) => {
          const record = equipment.find(
            (entry) => entry.id === item.equipmentId,
          );

          if (!record) throw new Error("MISSING_EQUIPMENT");

          const previous = booking?.items.find(
            (entry) => entry.equipmentId === item.equipmentId,
          );
          return {
            ...item,
            dailyRate: previous?.dailyRate ?? record.dailyRate,
          };
        }),
      });
    }
  } catch {
    // Подсказка под расчётом объяснит, что нужно проверить.
  }

  function updateItems(next: CreateBookingInput["items"]) {
    setValue("items", next, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setError(null);
  }

  const submit = handleSubmit(async (values) => {
    setError(null);

    try {
      const result = booking
        ? await updateBooking({
            id: booking.id,
            version: booking.version,
            values,
          })
        : await createBooking(values);

      if (!result.ok) {
        if (result.error === "datesUnavailable") router.refresh();
        setError(result.error);
        return;
      }

      router.refresh();
      onSaved?.();
      onClose();
    } catch {
      setError("database");
    }
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="booking-form-dialog gap-2 sm:max-w-3xl"
        data-expanded={expanded}
      >
        <DialogHeader className="booking-form-header relative pe-0">
          <Button type="button" variant="outline" size="sm" aria-pressed={expanded}
            className="absolute end-5 top-4 hidden sm:inline-flex"
            onClick={() => setExpanded(value => !value)}>
            {t(expanded ? "restoreWindow" : "expandWindow")}
          </Button>
          <DialogTitle className="sm:pe-32">
            {t(
              booking
                ? extending
                  ? "extendBooking"
                  : "editBooking"
                : repeatFrom
                  ? "repeatBooking"
                  : "add",
            )}
          </DialogTitle>
          <DialogDescription className={booking || repeatFrom ? "sm:pe-32" : "sr-only"}>
            {t(
              booking
                ? issued
                  ? "issuedEditHint"
                  : "reservedEditHint"
                : repeatFrom
                  ? "repeatBookingHint"
                  : "formHint",
            )}
          </DialogDescription>
          <nav aria-label={d("toc")} className="flex flex-wrap gap-x-3 text-xs font-semibold text-brand-700 sm:gap-x-5 sm:text-sm dark:text-brand-400">
            {[
              ["booking-client", t("customer")],
              ["booking-dates", d("datesShort")],
              ["booking-gear", t("equipment")],
              ["booking-discounts", d("discounts")],
              ["booking-summary", selectedCount ? t("gearCount", { count: selectedCount }) : t("total")],
            ].map(([id, title]) => (
              <button
                key={id}
                type="button"
                className="min-h-9 hover:underline"
                onClick={() => {
                  const target = document.getElementById(id);
                  if (id === "booking-summary" && target && getComputedStyle(target).position === "sticky") {
                    target.scrollTo({ top: 0 });
                  } else {
                    target?.scrollIntoView({ block: "start" });
                  }
                }}
              >
                {title}
              </button>
            ))}
          </nav>
        </DialogHeader>

        <form onSubmit={submit} noValidate className="booking-form-layout">
          <div className="booking-form-scroll space-y-5">
            <fieldset id="booking-client" disabled={isSubmitting} className="space-y-5">
              <Field controlId="booking-customer">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <FieldLabel>{t("customer")}</FieldLabel>
                  {selectedCustomerId && <EditBookingCustomer key={selectedCustomerId} id={selectedCustomerId} onSaved={values => {
                    setCustomerQuery(values.name);
                    setAddedCustomers(rows => [{ id: selectedCustomerId, name: values.name, phone: values.phone }, ...rows.filter(row => row.id !== selectedCustomerId)]);
                  }}/>}
                  {!issued && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setAddingCustomer((previous) => !previous)}
                    >
                      {addingCustomer
                        ? t("hideNewCustomer")
                        : t("addCustomerInline")}
                    </Button>
                  )}
                </div>
                <input type="hidden" {...register("customerId")} />
                {issued ? (
                  <p className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold dark:border-gray-700 dark:bg-gray-800">
                    {booking?.customerName}
                  </p>
                ) : (
                  <BookingCustomerPicker
                    customers={customerOptions}
                    selectedId={selectedCustomerId}
                    query={customerQuery}
                    invalid={!!errors.customerId}
                    onQueryChange={(value) => {
                      setCustomerQuery(value);
                      setValue("customerId", "", {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }}
                    onSelect={(customer) => {
                      setCustomerQuery(customer.name);
                      setValue("customerId", customer.id, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                      setError(null);
                    }}
                  />
                )}
                {errors.customerId && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {t("chooseCustomer")}
                  </p>
                )}
              </Field>

              {!issued && addingCustomer && (
                <BookingInlineCustomer
                  onCancel={() => setAddingCustomer(false)}
                  onCreated={(customer) => {
                    setAddedCustomers((current) => [customer, ...current]);
                    setValue("customerId", customer.id, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                    setCustomerQuery(customer.name);
                    setAddingCustomer(false);
                    setError(null);
                  }}
                />
              )}

              <div id="booking-dates" className="grid gap-4 sm:grid-cols-2">
                <Field controlId="booking-start">
                  <FieldLabel>{t("startDate")}</FieldLabel>
                  <RentalDatePicker
                    id="booking-start"
                    label={t("startDate")}
                    value={startDate}
                    disabled={isSubmitting || issued}
                    invalid={!!errors.startDate}
                    onChange={(value) =>
                      setValue("startDate", value, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: true,
                      })
                    }
                  />
                </Field>

                <Field controlId="booking-end">
                  <FieldLabel>{t("endDate")}</FieldLabel>
                  <RentalDatePicker
                    id="booking-end"
                    label={t("endDate")}
                    value={endDate}
                    min={
                      extending || issued
                        ? booking?.endDate
                        : startDate || undefined
                    }
                    disabled={isSubmitting}
                    invalid={!!errors.endDate}
                    onChange={(value) =>
                      setValue("endDate", value, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: true,
                      })
                    }
                  />
                </Field>
              </div>

              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t("dateHint")}
              </p>

              {issued ? (
                <p id="booking-gear" className="text-xs text-amber-700 dark:text-amber-400">
                  {t("issuedItemsLocked")}
                </p>
              ) : (
                <BookingEquipmentPicker
                  equipment={equipment}
                  items={items}
                  booking={booking}
                  datesValid={datesValid}
                  isSubmitting={isSubmitting}
                  isOccupied={isOccupied}
                  stock={stock}
                  full={full}
                  updateItems={updateItems}
                />
              )}

              <div id="booking-discounts" className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    {...register("travelDay")}
                    disabled={issued}
                  />
                  {t("travelDay")}
                </label>
                <p className="text-sm text-gray-500">{t("travelHint")}</p>
              </div>

              <section className="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {t("discount")}
                </h3>
                <div
                  role="group"
                  aria-label={t("discountType")}
                  className="inline-flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800"
                >
                  {(["percent", "fixed", "days"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={discountMode === mode}
                      onClick={() => {
                        if (mode === discountMode) return;
                        setValue("discountDays", 0, { shouldDirty: true, shouldValidate: true });
                        setDiscountMode(mode);
                        setValue("discountPercent", 0, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                        setValue("discountFixed", 0, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-brand-500 ${discountMode === mode ? "bg-white text-brand-700 shadow-theme-xs dark:bg-gray-700 dark:text-brand-400" : "text-gray-500 dark:text-gray-300"}`}
                    >
                      {t(`discountModes.${mode}`)}
                    </button>
                  ))}
                </div>
                <Field controlId="booking-discount-value">
                  <FieldLabel>
                    {discountMode === "percent"
                      ? t("discountPercentLabel")
                      : discountMode === "days" ? t("discountDaysLabel") : t("discountFixedLabel")}
                  </FieldLabel>
                  {discountMode === "days" ? (
                    <Input id="booking-discount-value" type="number" min={0} max={Math.max(0,calendarDays - Number(travelDay))} step={1} {...register("discountDays", {valueAsNumber:true})} />
                  ) : discountMode === "percent" ? (
                    <Input
                      id="booking-discount-value"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      {...register("discountPercent", { valueAsNumber: true })}
                      aria-invalid={!!errors.discountPercent}
                    />
                  ) : (
                    <Input
                      id="booking-discount-value"
                      type="number"
                      min="0"
                      max="2147483647"
                      step="1"
                      {...register("discountFixed", { valueAsNumber: true })}
                      aria-invalid={!!errors.discountFixed}
                    />
                  )}
                  {(errors.discountPercent || errors.discountFixed) && (
                    <p
                      role="alert"
                      className="mt-1 text-xs text-red-600 dark:text-red-400"
                    >
                      {t("discountInvalid")}
                    </p>
                  )}
                </Field>
                {pricing && (
                  <p className="text-sm font-semibold text-brand-700 dark:text-brand-400">
                    {t("discountAmount")}: −
                    {formatBookingMoney(pricing.discountAmount)}
                  </p>
                )}
                {!pricing && discountMode === "fixed" && discountFixed > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    {t("discountMaxHint")}
                  </p>
                )}
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {discountMode === "days" ? t("discountDaysHint", {max: Math.max(0, calendarDays - Number(travelDay))}) : t("discountHint")}
                </p>
              </section>

              <Field controlId="booking-notes">
                <FieldLabel>{t("notes")}</FieldLabel>
                <Textarea {...register("notes")} maxLength={2000} />
              </Field>
            </fieldset>

            <section
              id="booking-summary" aria-live="polite"
              className="space-y-2 rounded-xl bg-gray-50 p-4 dark:bg-gray-800"
            >
              <h3 className="font-semibold">{t("summary")}</h3>
              {booking && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t("previousTotal")}: {formatBookingMoney(booking.total)} ·{" "}
                  {t("alreadyPaid")}: {formatBookingMoney(booking.netPaid)}
                </p>
              )}
              <p className="text-sm">
                {t("selected", { count: selectedCount })}
              </p>

              {pricing ? (
                <>
                  <p className="text-sm">
                    {t("days", {
                      calendar: pricing.calendarDays,
                      paid: pricing.paidDays,
                    })}
                  </p>
                  <div className="flex justify-between text-sm">
                    <span>{t("subtotal")}</span>
                    <span>{formatBookingMoney(pricing.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>{t("discountAmount")}</span>
                    <span>{formatBookingMoney(pricing.discountAmount)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-semibold">
                    <span>{t("total")}</span>
                    <span>{formatBookingMoney(pricing.total)}</span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-gray-500">{t("invalidPricing")}</p>
              )}

              {booking && pricing && pricing.total < booking.netPaid && (
                <p
                  role="alert"
                  className="text-sm font-semibold text-red-600 dark:text-red-400"
                >
                  {t("errors.refundRequired")}
                </p>
              )}

              {items.length > 0 && (
                <section
                  aria-label={t("selectedEquipmentTitle")}
                  className="space-y-2 border-t border-gray-200 pt-3 dark:border-gray-700"
                >
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                    {t("selectedEquipmentTitle")}
                  </h4>
                  <ol className="space-y-2">
                    {items.map((selected, index) => {
                      const item = equipment.find(
                        (entry) => entry.id === selected.equipmentId,
                      );
                      if (!item) return null;
                      const conflicts = conflictsFor(item);
                      return (
                        <li
                          key={selected.equipmentId}
                          className={`flex min-w-0 flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5 ${conflicts.length||exceeds(item.tariff) ? "border-red-500 bg-red-50 dark:bg-red-950" : "border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"}`}
                        >
                          <span className="shrink-0 text-xs font-semibold text-gray-400 tabular-nums">
                            {index + 1}.
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold break-words text-gray-900 dark:text-gray-100">
                              <EquipmentAvailabilityLink id={item.id} label={item.name} />
                              {(selected.quantity ?? 1) > 1
                                ? ` × ${selected.quantity}`
                                : ""}
                            </span>
                            <span className="block text-xs text-gray-500 dark:text-gray-400">
                              {item.size} ·{" "}
                              {selected.complimentary
                                ? t("free")
                                : t("perDay", {
                                    amount: formatBookingMoney(
                                      booking?.items.find(
                                        (old) => old.equipmentId === item.id,
                                      )?.dailyRate ?? item.dailyRate,
                                    ),
                                  })}
                            </span>
                          </span>
                          {!issued && item.pooled && (
                            <Button type="button" variant="outline" size="sm"
                              aria-label={t("addOne", { name: item.name })}
                              disabled={isSubmitting || full(item.tariff) || (selected.quantity ?? 1) >= 999}
                              onClick={() => updateItems(items.map(entry => entry.equipmentId === item.id
                                ? { ...entry, quantity: Math.max(0, (entry.quantity ?? 1) || 0) + 1 } : entry))}>
                              +
                            </Button>
                          )}
                          {!issued && (
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() =>
                                updateItems(
                                  items.filter(
                                    (entry) =>
                                      entry.equipmentId !==
                                      selected.equipmentId,
                                  ),
                                )
                              }
                              aria-label={t("removeSelectedEquipment", {
                                name: item.name,
                              })}
                              className="shrink-0 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                            >
                              {t("removeEquipment")}
                            </button>
                          )}
                          {exceeds(item.tariff)&&<p className="w-full text-red-700 dark:text-red-300">{d("limitWarning")} · {stock.get(item.tariff)?.free}</p>}
                          {conflicts.length > 0 && <div className="w-full space-y-1 text-sm text-red-800 dark:text-red-200">
                            <strong>Занято · инв. № {item.code}</strong>
                            {conflicts.map(reservation => <p key={reservation.bookingId}>
                              {reservation.bookingId && <Link href={`/bookings/${reservation.bookingId}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Бронь #{reservation.bookingId.slice(0,8).toUpperCase()}</Link>}
                              {" · "}{formatBookingDate(reservation.startDate)} — {formatBookingDate(reservation.endDate)}
                              {reservation.status === "ISSUED" && reservation.endDate < today ? " · Не возвращено" : ""}
                            </p>)}
                          </div>}
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}

              <p className="text-xs text-gray-500">{t("previewHint")}</p>
            </section>

            {selectedUnavailable && (
              <p role="alert" className="text-sm text-red-600">
                Занятые позиции отмечены красным в списке «Снаряжение в брони». Измените даты или замените эти позиции.
              </p>
            )}

            {Object.keys(errors).length > 0 && (
              <p role="alert" className="text-sm text-red-600">
                {t("invalid")}
              </p>
            )}

            {error && (
              <p role="alert" className="text-sm text-red-600">
                {t(`errors.${error}`)}
              </p>
            )}
          </div>
          <div className="booking-form-actions">
            {selectedUnavailable&&<p role="alert" className="col-span-full text-xs">{[...stock.keys()].some(exceeds)?d("limitWarning"):t("errors.datesUnavailable")}</p>}
            {pricing && (
              <p className="booking-form-total text-sm font-semibold">
                {t("total")}: {formatBookingMoney(pricing.total)}
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                !pricing ||
                selectedUnavailable ||
                Boolean(booking && pricing.total < booking.netPaid)
              }
            >
              {t(isSubmitting ? "saving" : booking ? "saveChanges" : "save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
