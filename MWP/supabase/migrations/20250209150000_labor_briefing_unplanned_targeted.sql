-- ОТ: внеплановый и целевой инструктажи.
-- briefing_events: типы labor_unplanned, labor_targeted; колонка unplanned_reason.
-- briefing_journal_entries: колонка unplanned_reason для записей внепланового ОТ.

-- 1) События: разрешить labor_unplanned, labor_targeted
ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_briefing_type_check;

ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_briefing_type_check
  CHECK (briefing_type IN (
    'intro', 'primary', 'repeat',
    'fire_intro', 'fire_primary', 'fire_repeat', 'fire_unplanned', 'fire_targeted',
    'labor_unplanned', 'labor_targeted',
    'atz_intro', 'atz_primary', 'atz_repeat'
  ));

COMMENT ON CONSTRAINT briefing_events_briefing_type_check ON public.briefing_events IS 'ОТ: intro, primary, repeat, labor_unplanned, labor_targeted. ПБ: fire_*. ATZ: atz_*.';

-- 2) Причина внепланового (ОТ/ПБ) в событии
ALTER TABLE public.briefing_events
  ADD COLUMN IF NOT EXISTS unplanned_reason text NULL;

COMMENT ON COLUMN public.briefing_events.unplanned_reason IS 'Причина проведения внепланового инструктажа (ОТ или ПБ). Заполняется при создании события org-admin.';

-- 3) Причина внепланового в записи журнала
ALTER TABLE public.briefing_journal_entries
  ADD COLUMN IF NOT EXISTS unplanned_reason text NULL;

COMMENT ON COLUMN public.briefing_journal_entries.unplanned_reason IS 'Причина проведения внепланового инструктажа. Заполняется только для briefing_type=unplanned.';
