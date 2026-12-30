export const tariffs = [
  { code: "ski-premium", category: "skis", rate: 2000 },
  { code: "ski-junior", category: "skis", rate: 1000 },
  { code: "ski-extreme", category: "skis", rate: 2500 },
  { code: "board-premium", category: "boards", rate: 2000 },
  { code: "board-extreme", category: "boards", rate: 2500 },
  { code: "ski-boots", category: "ski-boots", rate: 500 },
  { code: "snowboard-boots", category: "snowboard-boots", rate: 500 },
  { code: "boots", category: "equipment", rate: 500 },
  { code: "goggles", category: "equipment", rate: 300 },
  { code: "goggles-premium", category: "equipment", rate: 500 },
  { code: "poles", category: "equipment", rate: 250 },
  { code: "bindings", category: "equipment", rate: 250 },
  { code: "case", category: "equipment", rate: null },
  { code: "jacket-comfort", category: "clothes", rate: 500 },
  { code: "jacket-premium", category: "clothes", rate: 1000 },
  { code: "pants-comfort", category: "clothes", rate: 500 },
  { code: "pants-premium", category: "clothes", rate: 1000 },
  { code: "gloves", category: "clothes", rate: 300 },
  { code: "helmet", category: "equipment", rate: 500 },
  { code: "protection-top", category: "equipment", rate: 500 },
  { code: "protection-bottom", category: "equipment", rate: 300 },
  { code: "kneepads", category: "equipment", rate: 300 },
] as const;
export const categories = [
  "skis",
  "boards",
  "ski-boots",
  "snowboard-boots",
  "equipment",
  "clothes",
] as const;
export const statuses = ["READY", "MAINTENANCE", "ARCHIVED"] as const;
export type TariffCode = (typeof tariffs)[number]["code"];
export function getTariff(code: string) {
  return tariffs.find((tariff) => tariff.code === code);
}
export function formatRsd(value: number) {
  return (
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(value) +
    " RSD"
  );
}

export function bookingCategoryOrder(tariff: string) {
  const category = getTariff(tariff)?.category;
  if (category === "skis") return 0;
  if (category === "boards") return 1;
  if (
    category === "ski-boots" ||
    category === "snowboard-boots" ||
    tariff === "boots"
  )
    return 2;
  if (tariff === "helmet") return 3;
  return 4;
}
