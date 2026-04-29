-- Org-admin: разрешить удаление записей журнала инструктажей сотрудников своей организации.
-- Условие то же, что и для SELECT (запись принадлежит сотруднику из организации админа).

CREATE POLICY "Org admins can delete employees briefing entries"
  ON public.briefing_journal_entries
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles me
      JOIN public.profiles emp ON emp.organization_id = me.organization_id
      WHERE me.id = auth.uid()
        AND me.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND me.organization_id IS NOT NULL
        AND emp.id = briefing_journal_entries.employee_id
    )
  );
