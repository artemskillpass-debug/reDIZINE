-- Миграция: создание таблицы для материалов уроков (разделов курса)
-- Материалы могут включать файлы (PDF, DOC, PPT, ZIP и др.) для скачивания учащимися

-- 1) Создаём таблицу материалов урока
CREATE TABLE IF NOT EXISTS public.course_section_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.course_sections(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_path text NOT NULL, -- Путь к файлу в Supabase Storage
  file_size bigint NULL, -- Размер файла в байтах
  mime_type text NULL, -- MIME тип файла
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2) Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_course_section_materials_course_id ON public.course_section_materials(course_id);
CREATE INDEX IF NOT EXISTS idx_course_section_materials_section_id ON public.course_section_materials(section_id);
CREATE INDEX IF NOT EXISTS idx_course_section_materials_created_at ON public.course_section_materials(created_at DESC);

-- 3) Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION public.update_course_section_materials_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4) Триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS trigger_update_course_section_materials_updated_at ON public.course_section_materials;
CREATE TRIGGER trigger_update_course_section_materials_updated_at
  BEFORE UPDATE ON public.course_section_materials
  FOR EACH ROW
  EXECUTE FUNCTION public.update_course_section_materials_updated_at();

-- 5) Включаем RLS
ALTER TABLE public.course_section_materials ENABLE ROW LEVEL SECURITY;

-- 6) Политики RLS для course_section_materials

-- super_admin может управлять всеми материалами
DROP POLICY IF EXISTS "super_admins manage course section materials" ON public.course_section_materials;
CREATE POLICY "super_admins manage course section materials"
ON public.course_section_materials
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- org_admin может управлять материалами своих курсов
DROP POLICY IF EXISTS "org_admins manage own courses materials" ON public.course_section_materials;
CREATE POLICY "org_admins manage own courses materials"
ON public.course_section_materials
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.courses c ON c.responsible_person_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND c.id = course_section_materials.course_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.courses c ON c.responsible_person_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND c.id = course_section_materials.course_id
  )
);

-- Все аутентифицированные пользователи могут читать материалы курсов, на которые они назначены
DROP POLICY IF EXISTS "authenticated users read assigned course materials" ON public.course_section_materials;
CREATE POLICY "authenticated users read assigned course materials"
ON public.course_section_materials
FOR SELECT
TO authenticated
USING (
  -- Пользователь назначен на этот курс
  EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.course_id = course_section_materials.course_id
    AND a.user_id = auth.uid()
  )
  OR
  -- Супер-админ или org-admin (доступ через другие политики)
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role IN ('super_admin', 'org_admin')
  )
);

-- 7) Комментарии к таблице и колонкам
COMMENT ON TABLE public.course_section_materials IS 'Материалы для скачивания к урокам (разделам) курса';
COMMENT ON COLUMN public.course_section_materials.file_path IS 'Путь к файлу в Supabase Storage bucket "course-materials"';
COMMENT ON COLUMN public.course_section_materials.file_size IS 'Размер файла в байтах';
COMMENT ON COLUMN public.course_section_materials.mime_type IS 'MIME тип файла (application/pdf, application/zip и т.д.)';

-- 8) Создание Storage bucket для материалов курсов
INSERT INTO storage.buckets (id, name, public)
VALUES ('course-materials', 'course-materials', false)
ON CONFLICT (id) DO NOTHING;

-- 9) Политики доступа к Storage bucket "course-materials"
-- Детальная проверка доступа к конкретным файлам выполняется через RLS на таблице course_section_materials

-- Политика для загрузки (INSERT) - super_admin и org_admin
CREATE POLICY "Super admins can upload course materials"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

CREATE POLICY "Org admins can upload course materials"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
  )
);

-- Политика для чтения (SELECT) - все аутентифицированные пользователи
-- Доступ к конкретным файлам контролируется через RLS на таблице course_section_materials
CREATE POLICY "Authenticated users can read course materials"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'course-materials');

-- Политика для удаления (DELETE) - super_admin и org_admin
CREATE POLICY "Super admins can delete course materials"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

CREATE POLICY "Org admins can delete course materials"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
  )
);

-- Политика для обновления (UPDATE) - super_admin и org_admin
CREATE POLICY "Super admins can update course materials"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
)
WITH CHECK (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

CREATE POLICY "Org admins can update course materials"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
  )
)
WITH CHECK (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
  )
);

