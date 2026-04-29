-- Миграция: восстановление доступа org-admin только к назначенным курсам
-- Применяется ПОСЛЕ миграции 20250105000000_remove_all_org_admin_courses_access.sql
-- 
-- Эта миграция создает политику, которая позволяет org-admin видеть только те курсы,
-- которые назначены ему через assignments (super admin должен назначить курс)

-- ============================================
-- 1) ПОЛИТИКА ДЛЯ ЧТЕНИЯ КУРСОВ (SELECT)
-- ============================================

-- org-admin может читать только те курсы, которые назначены ему через assignments
CREATE POLICY "org_admins read assigned courses only"
ON public.courses
FOR SELECT
USING (
  -- Проверяем, что текущий пользователь - org-admin
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
  )
  AND
  -- Проверяем, что курс назначен этому org-admin через assignments
  EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.user_id = auth.uid()
    AND a.course_id = courses.id
  )
);

-- ============================================
-- 2) КОММЕНТАРИИ
-- ============================================

COMMENT ON POLICY "org_admins read assigned courses only" ON public.courses IS 
'Ограничивает доступ org_admin к курсам: видит только те курсы, которые назначены ему через assignments. 
После создания org_admin не видит все курсы сразу, только после назначения super admin.';

-- ============================================
-- ПРИМЕЧАНИЕ:
-- ============================================
-- Эта политика НЕ дает org-admin доступ к курсам автоматически.
-- Super admin должен явно назначить курс org-admin через таблицу assignments.
-- 
-- Пример назначения курса org-admin:
-- INSERT INTO public.assignments (course_id, user_id, status)
-- VALUES ('course-uuid', 'org-admin-uuid', 'assigned');

























