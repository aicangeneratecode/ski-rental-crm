"use client";
import { useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import RentalDatePicker from "@/components/ui/rental-date-picker";
import { checkAgreementVersion } from "@/lib/agreements/check";
import {
  type AgreementBooking,
  type AgreementFields,
} from "@/lib/agreements/types";
import AgreementDocument from "./agreement-document";

const schema = z.object({
  date: z.iso.date(),
});
interface Props {
  booking: AgreementBooking;
  today: string;
}
export default function AgreementPreview({ booking, today }: Props) {
  const t = useTranslations("agreement");
  const [error, setError] = useState("");
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ date: string }>({
    resolver: zodResolver(schema),
    defaultValues: { date: today },
  });
  const date = useWatch({ control, name: "date" }) ?? today;
  const fields: AgreementFields = {
    number: "",
    date,
    fullName: "",
    passportNumber: "",
    passportIssuer: "",
    passportDate: "",
  };
  const cancelled = booking.status === "CANCELLED";

  async function print() {
    setError("");
    try {
      if (
        !(await checkAgreementVersion({
          id: booking.id,
          version: booking.version,
        }))
      ) {
        setError(t("stale"));
        return;
      }
      await document.fonts.ready;
      window.print();
    } catch {
      setError(t("failed"));
    }
  }

  return (
    <main className="agreement-workspace">
      <form
        className="agreement-toolbar rounded-xl border border-gray-200 bg-white p-5 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        onSubmit={handleSubmit(print)}
        autoComplete="off"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold">{t("title")}</h1>
          <Link
            className={buttonVariants({ variant: "outline" })}
            href="/bookings"
          >
            {t("back")}
          </Link>
        </div>
        <p className="mt-3 text-sm">
          Номер договора, ФИО и паспортные данные оставлены пустыми для
          заполнения от руки.
        </p>
        <div className="mt-4 max-w-sm">
          <Field>
            <FieldLabel htmlFor="agreement-date">{t("date")}</FieldLabel>
            <Controller
              name="date"
              control={control}
              render={({ field }) => (
                <RentalDatePicker
                  id="agreement-date"
                  label={t("date")}
                  value={field.value}
                  onChange={field.onChange}
                  clearable={false}
                />
              )}
            />
          </Field>
        </div>
        <p className="mt-3 text-sm">{t("printHint")}</p>
        {cancelled && (
          <p className="mt-3" role="alert">
            {t("cancelled")}
          </p>
        )}
        {error && (
          <p className="mt-3" role="alert">
            {error}
          </p>
        )}
        <Button
          className="mt-4"
          type="submit"
          disabled={cancelled || isSubmitting}
        >
          {isSubmitting ? t("checking") : t("print")}
        </Button>
      </form>
      {!cancelled && <AgreementDocument booking={booking} fields={fields} />}
    </main>
  );
}
