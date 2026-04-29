-- Журналы инструктажей по ОТ (РК): вводный, первичный, повторный.
-- Сотрудник видит только свои записи; создание записей — ответственный/админ (позже).

CREATE TABLE IF NOT EXISTS public.briefing_journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NULL REFERENCES public.organizations(id) ON DELETE SET NULL,
  employee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_fio text NOT NULL,
  birth_year int NULL,
  position text NULL,
  department text NULL,
  briefing_type text NOT NULL CHECK (briefing_type IN ('intro', 'primary', 'repeat')),
  briefing_date date NOT NULL,
  instructor_fio text NOT NULL,
  instructor_position text NULL,
  employee_signed_at timestamptz NULL,
  instructor_signed_at timestamptz NULL,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('draft', 'pending', 'approved')),
  next_due_at date NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_briefing_journal_entries_employee_type_date
  ON public.briefing_journal_entries(employee_id, briefing_type, briefing_date DESC);

CREATE INDEX IF NOT EXISTS idx_briefing_journal_entries_org_type_date
  ON public.briefing_journal_entries(org_id, briefing_type, briefing_date DESC);

ALTER TABLE public.briefing_journal_entries ENABLE ROW LEVEL SECURITY;

-- Сотрудник читает только свои записи
DROP POLICY IF EXISTS "employees read own briefing entries" ON public.briefing_journal_entries;
CREATE POLICY "employees read own briefing entries"
  ON public.briefing_journal_entries
  FOR SELECT
  USING (auth.uid() = employee_id);

-- org_admin читает записи своей организации
DROP POLICY IF EXISTS "org_admins read org briefing entries" ON public.briefing_journal_entries;
CREATE POLICY "org_admins read org briefing entries"
  ON public.briefing_journal_entries
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles me
      WHERE me.id = auth.uid()
        AND me.role = 'org_admin'
        AND me.organization_id IS NOT NULL
        AND me.organization_id = briefing_journal_entries.org_id
    )
  );

-- super_admin полный доступ (для будущего создания записей через админку/Edge)
DROP POLICY IF EXISTS "super_admins manage briefing entries" ON public.briefing_journal_entries;
CREATE POLICY "super_admins manage briefing entries"
  ON public.briefing_journal_entries
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

COMMENT ON TABLE public.briefing_journal_entries IS 'Журналы инструктажей по ОТ (РК): вводный, первичный, повторный. Сотрудник только читает свои записи.';
COMMENT ON COLUMN public.briefing_journal_entries.briefing_type IS 'intro = вводный, primary = первичный, repeat = повторный';
COMMENT ON COLUMN public.briefing_journal_entries.next_due_at IS 'Следующая дата инструктажа (для повторного, обычно +6 мес)';
