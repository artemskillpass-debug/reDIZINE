-- Журнал учёта несчастных случаев (ОТ). Org-admin заполняет вручную, одна запись = одна строка журнала (12 полей).
CREATE TABLE IF NOT EXISTS public.labor_incident_journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  incident_date date,
  victim_full_name text,
  birth_year int,
  work_experience text,
  profession_position text,
  incident_place text,
  circumstances text,
  injury_severity text,
  act_date_and_number text,
  guilt_degree text,
  official_signature text,
  row_no int,
  status text DEFAULT 'draft' CHECK (status IS NULL OR status IN ('draft', 'final'))
);

CREATE INDEX IF NOT EXISTS idx_labor_incident_journal_entries_org_date
  ON public.labor_incident_journal_entries(org_id, incident_date DESC);

COMMENT ON TABLE public.labor_incident_journal_entries IS 'Журнал учёта несчастных случаев на производстве (ОТ). Заполняется org-admin вручную.';
COMMENT ON COLUMN public.labor_incident_journal_entries.row_no IS 'Номер по порядку в журнале (можно авто по org_id).';

ALTER TABLE public.labor_incident_journal_entries ENABLE ROW LEVEL SECURITY;

-- Org-admin: видит только записи своей организации
CREATE POLICY "Org admins can select own org labor incident entries"
  ON public.labor_incident_journal_entries
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND p.organization_id IS NOT NULL
        AND p.organization_id = labor_incident_journal_entries.org_id
    )
  );

-- Org-admin: создаёт записи только в своей организации
CREATE POLICY "Org admins can insert labor incident entries for own org"
  ON public.labor_incident_journal_entries
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND p.organization_id IS NOT NULL
        AND p.organization_id = labor_incident_journal_entries.org_id
    )
  );

-- Org-admin: обновляет только записи своей организации
CREATE POLICY "Org admins can update own org labor incident entries"
  ON public.labor_incident_journal_entries
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND p.organization_id IS NOT NULL
        AND p.organization_id = labor_incident_journal_entries.org_id
    )
  );

-- Org-admin: удаляет только записи своей организации
CREATE POLICY "Org admins can delete own org labor incident entries"
  ON public.labor_incident_journal_entries
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND p.organization_id IS NOT NULL
        AND p.organization_id = labor_incident_journal_entries.org_id
    )
  );

-- updated_at при обновлении
CREATE OR REPLACE FUNCTION public.set_labor_incident_journal_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS labor_incident_journal_entries_updated_at ON public.labor_incident_journal_entries;
CREATE TRIGGER labor_incident_journal_entries_updated_at
  BEFORE UPDATE ON public.labor_incident_journal_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_labor_incident_journal_updated_at();
