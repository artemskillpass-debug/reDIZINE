-- Миграция: исправление рекурсии в политиках assignments
-- Проблема: политика org_admin пытается читать из assignments при INSERT, что вызывает рекурсию
-- Решение: создаем функцию SECURITY DEFINER для безопасной проверки

-- 1) Создаем функцию для проверки, назначен ли курс org_admin'у
-- Функция работает с SECURITY DEFINER, чтобы обойти RLS при проверке
CREATE OR REPLACE FUNCTION public.is_course_assigned_to_org_admin(
  course_id_param uuid,
  org_admin_id_param uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Проверяем, назначен ли курс org_admin'у
  -- Используем SECURITY DEFINER, чтобы обойти RLS при этой проверке
  RETURN EXISTS (
    SELECT 1 FROM public.assignments
    WHERE course_id = course_id_param
    AND user_id = org_admin_id_param
  );
END;
$$;

-- 2) Комментарий к функции
COMMENT ON FUNCTION public.is_course_assigned_to_org_admin(uuid, uuid) IS 
'Проверяет, назначен ли курс org_admin''у. Используется в RLS политиках для избежания рекурсии.';

-- 3) Обновляем политику для создания назначений org_admin
-- Заменяем прямую проверку в assignments на вызов функции
DROP POLICY IF EXISTS "org_admins insert organization assignments" ON public.assignments;
CREATE POLICY "org_admins insert organization assignments"
ON public.assignments
FOR INSERT
WITH CHECK (
  -- Проверяем, что текущий пользователь - org_admin
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'org_admin'
  )
  AND
  -- Проверяем, что назначаемый пользователь - employee или org_admin из той же организации
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = assignments.user_id
    AND p2.role IN ('employee', 'org_admin')
  )
  AND
  -- Проверяем, что курс назначен самому org_admin (используем функцию для избежания рекурсии)
  public.is_course_assigned_to_org_admin(assignments.course_id, auth.uid())
);

-- 4) Убеждаемся, что политика super_admin существует и работает корректно
-- Политика super_admin должна иметь приоритет и не вызывать рекурсию
-- Проверяем, что она существует (она должна быть создана в 005_create_assignments.sql)
-- Если её нет, создаем
DO $$
BEGIN
  -- Если политика не существует, создаем её
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'assignments' 
    AND policyname = 'super_admins insert assignments'
  ) THEN
    EXECUTE 'CREATE POLICY "super_admins insert assignments"
    ON public.assignments
    FOR INSERT
    WITH CHECK (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid()
        AND role = ''super_admin''
      )
    )';
  END IF;
END $$;

