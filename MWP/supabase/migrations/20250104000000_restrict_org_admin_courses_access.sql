-- Миграция: ограничение доступа org_admin к курсам
-- org_admin может видеть только те курсы, которые назначены ему через assignments (super admin)
-- После создания org_admin не видит все курсы сразу, только после назначения super admin

-- 1) Удаляем старые политики SELECT для org_admin на таблице courses, если они существуют
-- (могут быть политики, которые позволяют org_admin видеть все курсы)
DROP POLICY IF EXISTS "org_admins read all courses" ON public.courses;
DROP POLICY IF EXISTS "org_admin_read_courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins read courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins can read courses" ON public.courses;

-- 2) Создаем новую политику: org_admin может читать только те курсы, которые назначены ему через assignments
-- Это означает, что org_admin увидит курс только после того, как super admin назначит ему этот курс
-- Примечание: политики объединяются через OR, поэтому если есть политика для super_admin, она будет работать отдельно
CREATE POLICY "org_admins read assigned courses only"
ON public.courses
FOR SELECT
USING (
  -- org_admin может видеть только курсы, которые назначены ему через assignments
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.assignments a ON a.user_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND a.course_id = courses.id
  )
);

-- 3) Комментарий к политике
COMMENT ON POLICY "org_admins read assigned courses only" ON public.courses IS 
'Ограничивает доступ org_admin к курсам: видит только те курсы, которые назначены ему через assignments. После создания org_admin не видит все курсы сразу, только после назначения super admin.';

