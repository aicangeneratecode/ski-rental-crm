UPDATE "Equipment" SET "pooled" = true, "version" = "version" + 1
WHERE NOT "pooled" AND "tariff" IN ('goggles', 'goggles-premium');
