import type { BookingEquipment } from "./types";

export type EquipmentFamily = {
  key: string;
  name: string;
  size: string;
  tariff: string;
  dailyRate: number;
  units: BookingEquipment[];
};

/** Group truly identical model/size/tariff/rate units; never combine sizes. */
export function groupEquipmentFamilies(
  equipment: BookingEquipment[],
  sort: FamilySort = "sizeAsc",
): EquipmentFamily[] {
  const groups = new Map<string, EquipmentFamily>();
  for (const item of equipment) {
    const key = [
      item.tariff.trim().toLocaleLowerCase("ru"),
      item.name.trim().toLocaleLowerCase("ru"),
      item.size.trim().toLocaleLowerCase("ru"),
      String(item.dailyRate),
      item.pooled ? item.id : "unit",
    ].join("\u0000");
    let family = groups.get(key);
    if (!family) {
      family = {
        key,
        name: item.name,
        size: item.size,
        tariff: item.tariff,
        dailyRate: item.dailyRate,
        units: [],
      };
      groups.set(key, family);
    }
    family.units.push(item);
  }
  return [...groups.values()].sort((a, b) => compareEquipment(a, b, sort));
}

export const familySorts = [
  "sizeAsc",
  "sizeDesc",
  "nameAsc",
  "nameDesc",
  "priceAsc",
  "priceDesc",
] as const;
export type FamilySort = (typeof familySorts)[number];

const natural = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });

function length(size: string) {
  // Parse the actual size field (e.g. 156W, 162 см or 26,5), never model numbers.
  const value = size.match(/\d+(?:[.,]\d+)?/)?.[0];
  return value ? Number(value.replace(",", ".")) : null;
}

function compareSizes(a: string, b: string, direction: number) {
  const left = length(a);
  const right = length(b);
  if (left !== null && right !== null) return (left - right) * direction;
  // Missing lengths go last in both directions.
  if (left !== null || right !== null) return left === null ? 1 : -1;
  if (!a.trim() || !b.trim()) return Number(!a.trim()) - Number(!b.trim());
  return natural.compare(a, b) * direction;
}

type SortableGear = Pick<EquipmentFamily, "name" | "size" | "dailyRate">;

export function compareEquipment(
  a: SortableGear,
  b: SortableGear,
  sort: FamilySort,
) {
  const direction = sort.endsWith("Desc") ? -1 : 1;
  const byName = natural.compare(a.name, b.name);
  const byRate = a.dailyRate - b.dailyRate;
  const bySize = compareSizes(
    a.size,
    b.size,
    sort.startsWith("size") ? direction : 1,
  );
  if (sort.startsWith("name")) return byName * direction || bySize || byRate;
  if (sort.startsWith("price")) return byRate * direction || bySize || byName;
  return bySize || byName || byRate;
}

/** Chooses a concrete unused unit; the server still checks it when saving. */
export function firstAvailableUnit(
  family: EquipmentFamily,
  selected: ReadonlySet<string>,
  occupied: (equipment: BookingEquipment) => boolean,
): BookingEquipment | undefined {
  return family.units
    .filter(
      (item) =>
        (item.status === undefined || item.status === "READY") &&
        !selected.has(item.id) &&
        !occupied(item),
    )
    .sort((a, b) => a.code.localeCompare(b.code))[0];
}
