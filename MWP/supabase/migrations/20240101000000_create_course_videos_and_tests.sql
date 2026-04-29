-- Создание таблицы для видео курсов
CREATE TABLE IF NOT EXISTS course_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  duration_seconds INTEGER,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Создание индексов для course_videos
CREATE INDEX IF NOT EXISTS idx_course_videos_course_id ON course_videos(course_id);
CREATE INDEX IF NOT EXISTS idx_course_videos_order ON course_videos(course_id, order_index);

-- Создание таблицы для тестов курсов
CREATE TABLE IF NOT EXISTS course_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  passing_score INTEGER DEFAULT 70,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Создание индексов для course_tests
CREATE INDEX IF NOT EXISTS idx_course_tests_course_id ON course_tests(course_id);
CREATE INDEX IF NOT EXISTS idx_course_tests_order ON course_tests(course_id, order_index);

-- Включение RLS (Row Level Security)
ALTER TABLE course_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_tests ENABLE ROW LEVEL SECURITY;

-- Политики для course_videos (только super_admin может управлять)
CREATE POLICY "Super admins can manage course videos"
  ON course_videos
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  );

-- Политики для course_tests (только super_admin может управлять)
CREATE POLICY "Super admins can manage course tests"
  ON course_tests
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  );

-- Политика для чтения (все аутентифицированные пользователи могут читать)
CREATE POLICY "Authenticated users can read course videos"
  ON course_videos
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can read course tests"
  ON course_tests
  FOR SELECT
  TO authenticated
  USING (true);

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггеры для автоматического обновления updated_at
CREATE TRIGGER update_course_videos_updated_at
  BEFORE UPDATE ON course_videos
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_course_tests_updated_at
  BEFORE UPDATE ON course_tests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ВАЖНО: После выполнения этой миграции нужно создать Storage bucket в Supabase Dashboard:
-- 1. Перейдите в Storage в Supabase Dashboard
-- 2. Создайте новый bucket с именем "course-videos"
-- 3. Установите публичный доступ (Public bucket) или настройте политики доступа
-- 4. Установите максимальный размер файла (рекомендуется 500MB или больше)

