"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import { Link, useRouter } from "@/i18n/navigation";
import OverviewPanel,{Events} from "./overview";
import type {Overview} from "@/lib/reports/overview";
import {RegenerateIcon} from "@/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import BookingActions from "@/components/main/bookings/booking-actions";
import BookingDetails from "@/components/main/bookings/booking-details";

import {
  getTodayKind,
  type TodayKind,
} from "@/lib/bookings/today";
import {
  formatBookingDate,
  formatBookingMoney,
  type BookingRow,
} from "@/lib/bookings/types";

type Props = {
  overview:Overview|null;
  rows: (BookingRow & { netPaid: number })[];
  today: string;
  shiftDate: string;
};

const kinds: TodayKind[] = ["pickup", "return", "overdue", "missed"];

const priority: Record<TodayKind, number> = {
  overdue: 0,
  missed: 1,
  pickup: 2,
  return: 3,
};

const colors: Record<TodayKind, string> = {
  pickup:
    "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  return:
    "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  overdue:
    "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
  missed:
    "bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
};

export default function TodayDashboard({ rows, today, overview, shiftDate }: Props) {
  const tomorrow = shiftDate !== today;
 const d=useTranslations("dashboard");
  const t = useTranslations("todayLive");
  const bookingsT = useTranslations("bookings");
  const router = useRouter();

  const [filter, setFilter] = useState<TodayKind | "all">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshing, startTransition] = useTransition();

  const selected = rows.find((row) => row.id === selectedId);

  const tasks = rows
    .flatMap((row) => {
      const kind = getTodayKind(row, shiftDate);
      return kind ? [{ row, kind }] : [];
    })
    .sort(
      (a, b) =>
        priority[a.kind] - priority[b.kind] ||
        a.row.endDate.localeCompare(b.row.endDate),
    );

  const moneyToCollect = tasks.reduce((sum, task) => {
    if (task.kind === "missed") return sum;
    return sum + Math.max(0, task.row.total - task.row.netPaid);
  }, 0);
  const pickupBalance = tasks
    .filter((task) => task.kind === "pickup")
    .reduce((sum, task) => sum + Math.max(0, task.row.total - task.row.netPaid), 0);
  const returnBalance = tasks
    .filter((task) => task.kind === "return" || task.kind === "overdue")
    .reduce((sum, task) => sum + Math.max(0, task.row.total - task.row.netPaid), 0);

  const search = query.trim().toLocaleLowerCase("ru");

  const visible = tasks.filter(({ row, kind }) => {
    if (filter !== "all" && filter !== kind) return false;

    const text = [
      row.id,
      row.customerName,
      row.customerPhone,
      ...row.items.map((item) => `${item.code} ${item.name}`),
    ]
      .join(" ")
      .toLocaleLowerCase("ru");

    return text.includes(search);
  });

  function refresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 text-gray-900 sm:space-y-5 dark:text-gray-100">
    <header className="alpine-today flex flex-wrap items-center justify-between gap-2">
    <div><h1>{d("title")}</h1>
    <p className="mt-1 text-sm text-gray-500">{new Date(shiftDate+"T12:00:00Z").toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:"Europe/Belgrade"})} · {formatBookingDate(shiftDate).slice(-4)}</p></div>
    <div className="flex max-w-full flex-wrap items-center gap-2 max-sm:w-full">
    <nav aria-label={d("shiftDay")} className="topride-surface flex gap-1 rounded-xl border p-1 max-sm:grow">
      {([false, true] as const).map(next => (
        <Link
          key={String(next)}
          href={next ? "/?day=tomorrow" : "/"}
          prefetch={false}
          scroll={false}
          aria-current={next === tomorrow ? "page" : undefined}
          className={buttonVariants({
            variant: next === tomorrow ? "default" : "ghost",
            size: "sm",
            className: "flex-1 px-3 max-[380px]:px-1.5 max-[380px]:text-xs",
          })}
        >
          {d(next ? "tomorrow" : "today")}
        </Link>
      ))}
    </nav>
    {tasks.some(task=>task.kind==="overdue")&&<a href="#tasks" onClick={()=>{setFilter("overdue");setQuery("")}} className="tr-button inline-flex min-h-9 items-center rounded-lg bg-red-500/10 px-3 text-sm font-semibold text-red-700 dark:text-red-300">{d("late")} · {tasks.filter(task=>task.kind==="overdue").length}</a>}
    <a href="#tasks" onClick={()=>{setFilter("all");setQuery("")}} className={buttonVariants({variant:"outline",size:"sm",className:"max-[380px]:px-2 max-[380px]:text-xs"})}>{d("skip")}</a>
    <Button type="button" variant="outline" size="icon-sm" className="max-sm:w-11" aria-label={t("refresh")} title={t("refresh")} disabled={refreshing} onClick={refresh}><RegenerateIcon className={refreshing?"animate-spin":""}/></Button></div>
    </header>
    {overview?<OverviewPanel data={overview} today={today}/>:<p role="alert">{d("unavailable")}</p>}
    <section id="tasks" className="scroll-mt-24 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
    <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold">
      {d("tasks")}
      <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-sm font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-300">
        {d(tomorrow ? "tomorrow" : "today")} · {formatBookingDate(shiftDate).slice(0,5)}
      </span>
    </h2>
    <Link href="/bookings" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-400">{t("bookings")} →</Link></div>
    <div className="topride-surface grid gap-3 rounded-2xl border p-3 sm:grid-cols-[auto_1fr] sm:items-center sm:p-4">
    <div className="flex flex-wrap gap-x-5 gap-y-2">
    {[[d("balance"),moneyToCollect],[t("pickupMoney"),pickupBalance],[t(tomorrow ? "plannedReturnMoney" : "returnMoney"),returnBalance]].map(([label,sum])=>
    <div key={label}><p className="text-xs text-gray-500">{label}</p><strong className="text-sm">{formatBookingMoney(Number(sum))}</strong></div>)}
    </div>
    <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} />
    </div>
    <div className="flex flex-wrap gap-2">
    {(["all",...kinds.filter(kind => !tomorrow || kind === "pickup" || kind === "return")] as const).map(kind=>{
    const count=kind==="all"?tasks.length:tasks.filter(task=>task.kind===kind).length;
    return <Button key={kind} size="sm" type="button" className="px-2.5 text-xs sm:text-sm" variant={filter===kind?"default":"outline"} aria-pressed={filter===kind} onClick={()=>setFilter(kind)}>{t(kind)}
    <span className={count>0&&kind==="overdue"&&filter!==kind?"rounded-md bg-red-500/15 px-1.5 text-red-600 dark:text-red-300":"opacity-80"}>{count}</span></Button>})}
    </div>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(18rem,1fr)]">
    <div className="min-w-0">
      {visible.length === 0 ? (
        <p
          role="status"
          className="topride-surface rounded-2xl border border-dashed p-8 text-center text-sm text-gray-500 dark:border-gray-700 sm:p-10"
        >
          {t(tasks.length ? "noMatches" : tomorrow ? "emptyTomorrow" : "empty")}
        </p>
      ) : (
        <div className="space-y-3">
          {visible.map(({ row, kind }) => (
            <article
              key={row.id}
              className="topride-surface rounded-xl border p-3 sm:rounded-2xl sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs ${colors[kind]}`}
                    >
                      {t(kind)}
                    </span>
                    <span className="text-xs text-gray-500">
                      {bookingsT("reference", { id: row.id.slice(0, 8) })}
                    </span>
                  </div>

                  <h2 className="mt-1 break-words font-semibold sm:mt-3">
                    {row.customerName}
                  </h2>
                  <a
                    href={`tel:${row.customerPhone}`}
                    className="mt-1 inline-block text-sm text-brand-600 hover:underline dark:text-brand-400"
                  >
                    {row.customerPhone}
                  </a>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedId(row.id)}
                >
                  {t("details")}
                </Button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-3 border-t border-gray-100 pt-2 text-sm dark:border-gray-800 sm:mt-4 sm:gap-4 sm:border-0 sm:pt-0">
                <div>
                  <p className="text-xs text-gray-500">{t("period")}</p>
                  <p className="mt-1">
                    {formatBookingDate(row.startDate)}
                    {" — "}
                    {formatBookingDate(row.endDate)}
                  </p>
                </div>
                <div className="text-end">
                  <p className="text-xs text-gray-500">{t("total")}</p>
                  <p className="mt-1 font-semibold">
                    {formatBookingMoney(row.total)}
                  </p>
                  <p className="mt-2 text-xs text-gray-500">{t("balanceDue")}</p>
                  <p className={`mt-0.5 font-semibold tabular-nums ${Math.max(0, row.total - row.netPaid) > 0 ? "text-amber-700 dark:text-amber-300" : "text-green-700 dark:text-green-400"}`}>
                    {formatBookingMoney(Math.max(0, row.total - row.netPaid))}
                  </p>
                </div>
              </div>

              <p className="mt-2 line-clamp-2 break-words text-xs text-gray-500 sm:mt-3 sm:line-clamp-none sm:text-sm">
                {row.items.map((item) => `${item.code} · ${item.name}`).join(", ")}
              </p>

              {kind === "missed" && (
                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  {t("missedHint")}
                </p>
              )}

              <div className="mt-2 sm:mt-4">
                <BookingActions
                  key={`${row.id}-${row.version}`}
                  booking={row}
                />
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mt-3 text-xs text-gray-500">{t(tomorrow ? "tomorrowHint" : "refreshHint")}</p>
      </div>
      {overview&&<Events data={overview}/>}
      </div></section>
      {selected && (
        <BookingDetails
          key={selected.id}
          booking={selected}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}