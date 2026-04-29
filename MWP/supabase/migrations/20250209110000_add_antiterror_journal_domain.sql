-- Добавление ATZ (Антитеррористическая защищенность) как копии ОТ.
-- Используем journal_domain='antiterror' и события atz_intro, atz_primary, atz_repeat.

-- 1) Расширить journal_domain в briefing_journal_entries
ALTER TABLE public.briefing_journal_entries
  DROP CONSTRAINT IF EXISTS briefing_journal_entries_journal_domain_check;

ALTER TABLE public.briefing_journal_entries
  ADD CONSTRAINT briefing_journal_entries_journal_domain_check
  CHECK (journal_domain IN ('labor', 'fire', 'antiterror'));

COMMENT ON COLUMN public.briefing_journal_entries.journal_domain IS 'labor = охрана труда, fire = пожарная безопасность, antiterror = антитеррористическая защищенность';

-- 2) Добавить atz_intro, atz_primary, atz_repeat в briefing_events
ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_briefing_type_check;

ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_briefing_type_check
  CHECK (briefing_type IN (
    'intro', 'primary', 'repeat',
    'fire_intro', 'fire_primary', 'fire_repeat',
    'atz_intro', 'atz_primary', 'atz_repeat'
  ));

CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_atz_intro
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'atz_intro');

CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_atz_primary
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'atz_primary');

CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_events_employee_atz_repeat_assigned
  ON public.briefing_events(employee_id) WHERE (briefing_type = 'atz_repeat' AND status = 'assigned');

COMMENT ON CONSTRAINT briefing_events_briefing_type_check ON public.briefing_events IS 'ОТ: intro, primary, repeat. ПБ: fire_*. ATZ: atz_intro, atz_primary, atz_repeat.';
