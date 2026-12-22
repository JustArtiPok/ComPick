-- Однократное обновление существующей базы ComPick для MySQL 8.0.16+.
USE ComPick;

-- Сначала выполните SELECT отдельно. Если он вернул строки, уточните названия
-- и исправьте их до запуска обоих ALTER TABLE. Таблицы изменяются независимо.
SELECT 'components' AS source_table, component_id AS record_id, model AS title
FROM components
WHERE NOT REGEXP_LIKE(model, '[^[:space:]]')
UNION ALL
SELECT 'stores', store_id, name
FROM stores
WHERE NOT REGEXP_LIKE(name, '[^[:space:]]');

ALTER TABLE components
    ADD CONSTRAINT chk_components_model_nonblank
        CHECK (REGEXP_LIKE(model, '[^[:space:]]'));

ALTER TABLE stores
    ADD CONSTRAINT chk_stores_name_nonblank
        CHECK (REGEXP_LIKE(name, '[^[:space:]]'));
