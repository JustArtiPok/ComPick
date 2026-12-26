-- Однократное обновление существующей базы ComPick для MySQL 8.0.16+.
-- Нужны права ALTER и TRIGGER. Для старых сборок используем дату создания.
USE ComPick;

ALTER TABLE pc_configurations
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (created_at) ON UPDATE CURRENT_TIMESTAMP;

-- Изменение состава тоже меняет дату сборки. Простое чтение её не затрагивает.
CREATE TRIGGER trg_configuration_items_insert
AFTER INSERT ON configuration_items FOR EACH ROW
UPDATE pc_configurations
SET updated_at = CURRENT_TIMESTAMP
WHERE configuration_id = NEW.configuration_id;

CREATE TRIGGER trg_configuration_items_update
AFTER UPDATE ON configuration_items FOR EACH ROW
UPDATE pc_configurations
SET updated_at = CURRENT_TIMESTAMP
WHERE configuration_id IN (OLD.configuration_id, NEW.configuration_id)
  AND (OLD.configuration_id <> NEW.configuration_id
       OR OLD.component_id <> NEW.component_id
       OR OLD.quantity <> NEW.quantity);

CREATE TRIGGER trg_configuration_items_delete
AFTER DELETE ON configuration_items FOR EACH ROW
UPDATE pc_configurations
SET updated_at = CURRENT_TIMESTAMP
WHERE configuration_id = OLD.configuration_id;
