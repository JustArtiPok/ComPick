-- Однократное обновление существующей базы ComPick для MySQL 8.0.16+.
-- Ноль и отсутствие характеристики допустимы. NULLIF учитывает явный null в JSON.
USE ComPick;

-- Перед ALTER TABLE проверьте найденные модели и уточните отрицательные значения.
-- Все ограничения добавляются вместе. Скрипт не исправляет исходные данные.
SELECT component_id, model, tdp_w, length_mm, specifications
FROM components
WHERE tdp_w < 0
   OR length_mm < 0
   OR NULLIF(specifications->>'$.base_power_draw', 'null') < 0
   OR NULLIF(specifications->>'$.wattage', 'null') < 0
   OR NULLIF(specifications->>'$.max_gpu_length_mm', 'null') < 0
   OR NULLIF(specifications->>'$.capacity_gb', 'null') < 0
   OR NULLIF(specifications->>'$.modules_count', 'null') < 0
   OR NULLIF(specifications->>'$.frequency_mhz', 'null') < 0
   OR NULLIF(specifications->>'$.memory_slots', 'null') < 0
   OR NULLIF(specifications->>'$.max_memory_gb', 'null') < 0
   OR NULLIF(specifications->>'$.max_memory_frequency_mhz', 'null') < 0;

ALTER TABLE components
    ADD CONSTRAINT chk_components_tdp_w_nonnegative
        CHECK (tdp_w >= 0),
    ADD CONSTRAINT chk_components_length_mm_nonnegative
        CHECK (length_mm >= 0),
    ADD CONSTRAINT chk_components_base_power_draw_nonnegative
        CHECK (NULLIF(specifications->>'$.base_power_draw', 'null') >= 0),
    ADD CONSTRAINT chk_components_wattage_nonnegative
        CHECK (NULLIF(specifications->>'$.wattage', 'null') >= 0),
    ADD CONSTRAINT chk_components_max_gpu_length_mm_nonnegative
        CHECK (NULLIF(specifications->>'$.max_gpu_length_mm', 'null') >= 0),
    ADD CONSTRAINT chk_components_capacity_gb_nonnegative
        CHECK (NULLIF(specifications->>'$.capacity_gb', 'null') >= 0),
    ADD CONSTRAINT chk_components_modules_count_nonnegative
        CHECK (NULLIF(specifications->>'$.modules_count', 'null') >= 0),
    ADD CONSTRAINT chk_components_frequency_mhz_nonnegative
        CHECK (NULLIF(specifications->>'$.frequency_mhz', 'null') >= 0),
    ADD CONSTRAINT chk_components_memory_slots_nonnegative
        CHECK (NULLIF(specifications->>'$.memory_slots', 'null') >= 0),
    ADD CONSTRAINT chk_components_max_memory_gb_nonnegative
        CHECK (NULLIF(specifications->>'$.max_memory_gb', 'null') >= 0),
    ADD CONSTRAINT chk_components_max_memory_frequency_mhz_nonnegative
        CHECK (NULLIF(specifications->>'$.max_memory_frequency_mhz', 'null') >= 0);
