-- Однократное обновление существующей базы ComPick для MySQL 8.0.16+.
-- Бюджет можно не указывать. Нулевое значение допустимо.
USE ComPick;

-- Если запрос вернул строки, уточните бюджеты этих сборок до запуска ALTER TABLE.
-- При наличии отрицательных значений MySQL отклонит изменение таблицы.
SELECT configuration_id, target_budget
FROM pc_configurations
WHERE target_budget < 0;

ALTER TABLE pc_configurations
    ADD CONSTRAINT chk_pc_configurations_budget_nonnegative CHECK (target_budget IS NULL OR target_budget >= 0);
