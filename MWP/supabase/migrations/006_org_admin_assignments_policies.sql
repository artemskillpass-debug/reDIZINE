-- Миграция: добавление RLS политик для org_admin для управления назначениями сотрудников

-- 12) Политика: org_admin может читать назначения своих сотрудников
DROP POLICY IF EXISTS "org_admins read employees assignments" ON public.assignments;
CREATE POLICY "org_admins read employees assignments"
ON public.assignments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = assignments.user_id
    AND p2.role = 'employee'
  )
);

-- 13) Политика: org_admin может создавать назначения для своих сотрудников
-- (только если курс назначен самому org_admin)
-- Примечание: проверка наличия курса у org_admin должна быть выполнена на уровне приложения
DROP POLICY IF EXISTS "org_admins insert employees assignments" ON public.assignments;
CREATE POLICY "org_admins insert employees assignments"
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
  -- Проверяем, что назначаемый пользователь - employee из той же организации
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = assignments.user_id
    AND p2.role = 'employee'
  )
);

-- 14) Политика: org_admin может удалять назначения своих сотрудников
DROP POLICY IF EXISTS "org_admins delete employees assignments" ON public.assignments;
CREATE POLICY "org_admins delete employees assignments"
ON public.assignments
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = assignments.user_id
    AND p2.role = 'employee'
  )
);

