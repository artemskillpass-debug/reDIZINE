-- Добавляем поля «место» и «описание» для событий инструктажа.
-- Разрешаем org-admin обновлять вводный инструктаж (время, место, описание) только пока status = 'assigned'.

ALTER TABLE public.briefing_events
  ADD COLUMN IF NOT EXISTS location text NULL,
  ADD COLUMN IF NOT EXISTS description text NULL;

COMMENT ON COLUMN public.briefing_events.location IS 'Место проведения инструктажа (для отображения в календаре и сотруднику).';
COMMENT ON COLUMN public.briefing_events.description IS 'Описание/примечание к событию инструктажа.';

-- Org-admin: UPDATE событий инструктажа сотрудников своей организации только при status = 'assigned'
DROP POLICY IF EXISTS "org_admins update org briefing events" ON public.briefing_events;
CREATE POLICY "org_admins update org briefing events"
  ON public.briefing_events
  FOR UPDATE
  USING (
    status = 'assigned'
    AND EXISTS (
      SELECT 1
      FROM public.profiles me
      JOIN public.profiles emp ON emp.organization_id = me.organization_id
      WHERE me.id = auth.uid()
        AND me.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND me.organization_id IS NOT NULL
        AND emp.id = briefing_events.employee_id
    )
  )
  WITH CHECK (
    status = 'assigned'
    AND EXISTS (
      SELECT 1
      FROM public.profiles me
      JOIN public.profiles emp ON emp.organization_id = me.organization_id
      WHERE me.id = auth.uid()
        AND me.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND me.organization_id IS NOT NULL
        AND emp.id = briefing_events.employee_id
    )
  );
