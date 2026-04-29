-- Создание таблицы для заявок на покупку курсов
CREATE TABLE IF NOT EXISTS course_purchase_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_title TEXT NOT NULL,
  course_category TEXT,
  company_name TEXT NOT NULL,
  bin TEXT NOT NULL,
  bic TEXT,
  employees_count INTEGER NOT NULL CHECK (employees_count > 0),
  contact_person TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  comment TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'approved', 'rejected', 'completed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Создание индексов
CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_status ON course_purchase_requests(status);
CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_created_at ON course_purchase_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_contact_email ON course_purchase_requests(contact_email);
CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_company_name ON course_purchase_requests(company_name);

-- Включение RLS
ALTER TABLE course_purchase_requests ENABLE ROW LEVEL SECURITY;

-- Политика: публичный доступ для создания заявок (неавторизованные пользователи могут создавать заявки)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'course_purchase_requests' 
    AND policyname = 'Public can create course purchase requests'
  ) THEN
    CREATE POLICY "Public can create course purchase requests"
      ON course_purchase_requests
      FOR INSERT
      TO public
      WITH CHECK (true);
  END IF;
END $$;

-- Политика: super_admin может просматривать все заявки
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'course_purchase_requests' 
    AND policyname = 'Super admins can view all course purchase requests'
  ) THEN
    CREATE POLICY "Super admins can view all course purchase requests"
      ON course_purchase_requests
      FOR SELECT
      TO authenticated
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
      );
  END IF;
END $$;

-- Политика: super_admin может управлять заявками
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'course_purchase_requests' 
    AND policyname = 'Super admins can manage course purchase requests'
  ) THEN
    CREATE POLICY "Super admins can manage course purchase requests"
      ON course_purchase_requests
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
    WHERE tgname = 'update_course_purchase_requests_updated_at'
    AND tgrelid = 'course_purchase_requests'::regclass
  ) THEN
    CREATE TRIGGER update_course_purchase_requests_updated_at
      BEFORE UPDATE ON course_purchase_requests
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

