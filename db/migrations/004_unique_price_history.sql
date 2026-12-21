-- Однократное обновление существующей базы ComPick для MySQL 8.0.16+.
-- За один момент у предложения могут различаться цена или наличие.
USE ComPick;

-- Если есть точные дубли, сначала проверьте их. ALTER TABLE в этом случае
-- завершится ошибкой, сохранив все строки и прежний индекс.
SELECT offer_id, recorded_at, price, availability, COUNT(*) AS copies
FROM offer_price_history
GROUP BY offer_id, recorded_at, price, availability
HAVING COUNT(*) > 1;

-- Первые два поля нового индекса сохраняют поиск по предложению и времени.
ALTER TABLE offer_price_history
    DROP INDEX idx_offer_price_history_offer_time,
    ADD UNIQUE KEY uq_offer_price_history_snapshot (offer_id, recorded_at, price, availability);
