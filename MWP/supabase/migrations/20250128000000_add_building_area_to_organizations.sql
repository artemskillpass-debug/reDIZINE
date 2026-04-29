-- ============================================
-- ДОБАВЛЕНИЕ ПОЛЯ building_area_m2 В ТАБЛИЦУ organizations
-- ============================================

-- Добавляем поле для хранения площади здания
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS building_area_m2 numeric(10, 2) NULL;

-- Комментарий к полю
COMMENT ON COLUMN public.organizations.building_area_m2 IS 'Площадь здания в квадратных метрах (для расчёта необходимого количества огнетушителей и планов эвакуации)';

-- Политика RLS для UPDATE organizations уже существует в миграции 20241221000001_add_organization_info.sql
-- org_admin может обновлять свою организацию, включая building_area_m2














