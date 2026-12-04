-- Additive: existing booking prices and amounts remain unchanged.
ALTER TABLE "Equipment" ADD COLUMN "pooled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "BookingItem" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_quantity_check" CHECK ("quantity" BETWEEN 1 AND 999);
-- These categories are rented by quantity, without choosing a concrete unit.
UPDATE "Equipment" SET "pooled" = true, "version" = "version" + 1
WHERE "tariff" IN ('helmet', 'protection-top', 'protection-bottom', 'kneepads');
