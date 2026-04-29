-- Сотрудник может создавать запись в журнале ПБ при «Отметиться» (самозапись).
-- INSERT только для своей организации и только с employee_id = auth.uid().

CREATE POLICY "employees insert own fire_safety_briefings"
  ON public.fire_safety_briefings
  FOR INSERT
  WITH CHECK (
    auth.uid() = employee_id
    AND org_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid() LIMIT 1)
  );

COMMENT ON POLICY "employees insert own fire_safety_briefings" ON public.fire_safety_briefings
  IS 'Сотрудник добавляет запись при отметке о прохождении инструктажа по ПБ (Employee/journal/fire).';
