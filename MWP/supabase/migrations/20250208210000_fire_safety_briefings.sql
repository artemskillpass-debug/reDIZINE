-- Журнал инструктажей по пожарной безопасности (форма Приказа МВД РК №777, Приложение 2).

CREATE TABLE IF NOT EXISTS public.fire_safety_briefings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  seq int NOT NULL DEFAULT 0,
  briefing_date date NOT NULL,
  employee_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  employee_full_name text NOT NULL,
  employee_position text NOT NULL,
  briefing_type text NOT NULL CHECK (briefing_type IN ('intro', 'primary', 'repeat', 'unscheduled', 'target')),
  instructor_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  instructor_full_name text NOT NULL,
  instructor_position text NOT NULL,
  employee_signed_at timestamptz NULL,
  instructor_signed_at timestamptz NULL,
  employee_signature_data text NULL,
  instructor_signature_data text NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_fire_safety_briefings_org_seq
  ON public.fire_safety_briefings(org_id, seq);

CREATE INDEX IF NOT EXISTS idx_fire_safety_briefings_org_date
  ON public.fire_safety_briefings(org_id, briefing_date DESC);

COMMENT ON TABLE public.fire_safety_briefings IS 'Журнал инструктажей по пожарной безопасности (Приказ МВД РК №777, Прил. 2)';
COMMENT ON COLUMN public.fire_safety_briefings.seq IS 'Номер по порядку в журнале (автонумерация по org_id)';
COMMENT ON COLUMN public.fire_safety_briefings.briefing_type IS 'intro, primary, repeat, unscheduled, target';

-- Автонумерация seq при вставке
CREATE OR REPLACE FUNCTION public.fire_safety_briefings_set_seq()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.seq IS NULL OR NEW.seq = 0 THEN
    NEW.seq := COALESCE(
      (SELECT max(seq) FROM public.fire_safety_briefings WHERE org_id = NEW.org_id),
      0
    ) + 1;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_fire_safety_briefings_set_seq ON public.fire_safety_briefings;
CREATE TRIGGER trigger_fire_safety_briefings_set_seq
  BEFORE INSERT ON public.fire_safety_briefings
  FOR EACH ROW
  EXECUTE FUNCTION public.fire_safety_briefings_set_seq();

-- updated_at при UPDATE
CREATE OR REPLACE FUNCTION public.fire_safety_briefings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_fire_safety_briefings_updated_at ON public.fire_safety_briefings;
CREATE TRIGGER trigger_fire_safety_briefings_updated_at
  BEFORE UPDATE ON public.fire_safety_briefings
  FOR EACH ROW
  EXECUTE FUNCTION public.fire_safety_briefings_updated_at();

ALTER TABLE public.fire_safety_briefings ENABLE ROW LEVEL SECURITY;

-- org_admin: SELECT/INSERT/UPDATE/DELETE только для своей организации
CREATE POLICY "Org admins manage own org fire_safety_briefings"
  ON public.fire_safety_briefings
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.organization_id = fire_safety_briefings.org_id
        AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.organization_id = fire_safety_briefings.org_id
        AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
    )
  );
