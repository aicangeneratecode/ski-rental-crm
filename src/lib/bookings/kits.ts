import { getTariff } from "@/lib/equipment/tariffs";

export const rentalKits = {
  ski: ["skis", "boots", "helmet"],
  snowboard: ["boards", "boots", "helmet"],
  skiBasic: ["skis", "boots", "poles"],
} as const;

export type RentalKitId = keyof typeof rentalKits;
export type KitPart = (typeof rentalKits)[RentalKitId][number];

export function matchesKitPart(tariff: string, part: KitPart, kit?: RentalKitId): boolean {
  if (part === "skis" || part === "boards") {
    return getTariff(tariff)?.category === part;
  }
  if (part === "boots" && kit && tariff !== "boots") {
    return tariff === kitPartCategory(part, kit);
  }
  return tariff === part;
}

export function kitPartCategory(part: KitPart, kit?: RentalKitId) {
  if (part === "skis" || part === "boards") return part;
  if (part === "boots" && kit) return kit === "snowboard" ? "snowboard-boots" : "ski-boots";
  return "equipment";
}

export function kitProgress(id: RentalKitId, selectedTariffs: string[]) {
  return rentalKits[id].map((part) => ({
    part,
    selected: selectedTariffs.some((tariff) => matchesKitPart(tariff, part, id)),
  }));
}
