-- Удаление мульти-объектов (facilities / филиалы) и связанных колонок facility_id
--
-- Отдельно DROP POLICY не выполняем: это даёт AccessExclusiveLock и при открытых
-- сессиях к таблицам легко ловится deadlock. При DROP TABLE политики удаляются вместе с таблицей.

-- Сначала таблица связей (FK на facilities и auth.users)
DROP TABLE IF EXISTS public.admin_facilities CASCADE;

-- Колонки с FK на facilities — до DROP TABLE facilities
ALTER TABLE public.profiles DROP COLUMN IF EXISTS facility_id;
ALTER TABLE public.briefing_journal_entries DROP COLUMN IF EXISTS facility_id;
ALTER TABLE public.labor_incident_journal_entries DROP COLUMN IF EXISTS facility_id;
ALTER TABLE public.extinguisher_categories DROP COLUMN IF EXISTS facility_id;
ALTER TABLE public.aps_journals DROP COLUMN IF EXISTS facility_id;
ALTER TABLE public.video_surveillance_journals DROP COLUMN IF EXISTS facility_id;

DROP TABLE IF EXISTS public.facilities CASCADE;
