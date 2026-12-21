-- Однократное обновление существующей базы ComPick для MySQL 8.0.16+.
-- Перед запуском выполните проверку № 4 из db/validate_data.sql.
-- Если она нашла отрицательные цены, сначала уточните и исправьте их.
-- Каждый ALTER TABLE выполняется отдельно. Данные не перезаписываются.
USE ComPick;

ALTER TABLE store_offers
    ADD CONSTRAINT chk_store_offers_price_nonnegative CHECK (price >= 0);

ALTER TABLE offer_price_history
    ADD CONSTRAINT chk_offer_price_history_price_nonnegative CHECK (price >= 0);
