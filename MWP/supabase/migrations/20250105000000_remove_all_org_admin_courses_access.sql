-- Миграция: удаление всех политик для org-admin на таблице courses и связанных таблицах
-- Цель: убрать все возможности для org-admin, чтобы потом добавлять их по необходимости
-- 
-- ПРОБЛЕМА: При создании org-admin супер админом ему становятся доступны сразу все курсы
-- РЕШЕНИЕ: Удаляем все политики для org-admin на таблице courses, чтобы он не видел курсы без назначения

-- ============================================
-- 1) УДАЛЕНИЕ ВСЕХ ПОЛИТИК ДЛЯ ORG-ADMIN НА ТАБЛИЦЕ COURSES
-- ============================================

-- Удаляем все существующие политики для org-admin на таблице courses
-- (включая те, которые могут давать доступ ко всем курсам)
DROP POLICY IF EXISTS "org_admins read all courses" ON public.courses;
DROP POLICY IF EXISTS "org_admin_read_courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins read courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins can read courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins read assigned courses only" ON public.courses;
DROP POLICY IF EXISTS "org_admin_update_courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins update courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins insert courses" ON public.courses;
DROP POLICY IF EXISTS "org_admins delete courses" ON public.courses;

-- ============================================
-- 2) УДАЛЕНИЕ ПОЛИТИК ДЛЯ ORG-ADMIN НА СВЯЗАННЫХ ТАБЛИЦАХ
-- ============================================

-- Удаляем политики для org-admin на таблице course_videos
DROP POLICY IF EXISTS "org_admins manage own courses videos" ON public.course_videos;
DROP POLICY IF EXISTS "org_admins read own courses videos" ON public.course_videos;
DROP POLICY IF EXISTS "org_admins insert own courses videos" ON public.course_videos;
DROP POLICY IF EXISTS "org_admins update own courses videos" ON public.course_videos;
DROP POLICY IF EXISTS "org_admins delete own courses videos" ON public.course_videos;

-- Удаляем политики для org-admin на таблице course_tests
DROP POLICY IF EXISTS "org_admins manage own courses tests" ON public.course_tests;
DROP POLICY IF EXISTS "org_admins read own courses tests" ON public.course_tests;
DROP POLICY IF EXISTS "org_admins insert own courses tests" ON public.course_tests;
DROP POLICY IF EXISTS "org_admins update own courses tests" ON public.course_tests;
DROP POLICY IF EXISTS "org_admins delete own courses tests" ON public.course_tests;

-- Удаляем политики для org-admin на таблице course_sections
DROP POLICY IF EXISTS "org_admins manage own courses sections" ON public.course_sections;
DROP POLICY IF EXISTS "org_admins read own courses sections" ON public.course_sections;
DROP POLICY IF EXISTS "org_admins insert own courses sections" ON public.course_sections;
DROP POLICY IF EXISTS "org_admins update own courses sections" ON public.course_sections;
DROP POLICY IF EXISTS "org_admins delete own courses sections" ON public.course_sections;

-- Удаляем политики для org-admin на таблице course_section_materials
DROP POLICY IF EXISTS "org_admins manage own courses materials" ON public.course_section_materials;
DROP POLICY IF EXISTS "Org admins can upload course materials" ON public.course_section_materials;
DROP POLICY IF EXISTS "Org admins can delete course materials" ON public.course_section_materials;
DROP POLICY IF EXISTS "Org admins can update course materials" ON public.course_section_materials;
DROP POLICY IF EXISTS "org_admins read own courses materials" ON public.course_section_materials;

-- ============================================
-- 3) ПРОВЕРКА И УДАЛЕНИЕ ПОЛИТИК ДЛЯ AUTHENTICATED ПОЛЬЗОВАТЕЛЕЙ
-- ============================================

-- Удаляем политики, которые могут давать доступ всем authenticated пользователям (включая org-admin)
-- к курсам без проверки назначения
DROP POLICY IF EXISTS "authenticated users read published courses" ON public.courses;
DROP POLICY IF EXISTS "authenticated users read courses" ON public.courses;
DROP POLICY IF EXISTS "authenticated users can read courses" ON public.courses;
DROP POLICY IF EXISTS "users read published courses" ON public.courses;
DROP POLICY IF EXISTS "users read courses" ON public.courses;

-- ============================================
-- 4) КОММЕНТАРИИ
-- ============================================

COMMENT ON TABLE public.courses IS 
'Таблица курсов. После этой миграции org-admin НЕ имеет доступа к курсам. 
Доступ нужно будет добавлять через политики, которые проверяют назначение через assignments.';

-- ============================================
-- ПРИМЕЧАНИЕ:
-- ============================================
-- После применения этой миграции org-admin НЕ будет видеть никакие курсы.
-- Для восстановления доступа нужно создать политику, которая проверяет назначение через assignments:
--
-- CREATE POLICY "org_admins read assigned courses only"
-- ON public.courses
-- FOR SELECT
-- USING (
--   EXISTS (
--     SELECT 1 FROM public.profiles p
--     JOIN public.assignments a ON a.user_id = p.id
--     WHERE p.id = auth.uid()
--     AND p.role = 'org_admin'
--     AND a.course_id = courses.id
--   )
-- );

























