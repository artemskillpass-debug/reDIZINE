-- Таблица org_admin_organizations: если миграция 20260326180000 не накатывалась на проект,
-- PostgREST возвращает «Could not find the table … in the schema cache».
-- Идемпотентно: CREATE IF NOT EXISTS + те же политики, что в 20260326180000 (без зависимости от auth_is_super_admin).

CREATE TABLE IF NOT EXISTS public.org_admin_organizations (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_org_admin_organizations_org_id
  ON public.org_admin_organizations(organization_id);

ALTER TABLE public.org_admin_organizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "oao_super_admin_all" ON public.org_admin_organizations;
CREATE POLICY "oao_super_admin_all"
ON public.org_admin_organizations
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
  )
);

DROP POLICY IF EXISTS "oao_self_select" ON public.org_admin_organizations;
CREATE POLICY "oao_self_select"
ON public.org_admin_organizations
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

COMMENT ON TABLE public.org_admin_organizations IS 'Организации, доступные org-admin (мульти-орг)';
