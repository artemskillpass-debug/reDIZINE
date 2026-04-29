-- АТЗ: единый журнал, ручное создание событий через календарь (тип atz_instruction).
-- Без автособытий atz_intro/primary/repeat при создании сотрудника.

ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_briefing_type_check;

ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_briefing_type_check
  CHECK (briefing_type IN (
    'intro', 'primary', 'repeat',
    'fire_intro', 'fire_primary', 'fire_repeat', 'fire_unplanned', 'fire_targeted',
    'labor_unplanned', 'labor_targeted',
    'atz_intro', 'atz_primary', 'atz_repeat', 'atz_instruction'
  ));

COMMENT ON CONSTRAINT briefing_events_briefing_type_check ON public.briefing_events IS 'ATZ: atz_instruction = ручной инструктаж из календаря; atz_intro/primary/repeat оставлены для совместимости.';
