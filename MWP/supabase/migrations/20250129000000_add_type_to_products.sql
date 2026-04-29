-- ============================================
-- ДОБАВЛЕНИЕ ПОЛЯ TYPE В ТАБЛИЦУ PRODUCTS
-- ============================================

-- Добавляем поле type как nullable сначала (для существующих записей)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS type text CHECK (type IN ('product', 'service'));

-- Обновляем существующие записи (по умолчанию все будут товарами)
UPDATE public.products SET type = 'product' WHERE type IS NULL;

-- Теперь делаем поле NOT NULL с DEFAULT
ALTER TABLE public.products
  ALTER COLUMN type SET DEFAULT 'product',
  ALTER COLUMN type SET NOT NULL;

-- Комментарий к полю
COMMENT ON COLUMN public.products.type IS 'Тип записи: product (товар) или service (услуга)';

-- Индекс для оптимизации фильтрации по типу
CREATE INDEX IF NOT EXISTS idx_products_type ON public.products(type);

