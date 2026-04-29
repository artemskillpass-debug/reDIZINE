-- Миграция: создание таблицы journal_entries для записей в журнале завершенных курсов
-- Сотрудники отмечаются в журнале после завершения курса, администратор проверяет и одобряет/отклоняет

-- 1) Создаём таблицу journal_entries
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  marked_at timestamptz NOT NULL DEFAULT now(),
  approval_status text DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_at timestamptz NULL,
  approval_decision_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Уникальное ограничение: одна запись на одно назначение
  UNIQUE(assignment_id)
);

-- 2) Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_journal_entries_assignment_id ON public.journal_entries(assignment_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_user_id ON public.journal_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_course_id ON public.journal_entries(course_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_approval_status ON public.journal_entries(approval_status);
CREATE INDEX IF NOT EXISTS idx_journal_entries_marked_at ON public.journal_entries(marked_at DESC);

-- 3) Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION public.update_journal_entries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4) Триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS trigger_update_journal_entries_updated_at ON public.journal_entries;
CREATE TRIGGER trigger_update_journal_entries_updated_at
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.update_journal_entries_updated_at();

-- 5) Включаем RLS
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

-- 6) Политики RLS для journal_entries

-- Пользователи могут читать только свои записи
DROP POLICY IF EXISTS "users read own journal entries" ON public.journal_entries;
CREATE POLICY "users read own journal entries"
ON public.journal_entries
FOR SELECT
USING (auth.uid() = user_id);

-- Пользователи могут создавать записи для своих назначений
DROP POLICY IF EXISTS "users insert own journal entries" ON public.journal_entries;
CREATE POLICY "users insert own journal entries"
ON public.journal_entries
FOR INSERT
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.assignments
    WHERE id = journal_entries.assignment_id
    AND user_id = auth.uid()
  )
);

-- org_admin может читать записи своих сотрудников
DROP POLICY IF EXISTS "org_admins read employees journal entries" ON public.journal_entries;
CREATE POLICY "org_admins read employees journal entries"
ON public.journal_entries
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = journal_entries.user_id
    AND p2.role = 'employee'
  )
);

-- org_admin может обновлять записи своих сотрудников (для одобрения/отклонения)
DROP POLICY IF EXISTS "org_admins update employees journal entries" ON public.journal_entries;
CREATE POLICY "org_admins update employees journal entries"
ON public.journal_entries
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = journal_entries.user_id
    AND p2.role = 'employee'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p1
    JOIN public.profiles p2 ON p1.organization_id = p2.organization_id
    WHERE p1.id = auth.uid()
    AND p1.role = 'org_admin'
    AND p2.id = journal_entries.user_id
    AND p2.role = 'employee'
  )
);

-- super_admin может управлять всеми записями
DROP POLICY IF EXISTS "super_admins manage all journal entries" ON public.journal_entries;
CREATE POLICY "super_admins manage all journal entries"
ON public.journal_entries
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role = 'super_admin'
  )
);

-- Комментарии
COMMENT ON TABLE public.journal_entries IS 'Записи в журнале завершенных курсов. Сотрудники отмечаются после завершения, администратор проверяет и одобряет/отклоняет';
COMMENT ON COLUMN public.journal_entries.assignment_id IS 'ID назначения курса';
COMMENT ON COLUMN public.journal_entries.user_id IS 'ID пользователя (сотрудника)';
COMMENT ON COLUMN public.journal_entries.course_id IS 'ID курса';
COMMENT ON COLUMN public.journal_entries.marked_at IS 'Дата и время отметки в журнале';
COMMENT ON COLUMN public.journal_entries.approval_status IS 'Статус одобрения: pending, approved, rejected';
COMMENT ON COLUMN public.journal_entries.approved_at IS 'Дата и время принятия решения';
COMMENT ON COLUMN public.journal_entries.approval_decision_by IS 'ID администратора, принявшего решение';

