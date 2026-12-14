"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

interface Props {
  id?: string;
  label: string;
  occupied?: boolean;
}

export default function EquipmentAvailabilityLink({ id, label, occupied }: Props) {
  const t = useTranslations("bookings");
  if (!id) return label;

  const title = t("openAvailability", { name: label });
  return (
    <Link
      href={{ pathname: "/equipment", query: { i: id, tab: "availability" } }}
      target="_blank"
      rel="noopener noreferrer"
      prefetch={false}
      title={title}
      className="inline-block max-w-full rounded-sm underline decoration-dotted underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:text-brand-300"
    >
      {label}
      {occupied && (
        <span className="text-red-700 dark:text-red-300">
          {" · "}{t("unitBusy")}
        </span>
      )}
      <span aria-hidden="true" className="text-brand-700 dark:text-brand-300"> ↗</span>
      <span className="sr-only"> {t("availabilityNewTab")}</span>
    </Link>
  );
}
