-- Миграция: улучшение структуры курсов для экзаменационной платформы
-- Добавление разделов, времени на тесты, отслеживания прогресса

-- 1) Создаём таблицу разделов курса (sections)
CREATE TABLE IF NOT EXISTS public.course_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NULL,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2) Добавляем поле section_id в course_videos для организации по разделам
ALTER TABLE public.course_videos 
ADD COLUMN IF NOT EXISTS section_id uuid NULL REFERENCES public.course_sections(id) ON DELETE SET NULL;

-- 3) Добавляем поле section_id в course_tests
ALTER TABLE public.course_tests 
ADD COLUMN IF NOT EXISTS section_id uuid NULL REFERENCES public.course_sections(id) ON DELETE SET NULL;

-- 4) Добавляем время на прохождение теста (в минутах)
ALTER TABLE public.course_tests 
ADD COLUMN IF NOT EXISTS time_limit_minutes integer NULL CHECK (time_limit_minutes > 0);

-- 5) Добавляем флаг одноразового прохождения теста
ALTER TABLE public.course_tests 
ADD COLUMN IF NOT EXISTS allow_retake boolean NOT NULL DEFAULT false;

-- 6) Создаём таблицу для отслеживания прогресса просмотра видео
CREATE TABLE IF NOT EXISTS public.video_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.course_videos(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  watched_seconds integer NOT NULL DEFAULT 0,
  is_completed boolean NOT NULL DEFAULT false,
  last_watched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(video_id, user_id)
);

-- 7) Добавляем поле для разрешения повторного прохождения теста
-- Это будет устанавливаться org-admin для конкретного сотрудника
ALTER TABLE public.assignments
ADD COLUMN IF NOT EXISTS allow_test_retake boolean NOT NULL DEFAULT false;

-- 8) Обновляем test_results для отслеживания попыток прохождения
ALTER TABLE public.test_results
ADD COLUMN IF NOT EXISTS attempt_number integer NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS time_spent_seconds integer NULL,
ADD COLUMN IF NOT EXISTS started_at timestamptz NULL,
ADD COLUMN IF NOT EXISTS completed_at timestamptz NULL;

-- 9) Индексы для новых таблиц и полей
CREATE INDEX IF NOT EXISTS idx_course_sections_course_id ON public.course_sections(course_id);
CREATE INDEX IF NOT EXISTS idx_course_sections_order ON public.course_sections(course_id, order_index);
CREATE INDEX IF NOT EXISTS idx_course_videos_section_id ON public.course_videos(section_id);
CREATE INDEX IF NOT EXISTS idx_course_tests_section_id ON public.course_tests(section_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_user_id ON public.video_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_course_id ON public.video_progress(course_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_video_id ON public.video_progress(video_id);
CREATE INDEX IF NOT EXISTS idx_test_results_attempt ON public.test_results(test_id, user_id, attempt_number);

-- 10) Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION public.update_course_sections_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.update_video_progress_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 11) Триггеры для автоматического обновления updated_at
DROP TRIGGER IF EXISTS trigger_update_course_sections_updated_at ON public.course_sections;
CREATE TRIGGER trigger_update_course_sections_updated_at
  BEFORE UPDATE ON public.course_sections
  FOR EACH ROW
  EXECUTE FUNCTION public.update_course_sections_updated_at();

DROP TRIGGER IF EXISTS trigger_update_video_progress_updated_at ON public.video_progress;
CREATE TRIGGER trigger_update_video_progress_updated_at
  BEFORE UPDATE ON public.video_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.update_video_progress_updated_at();

-- 12) Включаем RLS для новых таблиц
ALTER TABLE public.course_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_progress ENABLE ROW LEVEL SECURITY;

-- 13) Политики RLS для course_sections

-- super_admin может управлять всеми разделами
DROP POLICY IF EXISTS "super_admins manage course sections" ON public.course_sections;
CREATE POLICY "super_admins manage course sections"
ON public.course_sections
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

-- Все аутентифицированные пользователи могут читать разделы
DROP POLICY IF EXISTS "authenticated users read course sections" ON public.course_sections;
CREATE POLICY "authenticated users read course sections"
ON public.course_sections
FOR SELECT
TO authenticated
USING (true);

-- 14) Политики RLS для video_progress

