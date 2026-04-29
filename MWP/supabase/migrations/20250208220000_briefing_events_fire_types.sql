-- События по пожарной безопасности в календаре (fire_intro, fire_primary, fire_repeat).
-- План: факт проведения фиксируется только в журнале fire_safety_briefings.

ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_briefing_type_check;

ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_briefing_type_check
  CHECK (briefing_type IN (
    'intro', 'primary', 'repeat',
    'fire_intro', 'fire_primary', 'fire_repeat'
  ));

-- Один активный fire_intro, fire_primary, fire_repeat на сотрудника (по аналогии с ОТ)
CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_fire_intro
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'fire_intro');

CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_fire_primary
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'fire_primary');

CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_fire_repeat_assigned
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'fire_repeat' AND status = 'assigned');

COMMENT ON CONSTRAINT briefing_events_briefing_type_check ON public.briefing_events IS 'ОТ: intro, primary, repeat. ПБ: fire_intro, fire_primary, fire_repeat.';
