-- Миграция: исправление связи между profiles и organizations
-- Обеспечивает корректную работу запросов с join между таблицами

-- 1) Проверяем и создаем внешний ключ, если его нет
DO $$
BEGIN
  -- Проверяем существование внешнего ключа
  IF NOT EXISTS (
    SELECT 1 
    FROM pg_constraint 
    WHERE conname = 'profiles_organization_id_fkey'
    AND conrelid = 'public.profiles'::regclass
  ) THEN
    -- Создаем внешний ключ, если его нет
    ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_organization_id_fkey
    FOREIGN KEY (organization_id)
    REFERENCES public.organizations(id)
    ON DELETE SET NULL;
  END IF;
END $$;

-- 2) Создаем индекс для оптимизации запросов по organization_id
CREATE INDEX IF NOT EXISTS idx_profiles_organization_id 
ON public.profiles(organization_id) 
WHERE organization_id IS NOT NULL;

-- 3) Комментарий к связи
COMMENT ON CONSTRAINT profiles_organization_id_fkey ON public.profiles 
IS 'Связь профиля пользователя с организацией. При удалении организации organization_id устанавливается в NULL.';

-- 4) Убеждаемся, что RLS политики позволяют читать организации через join
-- (если политики уже существуют, это не вызовет ошибку)

-- Политика для super_admin: может читать все организации
DROP POLICY IF EXISTS "super_admin read all organizations" ON public.organizations;
CREATE POLICY "super_admin read all organizations"
ON public.organizations
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- Политика для org_admin: может читать свою организацию
DROP POLICY IF EXISTS "org_admin read own organization for employees" ON public.organizations;
CREATE POLICY "org_admin read own organization for employees"
ON public.organizations
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = organizations.id
  )
);

-- Политика для employee: может читать свою организацию
DROP POLICY IF EXISTS "employee read own organization" ON public.organizations;
CREATE POLICY "employee read own organization"
ON public.organizations
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'employee'
    AND p.organization_id = organizations.id
  )
);

