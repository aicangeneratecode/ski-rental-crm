-- Only explicit boot labels qualify. A brand, model or fastening system alone is ambiguous.
WITH labels AS (
  SELECT id,
    lower(trim(name)) IN ('boots ski', 'ski boots', 'лыжные ботинки', 'горнолыжные ботинки') AS ski,
    lower(trim(name)) IN ('boots snowboard', 'snowboard boots', 'сноубордические ботинки', 'ботинки для сноуборда') AS snowboard
  FROM "Equipment" WHERE tariff = 'boots'
)
UPDATE "Equipment" e
SET tariff = CASE WHEN labels.ski THEN 'ski-boots' ELSE 'snowboard-boots' END,
    version = e.version + 1
FROM labels WHERE e.id = labels.id AND (labels.ski OR labels.snowboard);
