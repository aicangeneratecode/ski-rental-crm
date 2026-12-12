"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  CalendarIcon,
  BarChartIcon,
  BoxIcon,
  UserDollarIcon,
  ChevronRightIcon,
} from "@/icons";
import { formatBookingDate } from "@/lib/bookings/types";
import type { Overview } from "@/lib/reports/overview";
import Trend from "@/components/common/trend";

const panel = "topride-surface min-w-0 rounded-2xl border p-4 sm:p-5";
export default function OverviewPanel({
  data,
  today,
}: {
  data: Overview;
  today: string;
}) {
  const t = useTranslations("dashboard");
  const [period, setPeriod] = useState(7);
  const [series, setSeries] = useState<"net" | "bookings">("net");
  const latest = data.days.at(-1)!;
  const points = data.days
    .slice(-period)
    .map((row) => ({ day: row.day, value: row[series] }));
  const cards = [
    {
      key: "created",
      value: latest.bookings,
      Icon: CalendarIcon,
      link: "/bookings",
    },
    {
      key: "income",
      value: latest.net,
      Icon: BarChartIcon,
      link: "/reports/ledger?from=" + today + "&to=" + today,
    },
    {
      key: "debt",
      value: data.debt,
      Icon: UserDollarIcon,
      link: "/customers?debt=1",
    },
    {
      key: "issued",
      value: data.issued,
      Icon: BoxIcon,
      link: "/bookings?view=active",
    },
  ] as const;
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        {cards.map(({ key, value, Icon, link }) => (
          <Link
            key={key}
            prefetch={false}
            href={link}
            className="topride-kpi min-w-0 rounded-2xl border bg-surface p-4 hover:border-brand-500 sm:p-5"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-gray-600 sm:text-sm dark:text-gray-300">
              <Icon className="size-5 shrink-0 text-brand-600 dark:text-brand-500" />
              {t(key)}
            </div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-1.5">
              <strong className="text-xl leading-tight font-bold tracking-tight tabular-nums sm:text-3xl">
                {value.toLocaleString("ru")}
              </strong>
              {(key === "income" || key === "debt") && (
                <span className="text-xs text-gray-500">RSD</span>
              )}
            </div>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(18rem,1fr)]">
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-4">
              {(["net", "bookings"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={series === s}
                  className="border-b-2 border-transparent py-1.5 text-sm font-semibold text-gray-500 aria-pressed:border-brand-500 aria-pressed:text-gray-950 dark:aria-pressed:text-white"
                  onClick={() => setSeries(s)}
                >
                  {t(s)}
                </button>
              ))}
            </div>
            <select
              value={period}
              aria-label={t("period")}
              onChange={(e) => setPeriod(Number(e.target.value))}
              className="rounded-lg border-divider py-1.5 ps-3 text-xs"
            >
              {[7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  {t("days", { n })}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
            <strong className="text-xl tracking-tight">
              {points.reduce((n, p) => n + p.value, 0).toLocaleString("ru")}
              {series === "net" ? " RSD" : ""}
            </strong>
            <span className="text-xs text-gray-500">
              {t(series === "net" ? "netHint" : "bookingHint")}
            </span>
          </div>
          <Trend
            key={period + series}
            points={points}
            money={series === "net"}
            label={t(series)}
          />
        </section>
        <section className={panel}>
          <Link
            href="/calendar"
            className="flex items-center justify-between gap-2 font-semibold hover:text-brand-500"
          >
            {t("next")}
            <ChevronRightIcon className="size-5" />
          </Link>
          <div className="mt-3 divide-y divide-divider">
            {data.returns.map((r) => (
              <Link
                key={r.id}
                prefetch={false}
                href={"/bookings/" + r.id}
                className="flex min-h-12 items-center justify-between gap-2 py-2 text-sm hover:text-brand-500"
              >
                <span className="min-w-0 truncate">{r.name}</span>
                <span className="ms-auto shrink-0 text-xs text-gray-500">
                  {t("items", { n: r.count })}
                </span>
                <span
                  className={
                    r.date === today
                      ? "rounded-md bg-brand-500/15 px-2 py-1 text-xs font-semibold text-brand-700 dark:text-brand-400"
                      : "px-2 text-xs font-semibold"
                  }
                >
                  {r.date === today
                    ? t("today")
                    : formatBookingDate(r.date).slice(0, 5)}
                </span>
              </Link>
            ))}
            {!data.returns.length && (
              <p className="py-6 text-sm text-gray-500">{t("noReturns")}</p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
export function Events({ data }: { data: Overview }) {
  const t = useTranslations("dashboard");
  const h = useTranslations("bookingHistory.events");
  return (
    <section className={panel}>
      <h2 className="font-semibold">{t("events")}</h2>
      <div className="mt-2 divide-y divide-divider">
        {data.events.map((e) => (
          <Link
            key={e.id}
            prefetch={false}
            href={"/bookings/" + e.bookingId}
            className="flex items-center gap-3 py-3 text-sm hover:text-brand-500"
          >
            <span className="size-2 shrink-0 rounded-full bg-brand-500" />
            <span className="min-w-0 flex-1">
              <strong className="block truncate font-medium">{e.name}</strong>
              <span className="text-xs text-gray-500">{h(e.kind)}</span>
            </span>
            <time dateTime={e.time} className="text-xs text-gray-500">
              {new Date(e.time).toLocaleString("ru-RU", {
                timeZone: "Europe/Belgrade",
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </Link>
        ))}
        {!data.events.length && (
          <p className="py-5 text-sm text-gray-500">{t("empty")}</p>
        )}
      </div>
    </section>
  );
}
