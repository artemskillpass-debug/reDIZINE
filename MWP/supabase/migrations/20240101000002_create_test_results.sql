-- Создание таблицы для результатов прохождения тестов
CREATE TABLE IF NOT EXISTS test_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id UUID NOT NULL REFERENCES course_tests(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL, -- Процент правильных ответов
  correct_answers INTEGER NOT NULL, -- Количество правильных ответов
  total_questions INTEGER NOT NULL, -- Общее количество вопросов
  answers JSONB NOT NULL, -- JSON массив с ответами пользователя
  passed BOOLEAN NOT NULL DEFAULT false, -- Прошел ли тест
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Создание индексов
CREATE INDEX IF NOT EXISTS idx_test_results_test_id ON test_results(test_id);
CREATE INDEX IF NOT EXISTS idx_test_results_user_id ON test_results(user_id);
CREATE INDEX IF NOT EXISTS idx_test_results_course_id ON test_results(course_id);
CREATE INDEX IF NOT EXISTS idx_test_results_completed_at ON test_results(completed_at DESC);

-- Включение RLS
ALTER TABLE test_results ENABLE ROW LEVEL SECURITY;

-- Политика: пользователи могут видеть только свои результаты
CREATE POLICY "Users can view their own test results"
  ON test_results
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Политика: пользователи могут создавать свои результаты
CREATE POLICY "Users can create their own test results"
  ON test_results
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Политика: super_admin может видеть все результаты
CREATE POLICY "Super admins can view all test results"
  ON test_results
  FOR SELECT
  TO authenticated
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

