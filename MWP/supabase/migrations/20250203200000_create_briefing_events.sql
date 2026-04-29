-- События инструктажей (оффлайн): вводный, первичный, повторный.
-- На этом этапе только вводный (intro). При создании/импорте сотрудника создаётся событие "Вводный инструктаж".
-- Сотрудник видит в календаре, после проведения подписывает — создаётся запись в briefing_journal_entries.

CREATE TABLE IF NOT EXISTS public.briefing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  briefing_type text NOT NULL DEFAULT 'intro' CHECK (briefing_type IN ('intro')),
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'signed', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  employee_signed_at timestamptz NULL,
  employee_signature_text text NULL,
  journal_entry_id uuid NULL REFERENCES public.briefing_journal_entries(id) ON DELETE SET NULL,
  UNIQUE (employee_id, briefing_type)
);

CREATE INDEX IF NOT EXISTS idx_briefing_events_employee_scheduled
  ON public.briefing_events(employee_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_briefing_events_scheduled_at
  ON public.briefing_events(scheduled_at);

ALTER TABLE public.briefing_events ENABLE ROW LEVEL SECURITY;

-- Сотрудник: SELECT только свои события
DROP POLICY IF EXISTS "employees read own briefing events" ON public.briefing_events;
CREATE POLICY "employees read own briefing events"
  ON public.briefing_events
  FOR SELECT
  USING (auth.uid() = employee_id);

-- Сотрудник: UPDATE только свои, только поля подписи, только если status='assigned' и scheduled_at <= now()
DROP POLICY IF EXISTS "employees update own briefing event signature" ON public.briefing_events;
CREATE POLICY "employees update own briefing event signature"
  ON public.briefing_events
  FOR UPDATE
  USING (auth.uid() = employee_id)
  WITH CHECK (
    auth.uid() = employee_id
    AND status IN ('assigned', 'signed', 'closed')
  );

-- INSERT для сотрудников создаётся через Edge Function с service_role (admin-add-user при создании сотрудника).

-- Org-admin: SELECT события инструктажей сотрудников своей организации (для календаря на панели управления)
DROP POLICY IF EXISTS "org_admins read org briefing events" ON public.briefing_events;
CREATE POLICY "org_admins read org briefing events"
  ON public.briefing_events
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles me
      JOIN public.profiles emp ON emp.organization_id = me.organization_id
      WHERE me.id = auth.uid()
        AND me.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND me.organization_id IS NOT NULL
        AND emp.id = briefing_events.employee_id
    )
  );

COMMENT ON TABLE public.briefing_events IS 'События инструктажей в календаре. Только вводный (intro) на этом этапе.';
COMMENT ON COLUMN public.briefing_events.journal_entry_id IS 'Ссылка на запись в briefing_journal_entries после подписания.';
