-- Миграция: разрешение org-admin создавать org-admin и добавление поля ответственного за курс
-- ВАЖНО: Эта миграция НЕ удаляет и НЕ изменяет политики для super_admin
-- Политики для super_admin остаются без изменений (см. 003_profiles_owner.sql)
--
-- ВАЖНО: Функция is_org_admin_same_org должна быть создана от имени пользователя postgres
-- который имеет права BYPASSRLS. Это позволяет функции обходить RLS при чтении из profiles.
-- Если функция создается от другого пользователя, может возникнуть рекурсия.

-- 1) Добавляем поле responsible_person_id в таблицу courses
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS responsible_person_id uuid NULL
  REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 2) Индекс для быстрого поиска курсов по ответственному лицу
CREATE INDEX IF NOT EXISTS idx_courses_responsible_person_id ON public.courses(responsible_person_id);

-- 3) Обновляем политики для courses: org_admin может назначать ответственного
-- (ответственным может быть любой пользователь из той же организации: employee или org_admin)

-- Удаляем старые политики обновления, если они есть
DROP POLICY IF EXISTS "org_admin_update_courses" ON public.courses;

-- Политика для org_admin: может обновлять курсы, включая назначение ответственного
-- (org_admin может обновлять только курсы, которые назначены ему самому)
CREATE POLICY "org_admin_update_courses"
ON public.courses
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.assignments a ON a.user_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND a.course_id = courses.id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.assignments a ON a.user_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND a.course_id = courses.id
  )
  AND
  -- Проверяем, что если указан responsible_person_id, то это пользователь из той же организации
  (
    responsible_person_id IS NULL
    OR
    EXISTS (
      SELECT 1 FROM public.profiles p1
      JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
      WHERE p1.id = auth.uid()
      AND p1.role = 'org_admin'
      AND p2.id = courses.responsible_person_id
      AND p2.role IN ('employee', 'org_admin')
      AND p1.organization_id = p2.organization_id
    )
  )
);

-- 4) Обновляем политики для profiles: org_admin может видеть всех пользователей из своей организации (employee и org_admin)
-- ВАЖНО: не удаляем политику для super_admin, добавляем только для org_admin

-- Функция для проверки, является ли пользователь org_admin из той же организации
-- Использует SECURITY DEFINER для обхода RLS при проверке
-- ВАЖНО: Функция выполняется от имени владельца (postgres), который имеет права BYPASSRLS
-- Это позволяет обойти RLS при чтении из profiles
CREATE OR REPLACE FUNCTION public.is_org_admin_same_org(target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  caller_org_id uuid;
  caller_role text;
  target_org_id uuid;
  target_role text;
BEGIN
  -- SECURITY DEFINER позволяет функции выполняться от имени владельца (postgres)
  -- который имеет права BYPASSRLS, поэтому RLS не применяется к запросам внутри функции
  
  -- Получаем роль и организацию текущего пользователя
  -- Используем два отдельных запроса для избежания проблем с JOIN
  SELECT organization_id, role INTO caller_org_id, caller_role
  FROM public.profiles
  WHERE id = auth.uid();
  
  -- Если текущий пользователь не org_admin, выходим
  IF caller_role IS NULL OR caller_role != 'org_admin' OR caller_org_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Получаем организацию и роль целевого пользователя
  SELECT organization_id, role INTO target_org_id, target_role
  FROM public.profiles
  WHERE id = target_user_id;
  
  -- Проверяем, что целевой пользователь найден, из той же организации и имеет нужную роль
  IF target_org_id IS NULL OR target_role IS NULL THEN
    RETURN false;
  END IF;
  
  RETURN target_org_id = caller_org_id 
    AND target_role IN ('employee', 'org_admin');
END;
$$;

-- Предоставляем права на выполнение функции
GRANT EXECUTE ON FUNCTION public.is_org_admin_same_org(uuid) TO authenticated;

-- Устанавливаем владельца функции на postgres для гарантии обхода RLS
-- postgres имеет права BYPASSRLS, что позволяет функции обходить RLS
ALTER FUNCTION public.is_org_admin_same_org(uuid) OWNER TO postgres;

-- Комментарий к функции
COMMENT ON FUNCTION public.is_org_admin_same_org(uuid) IS 'Проверяет, является ли текущий пользователь org_admin и находится ли целевой пользователь в той же организации. Использует SECURITY DEFINER для обхода RLS.';

-- Политика: org_admin может читать всех пользователей из своей организации
-- ВАЖНО: Эта политика работает ВМЕСТЕ с политикой для super_admin (sa read own created profiles)
-- PostgreSQL объединяет политики через OR, поэтому обе могут работать одновременно
-- 
-- Используем функцию для проверки, чтобы избежать рекурсии
-- Функция is_org_admin_same_org использует SECURITY DEFINER и выполняется от имени postgres
-- который имеет права BYPASSRLS, поэтому RLS не применяется к запросам внутри функции
DROP POLICY IF EXISTS "org_admin_read_organization_users" ON public.profiles;
CREATE POLICY "org_admin_read_organization_users"
ON public.profiles
FOR SELECT
USING (
  -- Читать себя
  id = auth.uid()
  OR
  -- Читать всех пользователей из своей организации (employee и org_admin) через функцию
  -- Функция использует SECURITY DEFINER для обхода RLS и предотвращения рекурсии
  (SELECT public.is_org_admin_same_org(id))
);

-- 5) Обновляем политики для assignments: org_admin может видеть назначения для всех пользователей из своей организации
DROP POLICY IF EXISTS "org_admins read employees assignments" ON public.assignments;
DROP POLICY IF EXISTS "org_admins read organization assignments" ON public.assignments;
CREATE POLICY "org_admins read organization assignments"
ON public.assignments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = assignments.user_id
    AND p2.role IN ('employee', 'org_admin')
  )
);

-- 6) Обновляем политику для создания назначений: org_admin может назначать курсы всем пользователям из своей организации
DROP POLICY IF EXISTS "org_admins insert employees assignments" ON public.assignments;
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
  -- Проверяем, что курс назначен самому org_admin
  EXISTS (
    SELECT 1 FROM public.assignments
    WHERE course_id = assignments.course_id
    AND user_id = auth.uid()
  )
);

-- 7) Обновляем политику для удаления назначений
DROP POLICY IF EXISTS "org_admins delete employees assignments" ON public.assignments;
DROP POLICY IF EXISTS "org_admins delete organization assignments" ON public.assignments;
CREATE POLICY "org_admins delete organization assignments"
ON public.assignments
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = assignments.user_id
    AND p2.role IN ('employee', 'org_admin')
  )
);

-- 8) Функция для проверки, является ли пользователь ответственным за курс
CREATE OR REPLACE FUNCTION public.is_responsible_for_course(course_id_param uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.courses c ON c.responsible_person_id = p.id
    WHERE p.id = auth.uid()
    AND c.id = course_id_param
  );
END;
$$;

-- 9) Комментарии
COMMENT ON COLUMN public.courses.responsible_person_id IS 'ID ответственного лица за курс (пользователь с ролью employee или org_admin из той же организации)';
COMMENT ON FUNCTION public.is_responsible_for_course(uuid) IS 'Проверяет, является ли текущий пользователь ответственным за указанный курс';

