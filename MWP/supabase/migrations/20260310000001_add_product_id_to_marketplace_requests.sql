-- Добавляем product_id в marketplace_requests для поддержки товаров из таблицы products
-- item_id делаем необязательным (старые записи из marketplace_items сохраняются)

ALTER TABLE marketplace_requests
  ALTER COLUMN item_id DROP NOT NULL;

ALTER TABLE marketplace_requests
  ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES products(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_marketplace_requests_product_id ON marketplace_requests(product_id);

-- Проверочное ограничение: должен быть указан либо item_id, либо product_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'marketplace_requests_item_or_product_check'
    AND conrelid = 'marketplace_requests'::regclass
  ) THEN
    ALTER TABLE marketplace_requests
      ADD CONSTRAINT marketplace_requests_item_or_product_check
      CHECK (item_id IS NOT NULL OR product_id IS NOT NULL);
  END IF;
END $$;
