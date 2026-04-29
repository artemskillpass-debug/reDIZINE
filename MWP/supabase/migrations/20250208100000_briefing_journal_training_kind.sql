-- Поле "вид инструктажа" для объединённого журнала "на рабочем месте".
-- Используется для записей primary/repeat (и будущих workplace+unscheduled).
-- Старые записи: training_kind = NULL, вид выводится из briefing_type в UI.

ALTER TABLE public.briefing_journal_entries
  ADD COLUMN IF NOT EXISTS training_kind text NULL
  CHECK (training_kind IS NULL OR training_kind IN ('primary', 'repeat', 'unscheduled'));

COMMENT ON COLUMN public.briefing_journal_entries.training_kind IS 'Вид инструктажа в объединённом журнале: primary, repeat, unscheduled. Для старых записей NULL — вывод из briefing_type.';
