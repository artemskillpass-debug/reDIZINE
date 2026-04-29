-- ============================================
-- МИГРАЦИЯ: добавление информации о курсе в таблицы сертификатов
-- Добавляет course_id и course_title для отображения курса в UI
-- ============================================

-- 1) Добавляем поля course_id и course_title в таблицу certificates (именные сертификаты)
ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS course_id uuid NULL REFERENCES public.courses(id) ON DELETE SET NULL;

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS course_title text NULL;

-- 2) Добавляем поля course_id и course_title в таблицу org_certificates (сертификаты на организацию)
ALTER TABLE public.org_certificates
ADD COLUMN IF NOT EXISTS course_id uuid NULL REFERENCES public.courses(id) ON DELETE SET NULL;

ALTER TABLE public.org_certificates
ADD COLUMN IF NOT EXISTS course_title text NULL;

-- 3) Создаем индексы для оптимизации запросов по курсу
CREATE INDEX IF NOT EXISTS idx_certificates_course_id 
ON public.certificates(course_id)
WHERE course_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_org_certificates_course_id 
ON public.org_certificates(course_id)
WHERE course_id IS NOT NULL;

-- 4) Комментарии к новым полям
COMMENT ON COLUMN public.certificates.course_id IS 'ID курса, за который выдан сертификат (ссылка на courses.id). NULL для старых записей.';
COMMENT ON COLUMN public.certificates.course_title IS 'Название курса на момент выдачи (кэш для быстрого отображения). NULL для старых записей.';

COMMENT ON COLUMN public.org_certificates.course_id IS 'ID курса, за который выдан сертификат (ссылка на courses.id). NULL для старых записей.';
COMMENT ON COLUMN public.org_certificates.course_title IS 'Название курса на момент выдачи (кэш для быстрого отображения). NULL для старых записей.';
















