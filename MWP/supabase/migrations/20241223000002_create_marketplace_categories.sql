-- Создание таблицы для категорий товаров маркетплейса
CREATE TABLE IF NOT EXISTS marketplace_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT, -- Название иконки или путь к иконке
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'recommended')),
  position INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Создание индексов
CREATE INDEX IF NOT EXISTS idx_marketplace_categories_status ON marketplace_categories(status);
CREATE INDEX IF NOT EXISTS idx_marketplace_categories_position ON marketplace_categories(position);
CREATE INDEX IF NOT EXISTS idx_marketplace_categories_created_at ON marketplace_categories(created_at DESC);

-- Включение RLS
ALTER TABLE marketplace_categories ENABLE ROW LEVEL SECURITY;

-- Политика: только super_admin может управлять категориями
CREATE POLICY "Super admins can manage marketplace categories"
  ON marketplace_categories
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  );

-- Политика: все аутентифицированные пользователи могут просматривать активные категории
CREATE POLICY "Authenticated users can view active marketplace categories"
  ON marketplace_categories
  FOR SELECT
  TO authenticated
  USING (status = 'active' OR status = 'recommended');

-- Функция для автоматического обновления updated_at
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'update_marketplace_categories_updated_at'
    AND tgrelid = 'marketplace_categories'::regclass
  ) THEN
    CREATE TRIGGER update_marketplace_categories_updated_at
      BEFORE UPDATE ON marketplace_categories
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Добавляем предустановленные категории
INSERT INTO marketplace_categories (name, description, status, position) VALUES
  ('Пожарная безопасность', 'Категория товаров по пожарной безопасности', 'active', 1),
  ('Охрана труда', 'Категория товаров по охране труда', 'active', 2),
  ('СЭЗ', 'Категория товаров по санитарно-эпидемиологическому заключению', 'active', 3),
  ('Антитеррор', 'Категория товаров по антитеррористической защите', 'active', 4),
  ('Оснащение для инвалидов ', 'Категория товаров для оснащения помещений для инвалидов', 'active', 5)
ON CONFLICT (name) DO NOTHING;

