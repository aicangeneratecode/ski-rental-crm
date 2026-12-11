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
  const sizeNumber = (value: string) => {
    const match = value.match(/\\d+(?:[.,]\\d+)?/);
    return match ? Number(match[0].replace(",", ".")) : Number.POSITIVE_INFINITY;
  };

  return [...groups.values()].sort((a, b) => {
    const aCategory = a.tariff.startsWith("ski-")
      ? "skis"
      : a.tariff.startsWith("board-")
        ? "boards"
        : "";
    const bCategory = b.tariff.startsWith("ski-")
      ? "skis"
      : b.tariff.startsWith("board-")
        ? "boards"
        : "";

    if (aCategory && aCategory === bCategory) {
      return (
        sizeNumber(a.size) - sizeNumber(b.size) ||
        a.name.localeCompare(b.name, "ru") ||
        a.dailyRate - b.dailyRate
      );
    }

    return (
      a.name.localeCompare(b.name, "ru") ||
      a.size.localeCompare(b.size, "ru", { numeric: true }) ||
      a.dailyRate - b.dailyRate
    );
  });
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
