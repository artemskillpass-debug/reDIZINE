-- Сотрудник может читать свои записи в журнале ПБ (секция «Последние записи» на /Employee/journal/fire).

CREATE POLICY "employees read own fire_safety_briefings"
  ON public.fire_safety_briefings
  FOR SELECT
  USING (auth.uid() = employee_id);

COMMENT ON POLICY "employees read own fire_safety_briefings" ON public.fire_safety_briefings
  IS 'Сотрудник видит только свои записи в журнале ПБ.';
