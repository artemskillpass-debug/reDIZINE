-- Аудит-история: события инструктажей сохраняются при удалении сотрудника.
-- 1) FK employee_id: CASCADE -> SET NULL, employee_id nullable
-- 2) organization_id для RLS (чтобы org-admin видел события после удаления сотрудника)
-- 3) Snapshot-поля сотрудника и инструктора для отображения без JOIN

-- 1.1 Убрать каскадное удаление, разрешить NULL у employee_id
ALTER TABLE public.briefing_events
  DROP CONSTRAINT IF EXISTS briefing_events_employee_id_fkey;

ALTER TABLE public.briefing_events
  ALTER COLUMN employee_id DROP NOT NULL;

ALTER TABLE public.briefing_events
  ADD CONSTRAINT briefing_events_employee_id_fkey
  FOREIGN KEY (employee_id) REFERENCES auth.users(id) ON DELETE SET NULL;

-- 1.2 organization_id: привязка к организации для RLS (org-admin видит события по org)
ALTER TABLE public.briefing_events
  ADD COLUMN IF NOT EXISTS organization_id uuid NULL;

COMMENT ON COLUMN public.briefing_events.organization_id IS 'Организация сотрудника на момент создания; для отображения в календаре org после удаления сотрудника.';

-- 2. Snapshot-поля сотрудника (заполняются при создании и при удалении сотрудника)
ALTER TABLE public.briefing_events
  ADD COLUMN IF NOT EXISTS employee_name_snapshot text NULL,
  ADD COLUMN IF NOT EXISTS employee_position_snapshot text NULL,
  ADD COLUMN IF NOT EXISTS employee_department_snapshot text NULL,
  ADD COLUMN IF NOT EXISTS employee_birth_year_snapshot int NULL,
  ADD COLUMN IF NOT EXISTS employee_deleted_snapshot boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.briefing_events.employee_name_snapshot IS 'ФИО сотрудника на момент создания/удаления (аудит).';
COMMENT ON COLUMN public.briefing_events.employee_deleted_snapshot IS 'true если сотрудник удалён; событие остаётся для истории.';

-- 2.1 Snapshot инструктора (дублируем instructor_fio/position для единообразия)
ALTER TABLE public.briefing_events
  ADD COLUMN IF NOT EXISTS instructor_name_snapshot text NULL,
  ADD COLUMN IF NOT EXISTS instructor_position_snapshot text NULL;

COMMENT ON COLUMN public.briefing_events.instructor_name_snapshot IS 'ФИО инструктора на момент создания (из instructor_fio).';
COMMENT ON COLUMN public.briefing_events.instructor_position_snapshot IS 'Должность инструктора на момент создания (из instructor_position).';

-- Backfill: organization_id из профиля сотрудника
UPDATE public.briefing_events be
SET organization_id = p.organization_id
FROM public.profiles p
WHERE p.id = be.employee_id
  AND be.employee_id IS NOT NULL
  AND be.organization_id IS NULL;

-- Backfill: snapshot сотрудника из profiles (если ещё не заполнены)
UPDATE public.briefing_events be
SET
  employee_name_snapshot = COALESCE(be.employee_name_snapshot, p.full_name, p.email),
  employee_position_snapshot = COALESCE(be.employee_position_snapshot, p.position),
  employee_department_snapshot = COALESCE(be.employee_department_snapshot, p.department),
  employee_birth_year_snapshot = COALESCE(be.employee_birth_year_snapshot, p.birth_year)
FROM public.profiles p
WHERE p.id = be.employee_id
  AND be.employee_id IS NOT NULL;

-- Backfill: snapshot инструктора из instructor_fio/position
UPDATE public.briefing_events
SET
  instructor_name_snapshot = COALESCE(instructor_name_snapshot, instructor_fio),
  instructor_position_snapshot = COALESCE(instructor_position_snapshot, instructor_position)
WHERE instructor_fio IS NOT NULL OR instructor_position IS NOT NULL;

-- 3. RLS: org-admin видит события по organization_id (в т.ч. когда employee_id уже NULL)
DROP POLICY IF EXISTS "org_admins read org briefing events" ON public.briefing_events;
CREATE POLICY "org_admins read org briefing events"
  ON public.briefing_events
  FOR SELECT
  USING (
    auth.uid() = employee_id
    OR (
      organization_id IS NOT NULL
      AND organization_id = (
        SELECT organization_id FROM public.profiles WHERE id = auth.uid() LIMIT 1
      )
    )
  );

-- Индекс для выборки по организации
CREATE INDEX IF NOT EXISTS idx_briefing_events_organization_id
  ON public.briefing_events(organization_id) WHERE organization_id IS NOT NULL;

-- Org-admin: UPDATE событий (дата/место) в т.ч. когда сотрудник удалён (organization_id совпадает)
DROP POLICY IF EXISTS "org_admins update org briefing events" ON public.briefing_events;
CREATE POLICY "org_admins update org briefing events"
  ON public.briefing_events
  FOR UPDATE
  USING (
    status = 'assigned'
    AND (
      EXISTS (
        SELECT 1
        FROM public.profiles me
        JOIN public.profiles emp ON emp.organization_id = me.organization_id AND emp.id = briefing_events.employee_id
        WHERE me.id = auth.uid()
          AND me.role IN ('org_admin', 'admin', 'owner', 'super_admin')
          AND me.organization_id IS NOT NULL
      )
      OR (
        briefing_events.organization_id IS NOT NULL
        AND briefing_events.organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid() LIMIT 1)
      )
    )
  )
  WITH CHECK (status = 'assigned');

-- Org-admin: DELETE событий в т.ч. когда сотрудник удалён (только status = 'assigned')
DROP POLICY IF EXISTS "org_admins delete org briefing events" ON public.briefing_events;
CREATE POLICY "org_admins delete org briefing events"
  ON public.briefing_events
  FOR DELETE
  USING (
    status = 'assigned'
    AND (
      EXISTS (
        SELECT 1
        FROM public.profiles me
        JOIN public.profiles emp ON emp.organization_id = me.organization_id AND emp.id = briefing_events.employee_id
        WHERE me.id = auth.uid()
          AND me.role IN ('org_admin', 'admin', 'owner', 'super_admin')
          AND me.organization_id IS NOT NULL
      )
      OR (
        briefing_events.organization_id IS NOT NULL
        AND briefing_events.organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid() LIMIT 1)
      )
    )
  );
