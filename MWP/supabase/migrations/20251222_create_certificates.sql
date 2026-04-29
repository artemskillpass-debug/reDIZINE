-- ============================================
-- МИГРАЦИЯ: создание таблицы certificates
-- ЭТАП 1: MVP - базовая таблица и минимальные RLS политики
-- ============================================

-- 1) Создаем таблицу certificates
-- Сертификаты "замораживают" данные: employee_name и organization_name хранятся как text,
-- чтобы изменения профиля/организации не влияли на старые сертификаты
CREATE TABLE IF NOT EXISTS public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  employee_name text NOT NULL,
  organization_name text NOT NULL,
  issued_at date NOT NULL,
  pdf_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2) Создаем индексы для оптимизации запросов
CREATE INDEX IF NOT EXISTS idx_certificates_organization_id 
ON public.certificates(organization_id);

CREATE INDEX IF NOT EXISTS idx_certificates_employee_id 
ON public.certificates(employee_id);

CREATE INDEX IF NOT EXISTS idx_certificates_created_at 
ON public.certificates(created_at DESC);

-- 3) Включаем RLS (Row Level Security)
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- 4) Удаляем старые политики, если они существуют (для идемпотентности)
DROP POLICY IF EXISTS "org_admin can read own organization certificates" ON public.certificates;
DROP POLICY IF EXISTS "org_admin can insert own organization certificates" ON public.certificates;

-- 5) Политика SELECT: org_admin может читать только сертификаты своей организации
-- Используем существующие функции get_user_role() и get_user_organization_id()
CREATE POLICY "org_admin can read own organization certificates"
ON public.certificates
FOR SELECT
USING (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = certificates.organization_id
);

-- 6) Политика INSERT: org_admin может создавать сертификаты только для своей организации
CREATE POLICY "org_admin can insert own organization certificates"
ON public.certificates
FOR INSERT
WITH CHECK (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = certificates.organization_id
);

-- 7) UPDATE и DELETE политики НЕ создаем - сертификаты не должны редактироваться в MVP

-- 8) Комментарии к таблице и колонкам
COMMENT ON TABLE public.certificates IS 'Сертификаты сотрудников. Данные "заморожены" для сохранения исторической информации.';
COMMENT ON COLUMN public.certificates.id IS 'Уникальный идентификатор сертификата';
COMMENT ON COLUMN public.certificates.employee_id IS 'ID сотрудника (ссылка на profiles.id)';
COMMENT ON COLUMN public.certificates.organization_id IS 'ID организации (ссылка на organizations.id)';
COMMENT ON COLUMN public.certificates.employee_name IS 'Имя сотрудника на момент выдачи (замороженное значение)';
COMMENT ON COLUMN public.certificates.organization_name IS 'Название организации на момент выдачи (замороженное значение)';
COMMENT ON COLUMN public.certificates.issued_at IS 'Дата выдачи сертификата';
COMMENT ON COLUMN public.certificates.pdf_path IS 'Путь к PDF файлу сертификата в хранилище';
COMMENT ON COLUMN public.certificates.created_at IS 'Дата и время создания записи в базе данных';

