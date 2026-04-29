-- Добавляем поля профиля сотрудника для журналов инструктажей (briefing_journal_entries).
-- Используются при подписании вводного инструктажа и отображении в таблице журнала.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS birth_year int NULL,
  ADD COLUMN IF NOT EXISTS position text NULL,
  ADD COLUMN IF NOT EXISTS department text NULL;

COMMENT ON COLUMN public.profiles.birth_year IS 'Год рождения сотрудника (для журнала инструктажей).';
COMMENT ON COLUMN public.profiles.position IS 'Профессия/должность сотрудника (для журнала инструктажей).';
COMMENT ON COLUMN public.profiles.department IS 'Место работы/подразделение (для журнала инструктажей).';
