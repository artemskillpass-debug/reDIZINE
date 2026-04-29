-- Добавление связи товаров с продавцами (организациями)
ALTER TABLE public.marketplace_items 
ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL;

-- Создаём индекс для быстрого поиска товаров по продавцу
CREATE INDEX IF NOT EXISTS idx_marketplace_items_vendor_id ON marketplace_items(vendor_id);

-- Комментарий к полю
COMMENT ON COLUMN public.marketplace_items.vendor_id IS 'Связь с организацией-продавцом. Товар может быть связан только с организацией типа vendor';

-- Обновляем существующие товары: пытаемся найти продавца по company_name
-- Это необязательное обновление для существующих данных
UPDATE public.marketplace_items mi
SET vendor_id = o.id
FROM public.organizations o
WHERE mi.company_name = o.name 
  AND o.type = 'vendor'
  AND mi.vendor_id IS NULL;

