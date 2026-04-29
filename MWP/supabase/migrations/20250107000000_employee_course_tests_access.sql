-- Миграция: доступ employee к тестам назначенных курсов
-- Проблема: employee не может видеть тесты для курсов, которые ему назначены
-- Решение: создаем политику, которая позволяет employee читать тесты только для курсов, назначенных ему через assignments

-- 1) Убеждаемся, что RLS включен для таблицы course_tests
ALTER TABLE public.course_tests ENABLE ROW LEVEL SECURITY;

-- 2) Удаляем старые политики для employee на таблице course_tests (если есть)
DROP POLICY IF EXISTS "employees read assigned course tests" ON public.course_tests;
DROP POLICY IF EXISTS "employee read course tests" ON public.course_tests;
DROP POLICY IF EXISTS "employees can read course tests" ON public.course_tests;

-- 3) Создаем политику для employee: может читать тесты только для курсов, назначенных ему через assignments
-- Важно: проверяем и роль в profiles, и наличие assignment
CREATE POLICY "employees read assigned course tests"
ON public.course_tests
FOR SELECT
USING (
  -- Проверяем, что пользователь является employee
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'employee'
  )
  AND
  -- Проверяем, что курс назначен пользователю через assignments
  EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.user_id = auth.uid()
    AND a.course_id = course_tests.course_id
  )
);

-- 4) Комментарий к политике
COMMENT ON POLICY "employees read assigned course tests" ON public.course_tests IS
'Позволяет employee читать тесты только для курсов, которые назначены ему через assignments. Employee не видит тесты для курсов, которые ему не назначены.';

-- 5) Убеждаемся, что super_admin имеет доступ ко всем тестам
DROP POLICY IF EXISTS "super_admins read all course tests" ON public.course_tests;
CREATE POLICY "super_admins read all course tests"
ON public.course_tests
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 6) Комментарий к политике super_admin
COMMENT ON POLICY "super_admins read all course tests" ON public.course_tests IS
'Гарантирует super_admin доступ ко ВСЕМ тестам без исключения.';

-- ============================================
-- ПРИМЕЧАНИЕ:
-- ============================================
-- Эта миграция гарантирует, что employee имеет доступ к тестам только для курсов, которые ему назначены.
-- Super_admin имеет доступ ко всем тестам.
-- PostgreSQL объединяет политики через OR, поэтому все роли могут иметь доступ одновременно.

