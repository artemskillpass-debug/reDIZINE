-- Расширение briefing_events для первичного (primary) и повторного (repeat) инструктажа.
-- Сохраняем обратную совместимость: существующие intro-события не трогаем.

-- 1) Добавляем created_by если нет
ALTER TABLE public.briefing_events
  ADD COLUMN IF NOT EXISTS created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2) Расширяем допустимые значения briefing_type и status
ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_briefing_type_check;
ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_briefing_type_check
  CHECK (briefing_type IN ('intro', 'primary', 'repeat'));

ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_status_check;
ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_status_check
  CHECK (status IN ('assigned', 'signed', 'closed', 'cancelled'));

-- 3) Удаляем старый составной UNIQUE(employee_id, briefing_type)
ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_employee_id_briefing_type_key;

-- 4) Частичные уникальные индексы: один intro, один primary, один активный repeat на сотрудника
CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_intro
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'intro');

CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_primary
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'primary');

CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_repeat_assigned
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'repeat' AND status = 'assigned');

COMMENT ON COLUMN public.briefing_events.created_by IS 'Кто создал событие (например Edge Function при автосоздании следующего).';
