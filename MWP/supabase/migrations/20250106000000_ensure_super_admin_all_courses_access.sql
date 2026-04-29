-- Миграция: гарантия доступа super_admin ко всем курсам
-- Проблема: super_admin не видит курсы после ограничения доступа org_admin
-- Решение: создаем/обновляем политику для super_admin, чтобы он видел ВСЕ курсы без исключения

-- 1) Убеждаемся, что RLS включен для таблицы courses
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

-- 2) Удаляем старые политики для super_admin на таблице courses (если есть)
-- чтобы избежать конфликтов и дублирования
DROP POLICY IF EXISTS "super_admins read all courses" ON public.courses;
DROP POLICY IF EXISTS "super_admin read all courses" ON public.courses;
DROP POLICY IF EXISTS "super_admins can read all courses" ON public.courses;
DROP POLICY IF EXISTS "super_admin_read_all_courses" ON public.courses;

-- 3) Создаем политику для super_admin: доступ ко ВСЕМ курсам без исключения
CREATE POLICY "super_admins read all courses"
ON public.courses
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 4) Политика для super_admin: может создавать курсы
DROP POLICY IF EXISTS "super_admins insert courses" ON public.courses;
DROP POLICY IF EXISTS "super_admin insert courses" ON public.courses;
CREATE POLICY "super_admins insert courses"
ON public.courses
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 5) Политика для super_admin: может обновлять все курсы
DROP POLICY IF EXISTS "super_admins update courses" ON public.courses;
DROP POLICY IF EXISTS "super_admin update courses" ON public.courses;
CREATE POLICY "super_admins update courses"
ON public.courses
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 6) Политика для super_admin: может удалять все курсы
DROP POLICY IF EXISTS "super_admins delete courses" ON public.courses;
DROP POLICY IF EXISTS "super_admin delete courses" ON public.courses;
CREATE POLICY "super_admins delete courses"
ON public.courses
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 7) Комментарии к политикам
COMMENT ON POLICY "super_admins read all courses" ON public.courses IS 
'Гарантирует super_admin доступ ко ВСЕМ курсам без исключения. Super admin видит все курсы независимо от назначений.';

COMMENT ON POLICY "super_admins insert courses" ON public.courses IS 
'Позволяет super_admin создавать новые курсы.';

COMMENT ON POLICY "super_admins update courses" ON public.courses IS 
'Позволяет super_admin обновлять любые курсы.';

COMMENT ON POLICY "super_admins delete courses" ON public.courses IS 
'Позволяет super_admin удалять любые курсы.';

-- ============================================
-- ПРИМЕЧАНИЕ:
-- ============================================
-- Эта миграция гарантирует, что super_admin имеет полный доступ ко всем курсам:
-- - Может читать все курсы (SELECT)
-- - Может создавать курсы (INSERT)
-- - Может обновлять все курсы (UPDATE)
-- - Может удалять все курсы (DELETE)
--
-- Политики для org_admin остаются без изменений и работают параллельно.
-- PostgreSQL объединяет политики через OR, поэтому обе роли могут иметь доступ одновременно.

























