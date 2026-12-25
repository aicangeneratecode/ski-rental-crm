"use client";

import EquipmentAvailabilityLink from "./equipment-availability-link";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import {
  formatBookingMoney,
  type BookingEquipment,
} from "@/lib/bookings/types";
import type { CreateBookingInput } from "@/lib/bookings/schema";
import type { RentalRow } from "./booking-list-utils";
import { categories, getTariff } from "@/lib/equipment/tariffs";
import {
  firstAvailableUnit,
  familySorts,
  type FamilySort,
  groupEquipmentFamilies,
} from "@/lib/bookings/equipment-families";
import {
  kitPartCategory,
  kitProgress,
  rentalKits,
  type RentalKitId,
} from "@/lib/bookings/kits";

interface Props {
  equipment: BookingEquipment[];
  items: CreateBookingInput["items"];
  booking?: RentalRow;
  datesValid: boolean;
  isSubmitting: boolean;
  isOccupied: (item: BookingEquipment) => boolean;
  stock: ReadonlyMap<
    string,
    { limit: number; free: number; requested: number }
  >;
  full: (tariff: string) => boolean;
  updateItems: (next: CreateBookingInput["items"]) => void;
}

export default function BookingEquipmentPicker({
  equipment,
  items,
  booking,
  datesValid,
  isSubmitting,
  isOccupied,
  stock,
  full,
  updateItems,
}: Props) {
  const t = useTranslations("bookings");
  const d = useTranslations("dashboard");
  const inventory = useTranslations("inventory");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [kit, setKit] = useState<RentalKitId | null>(null);
  const [sort, setSort] = useState<FamilySort>("sizeAsc");
  const [onlyFree, setOnlyFree] = useState(false);
  const start = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  function showFirst() {
    list.current?.scrollTo({ top: 0 });
    requestAnimationFrame(() =>
      start.current?.scrollIntoView({ block: "start", behavior: "instant" }),
    );
  }
  const selectedEquipmentIds = new Set(items.map((item) => item.equipmentId));
  const query = search.trim().toLowerCase();
  const visibleEquipment = equipment.filter(
    (item) =>
      (item.status === undefined ||
        item.status === "READY" ||
        booking?.items.some((selected) => selected.equipmentId === item.id)) &&
      (!onlyFree ||
        !datesValid ||
        selectedEquipmentIds.has(item.id) ||
        (!isOccupied(item) && !full(item.tariff))) &&
      (category === "all" || getTariff(item.tariff)?.category === category) &&
      (!query ||
        `${item.code} ${item.name} ${item.size} ${item.tariff} ${inventory("tariffs." + item.tariff)}`
          .toLowerCase()
          .includes(query)),
  );
  const equipmentGroups = categories
    .map((value) => {
      const members = visibleEquipment.filter(
        (item) => getTariff(item.tariff)?.category === value,
      );
      return {
        category: value,
        families: groupEquipmentFamilies(members, sort),
        count: members.length,
      };
    })
    .filter((group) => group.count > 0);

  return (
    <section className="min-w-0 space-y-3">
      <h3 className="text-base font-semibold">{t("equipment")}</h3>
      <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50/40 p-3 dark:border-gray-700 dark:bg-gray-800/50">
        <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">
          {t("kitTemplates")}
        </p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(rentalKits) as RentalKitId[]).map((id) => (
            <button
              type="button"
              key={id}
              aria-pressed={kit === id}
              onClick={() => {
                setKit(id);
                setCategory(kitPartCategory(rentalKits[id][0]));
                setSearch("");
                showFirst();
              }}
              className={
                "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors " +
                (kit === id
                  ? "border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-300"
                  : "border-gray-200 bg-white text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300")
              }
            >
              {t(("kits." + id) as "kits.ski")}
            </button>
          ))}
          {kit && (
            <button
              type="button"
              onClick={() => setKit(null)}
              className="rounded-lg px-2 py-2 text-xs text-gray-500 underline underline-offset-2 dark:text-gray-400"
            >
              {t("clearKit")}
            </button>
          )}
        </div>
        {kit && (
          <>
            <div className="flex flex-wrap gap-2">
              {kitProgress(
                kit,
                items.map(
                  (selected) =>
                    equipment.find((item) => item.id === selected.equipmentId)
                      ?.tariff ?? "",
                ),
              ).map(({ part, selected }) => (
                <button
                  type="button"
                  key={part}
                  onClick={() => {
                    setCategory(kitPartCategory(part, kit));
                    setSearch("");
                    showFirst();
                  }}
                  className={
                    "rounded-lg border px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-brand-500 " +
                    (selected
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                      : "border-gray-200 bg-white text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300")
                  }
                >
                  {selected ? "✓ " : "○ "}
                  {t(("kitParts." + part) as "kitParts.skis")}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("kitHint")}
            </p>
          </>
        )}
      </div>

      <div ref={start} id="booking-gear" className="min-w-0">
        <div className="gear-toolbar">
          <div className="grid min-w-0 grid-cols-2 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,13rem)_auto]">
            <Input
              type="search"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.blur();
                  showFirst();
                }
              }}
              className="col-span-2 sm:col-span-1"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                showFirst();
              }}
              placeholder={t("searchEquipment")}
              aria-label={t("searchEquipment")}
            />
            <select
              aria-label={t("equipmentCategory")}
              className="h-11 w-full border-divider px-2 text-sm sm:hidden"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                showFirst();
              }}
            >
              <option value="all">{t("allShort")}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {t("categories." + c)}
                </option>
              ))}
            </select>
            <select
              aria-label={d("sort")}
              className="h-11 w-full border-divider px-2 text-sm"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as FamilySort);
                showFirst();
              }}
            >
              {familySorts.map((s) => (
                <option value={s} key={s}>
                  {t("gearSort." + s)}
                </option>
              ))}
            </select>
            {datesValid ? (
              <label className="col-span-2 flex min-h-9 cursor-pointer items-center gap-2 text-sm sm:col-span-1 sm:ps-1">
                <input
                  type="checkbox"
                  className="size-4 rounded text-brand-500"
                  checked={onlyFree}
                  onChange={(e) => {
                    setOnlyFree(e.target.checked);
                    showFirst();
                  }}
                />
                {t("onlyAvailable")}
              </label>
            ) : (
              <button
                type="button"
                className="col-span-2 min-h-9 text-start text-sm font-semibold text-brand-700 sm:col-span-1 dark:text-brand-300"
                onClick={() =>
                  document
                    .getElementById("booking-dates")
                    ?.scrollIntoView({ block: "start" })
                }
              >
                {t("setDates")}
              </button>
            )}
          </div>
          <div
            role="group"
            aria-label={t("equipmentCategory")}
            className="hidden flex-wrap gap-1.5 sm:flex"
          >
            {["all", ...categories].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={category === value}
                onClick={() => {
                  setCategory(value);
                  showFirst();
                }}
                className="rounded-lg border border-divider px-2.5 py-2 text-sm font-medium transition-colors hover:border-brand-400 aria-pressed:border-brand-500 aria-pressed:bg-brand-500 aria-pressed:text-gray-950"
              >
                {value === "all" ? t("allShort") : t("categories." + value)}
              </button>
            ))}
          </div>
        </div>
        <div
          ref={list}
          className="booking-equipment-list space-y-4"
          role="region"
          aria-label={t("equipment")}
          tabIndex={0}
        >
          {equipmentGroups.map((group) => (
            <div key={group.category} className="space-y-2">
              <div className="flex items-center justify-between gap-2 py-1">
                <h4 className="font-bold">
                  {t("categories." + group.category)}
                </h4>
                <span className="text-xs text-gray-500">
                  {t("categoryCount", { count: group.count })}
                </span>
              </div>
              {group.families.map((family) => {
                const capacity = stock.get(family.tariff);
                const chosen = family.units.filter((unit) =>
                  selectedEquipmentIds.has(unit.id),
                );
                const available = family.units.filter(
                  (unit) =>
                    (unit.status === undefined || unit.status === "READY") &&
                    !selectedEquipmentIds.has(unit.id) &&
                    !isOccupied(unit),
                );
                const nextUnit = firstAvailableUnit(
                  family,
                  selectedEquipmentIds,
                  isOccupied,
                );
                const pooled = family.units[0].pooled;
                const count = chosen.reduce(
                  (sum, unit) =>
                    sum +
                    (items.find((item) => item.equipmentId === unit.id)
                      ?.quantity || 1),
                  0,
                );

                return (
                  <div
                    key={family.key}
                    className="gear-row space-y-2 rounded-xl border border-divider bg-white p-3 sm:px-4 dark:bg-gray-900"
                    data-picked={chosen.length > 0}
                  >
                    <div className="gear-line">
                      <div className="gear-model">
                        {(!pooled || /[0-9]/.test(family.size)) && (
                          <span className="gear-size">{family.size}</span>
                        )}
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-gray-900 dark:text-gray-100">
                            {family.units.length === 1 ? (
                              <EquipmentAvailabilityLink
                                id={family.units[0].id}
                                label={family.name}
                              />
                            ) : family.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {inventory("tariffs." + family.tariff)}
                            {pooled && family.size && !/[0-9]/.test(family.size)
                              ? " · " + family.size
                              : ""}
                          </p>
                          {family.units.length > 1 && (
                            <div className="flex flex-wrap items-center gap-x-3 text-sm">
                              {family.units.map((unit) => (
                                <EquipmentAvailabilityLink
                                  key={unit.id}
                                  id={unit.id}
                                  label={`#${unit.code}`}
                                  occupied={isOccupied(unit)}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="gear-rate text-sm">
                        <div className="font-medium tabular-nums">
                          {t("perDay", {
                            amount: formatBookingMoney(family.dailyRate),
                          })}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {datesValid &&
                            (capacity
                              ? d("stockHint", {
                                  free: capacity.free,
                                  limit: capacity.limit,
                                })
                              : pooled
                                ? t("pooledHint")
                                : t("familyAvailable", {
                                    count: available.length,
                                  }))}
                          {chosen.length > 0 && (
                            <span className="font-semibold text-brand-700 dark:text-brand-300">
                              {" "}
                              {t("familySelected", { count })}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={
                          !datesValid ||
                          !nextUnit ||
                          full(family.tariff) ||
                          items.length >= 100 ||
                          isSubmitting
                        }
                        onClick={() => {
                          if (!nextUnit) return;
                          updateItems([
                            ...items,
                            {
                              equipmentId: nextUnit.id,
                              complimentary: false,
                              quantity: 1,
                            },
                          ]);
                        }}
                        className="min-h-11 rounded-lg border border-brand-300 bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-200"
                      >
                        {t("familyAdd")}
                      </button>
                    </div>
                    {chosen.map((item, index) => {
                      const selected = items.find(
                        (entry) => entry.equipmentId === item.id,
                      );
                      if (!selected) return null;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs dark:bg-gray-800"
                        >
                          <span className="font-semibold">
                            {t("familyUnit", { index: index + 1 })} · #
                            {item.code}
                          </span>
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="flex items-center gap-2">
                              {t("dailyRateLabel")}
                              <Input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={1000000}
                                step={1}
                                className="w-24"
                                value={selected.dailyRate ?? booking?.items.find((entry) => entry.equipmentId === item.id)?.dailyRate ?? item.dailyRate}
                                aria-label={t("dailyRateFor", { name: item.name })}
                                disabled={isSubmitting}
                                onChange={(event) => updateItems(items.map((entry) =>
                                  entry.equipmentId === item.id
                                    ? { ...entry, dailyRate: event.target.value === "" ? NaN : Number(event.target.value) }
                                    : entry
                                ))}
                              />
                            </label>
                            {item.pooled && (
                              <label className="flex items-center gap-2">
                                {t("quantity")}
                                <Input
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={999}
                                  step={1}
                                  className="w-20"
                                  value={
                                    Number.isNaN(selected.quantity)
                                      ? ""
                                      : (selected.quantity ?? 1)
                                  }
                                  aria-label={t("quantityFor", {
                                    name: item.name,
                                  })}
                                  disabled={isSubmitting}
                                  onChange={(event) =>
                                    updateItems(
                                      items.map((entry) =>
                                        entry.equipmentId === item.id
                                          ? {
                                              ...entry,
                                              quantity:
                                                event.target.value === ""
                                                  ? NaN
                                                  : Number(event.target.value),
                                            }
                                          : entry,
                                      ),
                                    )
                                  }
                                />
                              </label>
                            )}
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={selected.complimentary}
                                disabled={isSubmitting}
                                onChange={(event) =>
                                  updateItems(
                                    items.map((entry) =>
                                      entry.equipmentId === item.id
                                        ? {
                                            ...entry,
                                            complimentary: event.target.checked,
                                          }
                                        : entry,
                                    ),
                                  )
                                }
                              />
                              {t("free")}
                            </label>
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() =>
                                updateItems(
                                  items.filter(
                                    (entry) => entry.equipmentId !== item.id,
                                  ),
                                )
                              }
                              className="min-h-9 font-semibold text-red-600 hover:underline dark:text-red-400"
                            >
                              {t("removeEquipment")}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
          {visibleEquipment.length === 0 && (
            <p role="status" className="py-6 text-center text-sm text-gray-500">
              {t("noEquipment")}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
