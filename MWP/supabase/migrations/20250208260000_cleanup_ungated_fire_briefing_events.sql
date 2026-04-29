-- Одноразовая очистка: отменить fire_primary/fire_repeat, созданные без завершённого предыдущего шага.
-- После gating в UI такие события не показываются; здесь помечаем их cancelled в БД.

-- fire_primary: отменить, если у сотрудника нет завершённого вводного (ни по событию, ни по журналу ПБ)
UPDATE public.briefing_events be
SET status = 'cancelled'
WHERE be.briefing_type = 'fire_primary'
  AND be.status <> 'cancelled'
  AND NOT (
    EXISTS (
      SELECT 1 FROM public.briefing_events b2
      WHERE b2.employee_id = be.employee_id
        AND b2.briefing_type = 'fire_intro'
        AND b2.status IN ('closed', 'signed')
    )
    OR EXISTS (
      SELECT 1 FROM public.fire_safety_briefings f
      WHERE f.employee_id = be.employee_id
        AND f.briefing_type = 'intro'
    )
  );

-- fire_repeat: отменить, если у сотрудника нет завершённого первичного
UPDATE public.briefing_events be
SET status = 'cancelled'
WHERE be.briefing_type = 'fire_repeat'
  AND be.status <> 'cancelled'
  AND NOT (
    EXISTS (
      SELECT 1 FROM public.briefing_events b2
      WHERE b2.employee_id = be.employee_id
        AND b2.briefing_type = 'fire_primary'
        AND b2.status IN ('closed', 'signed')
    )
    OR EXISTS (
      SELECT 1 FROM public.fire_safety_briefings f
      WHERE f.employee_id = be.employee_id
        AND f.briefing_type = 'primary'
    )
  );
