ALTER TABLE "TariffRate"
ADD COLUMN "stockLimit" INTEGER;

INSERT INTO "TariffRate" ("code", "rate", "stockLimit", "version", "updatedAt")
VALUES
  ('protection-top', 500, 4, 1, CURRENT_TIMESTAMP),
  ('protection-bottom', 300, 4, 1, CURRENT_TIMESTAMP),
  ('kneepads', 300, 4, 1, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO UPDATE
SET "stockLimit" = COALESCE("TariffRate"."stockLimit", 4);
