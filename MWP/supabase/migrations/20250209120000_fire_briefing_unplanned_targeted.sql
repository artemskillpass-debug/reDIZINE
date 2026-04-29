-- ПБ: внеплановый и целевой инструктажи.
-- briefing_events: типы fire_unplanned, fire_targeted (создаёт org-admin вручную в календаре).
-- briefing_journal_entries: виды unplanned, targeted для journal_domain='fire'.

-- 1) События ПБ: разрешить fire_unplanned, fire_targeted (без UNIQUE на сотрудника — может быть несколько)
ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_briefing_type_check;

ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_briefing_type_check
  CHECK (briefing_type IN (
    'intro', 'primary', 'repeat',
    'fire_intro', 'fire_primary', 'fire_repeat', 'fire_unplanned', 'fire_targeted',
    'atz_intro', 'atz_primary', 'atz_repeat'
  ));

COMMENT ON CONSTRAINT briefing_events_briefing_type_check ON public.briefing_events IS 'ОТ: intro, primary, repeat. ПБ: fire_intro, fire_primary, fire_repeat, fire_unplanned, fire_targeted. ATZ: atz_*.';

-- 2) Журнал: для ПБ (journal_domain=fire) разрешить виды unplanned, targeted
ALTER TABLE public.briefing_journal_entries
  DROP CONSTRAINT IF EXISTS briefing_journal_entries_briefing_type_check;

ALTER TABLE public.briefing_journal_entries
  ADD CONSTRAINT briefing_journal_entries_briefing_type_check
  CHECK (briefing_type IN ('intro', 'primary', 'repeat', 'unplanned', 'targeted'));

COMMENT ON COLUMN public.briefing_journal_entries.briefing_type IS 'intro, primary, repeat; для ПБ также unplanned (внеплановый), targeted (целевой).';
