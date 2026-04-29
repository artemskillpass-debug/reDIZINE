-- Создание таблицы рекомендаций для категорий
CREATE TABLE IF NOT EXISTS category_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES marketplace_categories(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  priority INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Индексы для производительности
CREATE INDEX IF NOT EXISTS idx_category_recommendations_category_id ON category_recommendations(category_id);
CREATE INDEX IF NOT EXISTS idx_category_recommendations_status ON category_recommendations(status);
CREATE INDEX IF NOT EXISTS idx_category_recommendations_priority ON category_recommendations(priority DESC);
CREATE INDEX IF NOT EXISTS idx_category_recommendations_created_at ON category_recommendations(created_at DESC);

-- Включаем RLS
ALTER TABLE category_recommendations ENABLE ROW LEVEL SECURITY;

-- Политика: Super admins могут управлять всеми рекомендациями
CREATE POLICY "Super admins can manage all category recommendations"
  ON category_recommendations
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- Политика: Org admins могут просматривать активные рекомендации
CREATE POLICY "Org admins can view active category recommendations"
  ON category_recommendations
  FOR SELECT
  USING (
    status = 'active' AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('org_admin', 'super_admin')
    )
  );

-- Политика: Super admins могут создавать рекомендации
CREATE POLICY "Super admins can create category recommendations"
  ON category_recommendations
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- Политика: Super admins могут обновлять рекомендации
CREATE POLICY "Super admins can update category recommendations"
  ON category_recommendations
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- Политика: Super admins могут удалять рекомендации
CREATE POLICY "Super admins can delete category recommendations"
  ON category_recommendations
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- Триггер для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_category_recommendations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Удаляем триггер, если он уже существует
DROP TRIGGER IF EXISTS update_category_recommendations_updated_at ON category_recommendations;

-- Создаём триггер
CREATE TRIGGER update_category_recommendations_updated_at
  BEFORE UPDATE ON category_recommendations
  FOR EACH ROW
  EXECUTE FUNCTION update_category_recommendations_updated_at();

