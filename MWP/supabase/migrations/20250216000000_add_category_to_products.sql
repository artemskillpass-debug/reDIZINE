-- Добавление колонки category в таблицу products для группировки в маркетплейсе
-- Категории соответствуют marketplace_categories (Пожарная безопасность, Охрана труда, СЭЗ, Антитеррор, Оснащение для инвалидов , Другое)

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS category TEXT;

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category) WHERE category IS NOT NULL;

COMMENT ON COLUMN public.products.category IS 'Категория товара из маркетплейса (название из marketplace_categories). Для фильтрации и группировки. NULL = старый товар без категории (при редактировании требуется выбрать).';

-- Добавляем категорию "Другое" для товаров без явной категории
INSERT INTO public.marketplace_categories (name, description, status, position) VALUES
  ('Другое', 'Товары без явной категории', 'active', 99)
ON CONFLICT (name) DO NOTHING;
