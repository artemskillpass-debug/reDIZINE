-- Поля инструктора в событиях инструктажей (кто назначил/провёл).
-- Заполняются при создании intro в admin-add-user (created_by = org-admin).
-- При подписи сотрудником instructor_fio/instructor_position копируются в briefing_journal_entries.

ALTER TABLE public.briefing_events
  ADD COLUMN IF NOT EXISTS instructor_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS instructor_fio text NULL,
  ADD COLUMN IF NOT EXISTS instructor_position text NULL;

COMMENT ON COLUMN public.briefing_events.instructor_id IS 'Кто назначил/провёл инструктаж (org-admin при создании сотрудника).';
COMMENT ON COLUMN public.briefing_events.instructor_fio IS 'ФИО инструктора из profiles на момент создания события.';
COMMENT ON COLUMN public.briefing_events.instructor_position IS 'Должность инструктора из profiles на момент создания.';

-- Backfill: для существующих событий intro заполнить instructor из created_by (профиль org-admin)
UPDATE public.briefing_events be
SET
  instructor_id = be.created_by,
  instructor_fio = COALESCE(p.full_name, p.email::text, '—'),
  instructor_position = p.position
FROM public.profiles p
WHERE p.id = be.created_by
  AND be.briefing_type = 'intro'
  AND (be.instructor_fio IS NULL OR be.instructor_fio = '');

-- Backfill журнала: для записей с instructor_fio пустым или "—" взять из связанного события
UPDATE public.briefing_journal_entries je
SET
  instructor_fio = COALESCE(be.instructor_fio, '—'),
  instructor_position = be.instructor_position
FROM public.briefing_events be
WHERE be.journal_entry_id = je.id
  AND (je.instructor_fio IS NULL OR je.instructor_fio = '' OR je.instructor_fio = '—');