-- Пользователи могут видеть только свой прогресс
DROP POLICY IF EXISTS "users view own video progress" ON public.video_progress;
CREATE POLICY "users view own video progress"
ON public.video_progress
FOR SELECT
USING (auth.uid() = user_id);

-- Пользователи могут создавать и обновлять свой прогресс
DROP POLICY IF EXISTS "users manage own video progress" ON public.video_progress;
CREATE POLICY "users manage own video progress"
ON public.video_progress
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- org_admin может видеть прогресс своих сотрудников
DROP POLICY IF EXISTS "org_admins view employees video progress" ON public.video_progress;
CREATE POLICY "org_admins view employees video progress"
ON public.video_progress
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = video_progress.user_id
    AND p2.role = 'employee'
  )
);

-- super_admin может видеть весь прогресс
DROP POLICY IF EXISTS "super_admins view all video progress" ON public.video_progress;
CREATE POLICY "super_admins view all video progress"
ON public.video_progress
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- 15) Обновляем политики для test_results - добавляем доступ org-admin
DROP POLICY IF EXISTS "org_admins view employees test results" ON public.test_results;
CREATE POLICY "org_admins view employees test results"
ON public.test_results
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = test_results.user_id
    AND p2.role = 'employee'
  )
);

-- 16) Обновляем политики для course_videos и course_tests - добавляем доступ org-admin к управлению для своих курсов
-- org-admin может управлять видео и тестами курсов, где он ответственен
DROP POLICY IF EXISTS "org_admins manage own courses videos" ON public.course_videos;
CREATE POLICY "org_admins manage own courses videos"
ON public.course_videos
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.courses c ON c.responsible_person_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND c.id = course_videos.course_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.courses c ON c.responsible_person_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND c.id = course_videos.course_id
  )
);

DROP POLICY IF EXISTS "org_admins manage own courses tests" ON public.course_tests;
CREATE POLICY "org_admins manage own courses tests"
ON public.course_tests
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.courses c ON c.responsible_person_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND c.id = course_tests.course_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.courses c ON c.responsible_person_id = p.id
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND c.id = course_tests.course_id
  )
);

-- 17) Функция для вычисления номера попытки прохождения теста
CREATE OR REPLACE FUNCTION public.get_next_test_attempt_number(
  p_test_id uuid,
  p_user_id uuid
) RETURNS integer AS $$
DECLARE
  max_attempt integer;
BEGIN
  SELECT COALESCE(MAX(attempt_number), 0) + 1
  INTO max_attempt
  FROM public.test_results
  WHERE test_id = p_test_id
  AND user_id = p_user_id;
  
  RETURN max_attempt;
END;
$$ LANGUAGE plpgsql;

-- Комментарии
COMMENT ON TABLE public.course_sections IS 'Разделы курса для организации контента';
COMMENT ON COLUMN public.course_sections.order_index IS 'Порядок отображения раздела в курсе';
COMMENT ON COLUMN public.course_videos.section_id IS 'ID раздела, к которому относится видео';
COMMENT ON COLUMN public.course_tests.section_id IS 'ID раздела, к которому относится тест';
COMMENT ON COLUMN public.course_tests.time_limit_minutes IS 'Время на прохождение теста в минутах (NULL = без ограничений)';
COMMENT ON COLUMN public.course_tests.allow_retake IS 'Разрешено ли повторное прохождение теста';
COMMENT ON TABLE public.video_progress IS 'Прогресс просмотра видео пользователями';
COMMENT ON COLUMN public.video_progress.watched_seconds IS 'Количество просмотренных секунд';
COMMENT ON COLUMN public.video_progress.is_completed IS 'Завершено ли просмотр видео полностью';
COMMENT ON COLUMN public.assignments.allow_test_retake IS 'Разрешено ли повторное прохождение тестов в этом назначении';
COMMENT ON COLUMN public.test_results.attempt_number IS 'Номер попытки прохождения теста';
COMMENT ON COLUMN public.test_results.time_spent_seconds IS 'Время, потраченное на прохождение теста в секундах';
COMMENT ON COLUMN public.test_results.started_at IS 'Время начала прохождения теста';
COMMENT ON COLUMN public.test_results.completed_at IS 'Время завершения прохождения теста';

