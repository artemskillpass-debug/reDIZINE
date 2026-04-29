-- Миграция: добавление дополнительной информации об организации для org-admin
-- org-admin может добавлять и редактировать информацию о своей организации

-- 1) Добавляем поля в таблицу organizations (если их нет)
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS description text,
ADD COLUMN IF NOT EXISTS industry text,
ADD COLUMN IF NOT EXISTS address text,
ADD COLUMN IF NOT EXISTS phone text,
ADD COLUMN IF NOT EXISTS email text,
ADD COLUMN IF NOT EXISTS website text,
ADD COLUMN IF NOT EXISTS contact_person text,
ADD COLUMN IF NOT EXISTS compliance_info jsonb DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS custom_fields jsonb DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- 2) Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION public.update_organizations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3) Триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS trigger_update_organizations_updated_at ON public.organizations;
CREATE TRIGGER trigger_update_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_organizations_updated_at();

-- 4) Политики RLS для org-admin (обновление информации о своей организации)

-- org-admin может читать информацию своей организации
DROP POLICY IF EXISTS "org_admins read own organization" ON public.organizations;
CREATE POLICY "org_admins read own organization"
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

-- org-admin может обновлять информацию своей организации
DROP POLICY IF EXISTS "org_admins update own organization" ON public.organizations;
CREATE POLICY "org_admins update own organization"
ON public.organizations
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = organizations.id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = organizations.id
  )
);

-- Комментарии к полям
COMMENT ON COLUMN public.organizations.description IS 'Описание организации';
COMMENT ON COLUMN public.organizations.industry IS 'Отрасль деятельности';
COMMENT ON COLUMN public.organizations.address IS 'Адрес организации';
COMMENT ON COLUMN public.organizations.phone IS 'Телефон организации';
COMMENT ON COLUMN public.organizations.email IS 'Email организации';
COMMENT ON COLUMN public.organizations.website IS 'Веб-сайт организации';
COMMENT ON COLUMN public.organizations.contact_person IS 'Контактное лицо';
COMMENT ON COLUMN public.organizations.compliance_info IS 'Информация о соответствии требованиям (JSON)';
COMMENT ON COLUMN public.organizations.custom_fields IS 'Дополнительные кастомные поля (JSON)';

