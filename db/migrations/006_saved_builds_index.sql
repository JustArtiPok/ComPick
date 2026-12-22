-- Однократное обновление существующей базы ComPick для MySQL 8.0.16+.
USE ComPick;

-- Для списка сборок пользователя от новых к старым MySQL читает индекс
-- в обратном порядке. Первое поле также поддерживает внешний ключ на users.
ALTER TABLE pc_configurations
    DROP INDEX idx_pc_configurations_user,
    ADD INDEX idx_pc_configurations_user_created (user_id, created_at);
