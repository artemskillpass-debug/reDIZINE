-- ============================================
-- МИГРАЦИЯ: создание таблицы org_certificates
-- Сертификаты на организацию (без привязки к сотруднику)
-- ============================================

-- 1) Создаем таблицу org_certificates
CREATE TABLE IF NOT EXISTS public.org_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  organization_name text NOT NULL,
  issued_at date NOT NULL,
  pdf_path text NOT NULL,
  issued_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2) Создаем индексы для оптимизации запросов
CREATE INDEX IF NOT EXISTS idx_org_certificates_organization_id 
ON public.org_certificates(organization_id);

CREATE INDEX IF NOT EXISTS idx_org_certificates_issued_at 
ON public.org_certificates(issued_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_certificates_issued_by 
ON public.org_certificates(issued_by);

-- 3) Включаем RLS (Row Level Security)
ALTER TABLE public.org_certificates ENABLE ROW LEVEL SECURITY;

-- 4) Удаляем старые политики, если они существуют (для идемпотентности)
DROP POLICY IF EXISTS "super_admin can manage all org certificates" ON public.org_certificates;
DROP POLICY IF EXISTS "org_admin can read own organization org certificates" ON public.org_certificates;
DROP POLICY IF EXISTS "org_admin can insert own organization org certificates" ON public.org_certificates;
DROP POLICY IF EXISTS "org_admin can delete own organization org certificates" ON public.org_certificates;

-- 5) Политика SELECT: super_admin может читать все, org_admin только своей организации
CREATE POLICY "super_admin can manage all org certificates"
ON public.org_certificates
FOR ALL
USING (get_user_role() = 'super_admin')
WITH CHECK (get_user_role() = 'super_admin');

-- 6) Политика SELECT: org_admin может читать только сертификаты своей организации
CREATE POLICY "org_admin can read own organization org certificates"
ON public.org_certificates
FOR SELECT
USING (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = org_certificates.organization_id
);

-- 7) Политика INSERT: org_admin может создавать сертификаты только для своей организации
CREATE POLICY "org_admin can insert own organization org certificates"
ON public.org_certificates
FOR INSERT
WITH CHECK (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = org_certificates.organization_id
);

-- 8) Политика DELETE: org_admin может удалять только сертификаты своей организации
CREATE POLICY "org_admin can delete own organization org certificates"
ON public.org_certificates
FOR DELETE
USING (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = org_certificates.organization_id
);

-- 9) Комментарии к таблице и колонкам
COMMENT ON TABLE public.org_certificates IS 'Сертификаты на организацию (без привязки к сотруднику). Данные "заморожены" для сохранения исторической информации.';
COMMENT ON COLUMN public.org_certificates.id IS 'Уникальный идентификатор сертификата';
COMMENT ON COLUMN public.org_certificates.organization_id IS 'ID организации (ссылка на organizations.id)';
COMMENT ON COLUMN public.org_certificates.organization_name IS 'Название организации на момент выдачи (замороженное значение)';
COMMENT ON COLUMN public.org_certificates.issued_at IS 'Дата выдачи сертификата';
COMMENT ON COLUMN public.org_certificates.pdf_path IS 'Путь к PDF файлу сертификата в хранилище';
COMMENT ON COLUMN public.org_certificates.issued_by IS 'ID пользователя, который выдал сертификат (ссылка на auth.users.id)';
COMMENT ON COLUMN public.org_certificates.created_at IS 'Дата и время создания записи в базе данных';



















