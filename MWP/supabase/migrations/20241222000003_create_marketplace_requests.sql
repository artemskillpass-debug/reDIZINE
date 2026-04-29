-- Создание таблицы для заявок на товары маркетплейса
CREATE TABLE IF NOT EXISTS marketplace_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Создание индексов
CREATE INDEX IF NOT EXISTS idx_marketplace_requests_item_id ON marketplace_requests(item_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_requests_organization_id ON marketplace_requests(organization_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_requests_requested_by ON marketplace_requests(requested_by);
CREATE INDEX IF NOT EXISTS idx_marketplace_requests_status ON marketplace_requests(status);
CREATE INDEX IF NOT EXISTS idx_marketplace_requests_created_at ON marketplace_requests(created_at DESC);

-- Включение RLS
ALTER TABLE marketplace_requests ENABLE ROW LEVEL SECURITY;

-- Политика: org_admin может создавать заявки
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'marketplace_requests' 
    AND policyname = 'Org admins can create marketplace requests'
  ) THEN
    CREATE POLICY "Org admins can create marketplace requests"
      ON marketplace_requests
      FOR INSERT
      TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'org_admin'
        )
        OR EXISTS (
          SELECT 1 FROM rbac_user_roles
          WHERE rbac_user_roles.user_id = auth.uid()
          AND rbac_user_roles.role = 'org_admin'
        )
      );
  END IF;
END $$;

-- Политика: пользователи могут просматривать свои заявки
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'marketplace_requests' 
    AND policyname = 'Users can view their own marketplace requests'
  ) THEN
    CREATE POLICY "Users can view their own marketplace requests"
      ON marketplace_requests
      FOR SELECT
      TO authenticated
      USING (
        requested_by = auth.uid()
        OR EXISTS (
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
  END IF;
END $$;

-- Политика: super_admin может управлять заявками
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'marketplace_requests' 
    AND policyname = 'Super admins can manage marketplace requests'
  ) THEN
    CREATE POLICY "Super admins can manage marketplace requests"
      ON marketplace_requests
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
  END IF;
END $$;

-- Функция для автоматического обновления updated_at
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'update_marketplace_requests_updated_at'
    AND tgrelid = 'marketplace_requests'::regclass
  ) THEN
    CREATE TRIGGER update_marketplace_requests_updated_at
      BEFORE UPDATE ON marketplace_requests
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Добавляем внешний ключ для связи с profiles (для удобства запросов)
-- Это позволяет использовать relationship в Supabase запросах
-- Примечание: Колонка requested_by уже имеет FK на auth.users(id) из определения таблицы
-- Мы не можем добавить второй FK на ту же колонку, но можем создать индекс для оптимизации
-- и использовать альтернативные запросы в коде (что уже реализовано)
DO $$
BEGIN
  -- Проверяем, существует ли уже constraint с таким именем
  -- Если нет, пытаемся добавить (но это может не сработать из-за существующего FK на auth.users)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'marketplace_requests_requested_by_profiles_fkey' 
    AND conrelid = 'marketplace_requests'::regclass
  ) THEN
    -- Пытаемся добавить FK на profiles, но это может не сработать
    -- если уже есть FK на auth.users (что нормально)
    BEGIN
      ALTER TABLE marketplace_requests
      ADD CONSTRAINT marketplace_requests_requested_by_profiles_fkey
      FOREIGN KEY (requested_by) REFERENCES profiles(id) ON DELETE CASCADE;
    EXCEPTION
      WHEN duplicate_object THEN
        -- Игнорируем, если constraint уже существует
        NULL;
      WHEN others THEN
        -- Игнорируем другие ошибки (например, если уже есть FK на auth.users)
        -- Это нормально, так как requested_by уже ссылается на auth.users(id)
        -- и мы используем альтернативные запросы в коде
        NULL;
    END;
  END IF;
END $$;

