-- Миграция: создание таблицы assignments для назначения курсов пользователям

-- 1) Создаем таблицу assignments
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'completed', 'cancelled')),
  progress integer DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  -- Уникальное ограничение: один пользователь не может иметь дубликат назначения на один курс
  UNIQUE(course_id, user_id)
);

-- 2) Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_assignments_course_id ON public.assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON public.assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON public.assignments(status);

-- 3) Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4) Триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS update_assignments_updated_at ON public.assignments;
CREATE TRIGGER update_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 5) Включаем RLS
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- 6) Политика: пользователи могут читать только свои назначения
DROP POLICY IF EXISTS "users read own assignments" ON public.assignments;
CREATE POLICY "users read own assignments"
ON public.assignments
FOR SELECT
USING (auth.uid() = user_id);

-- 7) Политика: супер-админы могут читать все назначения (для управления)
DROP POLICY IF EXISTS "super_admins read all assignments" ON public.assignments;
CREATE POLICY "super_admins read all assignments"
ON public.assignments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 8) Политика: супер-админы могут создавать назначения
DROP POLICY IF EXISTS "super_admins insert assignments" ON public.assignments;
CREATE POLICY "super_admins insert assignments"
ON public.assignments
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 9) Политика: супер-админы могут обновлять назначения
DROP POLICY IF EXISTS "super_admins update assignments" ON public.assignments;
CREATE POLICY "super_admins update assignments"
ON public.assignments
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 10) Политика: супер-админы могут удалять назначения
DROP POLICY IF EXISTS "super_admins delete assignments" ON public.assignments;
CREATE POLICY "super_admins delete assignments"
ON public.assignments
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- 11) Политика: пользователи могут обновлять свой прогресс
-- Пользователи могут обновлять только свои назначения (progress и status)
DROP POLICY IF EXISTS "users update own progress" ON public.assignments;
CREATE POLICY "users update own progress"
ON public.assignments
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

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
  AND
  -- Проверяем, что курс назначен самому org_admin
  EXISTS (
    SELECT 1 FROM public.assignments
    WHERE course_id = assignments.course_id
    AND user_id = auth.uid()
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

-- Комментарии
COMMENT ON TABLE public.assignments IS 'Таблица назначений курсов пользователям';
COMMENT ON COLUMN public.assignments.course_id IS 'ID курса';
COMMENT ON COLUMN public.assignments.user_id IS 'ID пользователя (employee)';
COMMENT ON COLUMN public.assignments.status IS 'Статус назначения: assigned, in_progress, completed, cancelled';
COMMENT ON COLUMN public.assignments.progress IS 'Прогресс прохождения курса (0-100)';

