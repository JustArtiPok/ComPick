-- ComPick: проверка качества данных каталога (MySQL 8.0+).
-- Запускать после schema.sql и seed_data.sql.
-- Только SELECT: данные не изменяются.
-- В проверках 1–5 и 7 ожидается 0 нарушений; проверка 6 информационная.
USE ComPick;

-- 1. Тип памяти должен быть задан для ОЗУ и материнских плат MVP.
SELECT c.component_id, c.model, c.memory_type
FROM components AS c
JOIN component_categories AS cat ON cat.category_id = c.category_id
WHERE cat.name IN ('memory', 'motherboard')
  AND (c.memory_type IS NULL OR c.memory_type NOT IN ('DDR4', 'DDR5'));

-- 2. Тип памяти в каталоге не должен противоречить названию модели ОЗУ.
SELECT c.component_id, c.model, c.memory_type
FROM components AS c
JOIN component_categories AS cat ON cat.category_id = c.category_id
WHERE cat.name = 'memory'
  AND ((c.model LIKE '%DDR5%' AND NOT (c.memory_type <=> 'DDR5'))
    OR (c.model LIKE '%DDR4%' AND NOT (c.memory_type <=> 'DDR4')));

-- 3. Сокет должен быть указан для процессоров и материнских плат.
SELECT c.component_id, c.model, c.socket
FROM components AS c
JOIN component_categories AS cat ON cat.category_id = c.category_id
WHERE cat.name IN ('processor', 'motherboard')
  AND (c.socket IS NULL OR TRIM(c.socket) = '');

-- 4. Цена предложения и историческая цена не должны быть отрицательными.
SELECT 'store_offers' AS source_table, offer_id AS record_id, price
FROM store_offers WHERE price < 0
UNION ALL
SELECT 'offer_price_history', history_id, price
FROM offer_price_history WHERE price < 0;

-- 5. Статусы предложений, которые не поддерживает текущий backend.
SELECT offer_id, component_id, availability
FROM store_offers
WHERE availability NOT IN ('in_stock', 'out_of_stock', 'unknown');

-- 6. Возраст демонстрационных цен (NFR-04): только диагностика.
-- Старый демонстрационный срез не означает ошибку наполнения MVP.
SELECT offer_id, component_id, store_id, price, checked_at,
       TIMESTAMPDIFF(MINUTE, checked_at, NOW()) / 60.0 AS age_hours
FROM store_offers
WHERE checked_at < NOW() - INTERVAL 24 HOUR
ORDER BY checked_at, offer_id;

-- 7. Названия комплектующих и магазинов должны содержать непробельный символ.
SELECT 'components' AS source_table, component_id AS record_id, model AS title
FROM components
WHERE NOT REGEXP_LIKE(model, '[^[:space:]]')
UNION ALL
SELECT 'stores', store_id, name
FROM stores
WHERE NOT REGEXP_LIKE(name, '[^[:space:]]');
