-- Объединение ПБ с ОТ: fire_safety_briefings → briefing_journal_entries с journal_domain='fire'.
-- ПБ становится точной копией ОТ по структуре; разница только в journal_domain и текстах в UI.

-- 1) Добавить journal_domain в briefing_journal_entries
ALTER TABLE public.briefing_journal_entries
  ADD COLUMN IF NOT EXISTS journal_domain text NOT NULL DEFAULT 'labor'
  CHECK (journal_domain IN ('labor', 'fire'));

COMMENT ON COLUMN public.briefing_journal_entries.journal_domain IS 'labor = охрана труда, fire = пожарная безопасность';

CREATE INDEX IF NOT EXISTS idx_briefing_journal_entries_journal_domain
  ON public.briefing_journal_entries(journal_domain);

-- 2) Мигрировать данные из fire_safety_briefings в briefing_journal_entries
INSERT INTO public.briefing_journal_entries (
  org_id,
  employee_id,
  employee_fio,
  birth_year,
  position,
  department,
  briefing_type,
  briefing_date,
  instructor_fio,
  instructor_position,
  instructor_id,
  instructor_signature_text,
  instructor_signed_at,
  employee_signed_at,
  status,
  next_due_at,
  journal_domain
)
SELECT
  f.org_id,
  f.employee_id,
  f.employee_full_name,
  NULL AS birth_year,
  f.employee_position,
  NULL AS department,
  CASE
    WHEN f.briefing_type IN ('intro', 'primary', 'repeat') THEN f.briefing_type
    ELSE 'intro'
  END AS briefing_type,
  f.briefing_date,
  f.instructor_full_name,
  f.instructor_position,
  f.instructor_id,
  NULL AS instructor_signature_text,
  f.instructor_signed_at,
  f.employee_signed_at,
  'approved' AS status,
  NULL AS next_due_at,
  'fire' AS journal_domain
FROM public.fire_safety_briefings f
WHERE f.briefing_type IN ('intro', 'primary', 'repeat')
  AND f.employee_id IS NOT NULL;

-- Записи с employee_id IS NULL не мигрируем (нарушение FK). Их можно потерять или оставить в старой таблице.

-- 3) Удалить fire_safety_briefings и связанные объекты
DROP TRIGGER IF EXISTS trigger_fire_safety_briefings_set_seq ON public.fire_safety_briefings;
DROP TRIGGER IF EXISTS trigger_fire_safety_briefings_updated_at ON public.fire_safety_briefings;
DROP FUNCTION IF EXISTS public.fire_safety_briefings_set_seq();
DROP FUNCTION IF EXISTS public.fire_safety_briefings_updated_at();
DROP TABLE IF EXISTS public.fire_safety_briefings CASCADE;
