-- Org-admin: разрешить удалять события инструктажей сотрудников своей организации.
-- Удалять можно только события со статусом 'assigned' (ещё не подписанные), чтобы не оставлять «висячих» записей в журнале.

DROP POLICY IF EXISTS "org_admins delete org briefing events" ON public.briefing_events;
CREATE POLICY "org_admins delete org briefing events"
  ON public.briefing_events
  FOR DELETE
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
  );
