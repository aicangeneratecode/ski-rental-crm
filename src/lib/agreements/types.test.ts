import assert from "node:assert/strict";
import test from "node:test";
import { compareAgreementLines, agreementDate, agreementNumber, rentalCalendarDays } from "./types";
test("rental days are inclusive and independent of DST", () => {
  assert.equal(rentalCalendarDays("2026-03-28", "2026-03-30"), 3);
  assert.equal(rentalCalendarDays("2026-10-24", "2026-10-26"), 3);
  assert.equal(rentalCalendarDays("2026-12-31", "2027-01-02"), 3);
  assert.equal(rentalCalendarDays("2028-02-28", "2028-03-01"), 3);
  assert.equal(rentalCalendarDays("2026-11-09", "2026-11-09"), 1);
});
test("contract reference preserves booking identity and dates support empty passport fields", () => {
  assert.equal(agreementNumber("a-b-c"), "TR-a-b-c");
  assert.equal(agreementDate("2026-11-09"), "09.11.2026");
  assert.equal(agreementDate(""), "________________");
});

test("contract groups use tariffs, then saved rates descending, keeping ties stable", () => {
  const line = (tariff: string, dailyRate: number) => ({ equipment: { tariff }, dailyRate });
  const lines = [
    line("helmet", 900), line("ski-boots", 500), line("board-premium", 400),
    line("boots", 500), line("ski-extreme", 2500), line("pants-premium", 1000),
    line("snowboard-boots", 600), line("poles", 250), line("unknown", 300),
  ];
  assert.deepEqual(lines.sort(compareAgreementLines).map(row => row.equipment.tariff), [
    "ski-extreme", "board-premium", "pants-premium", "snowboard-boots",
    "ski-boots", "boots", "helmet", "unknown", "poles",
  ]);
});
