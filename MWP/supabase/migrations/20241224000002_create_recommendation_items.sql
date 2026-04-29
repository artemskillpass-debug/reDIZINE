-- Создание связующей таблицы для товаров в рекомендациях
CREATE TABLE IF NOT EXISTS recommendation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id UUID NOT NULL REFERENCES category_recommendations(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(recommendation_id, item_id)
);

-- Индексы для производительности
CREATE INDEX IF NOT EXISTS idx_recommendation_items_recommendation_id ON recommendation_items(recommendation_id);
CREATE INDEX IF NOT EXISTS idx_recommendation_items_item_id ON recommendation_items(item_id);

-- Включаем RLS
ALTER TABLE recommendation_items ENABLE ROW LEVEL SECURITY;

-- Политика: Super admins могут управлять связями
CREATE POLICY "Super admins can manage recommendation items"
  ON recommendation_items
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- Политика: Org admins могут просматривать связи для активных рекомендаций
CREATE POLICY "Org admins can view recommendation items for active recommendations"
  ON recommendation_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM category_recommendations cr
      WHERE cr.id = recommendation_items.recommendation_id
      AND cr.status = 'active'
    ) AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('org_admin', 'super_admin')
    )
  );

