-- Заявки «Запрос журнала» от org-admin. Super-admin видит все, org-admin — только свои.
CREATE TABLE IF NOT EXISTS public.journal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  org_name text,
  created_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by_name text,
  created_by_position text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.journal_requests IS 'Заявки на добавление журнала от org-admin. payload: journal_title, journal_type, legal_basis.';
COMMENT ON COLUMN public.journal_requests.payload IS 'JSON: { journal_title, journal_type, legal_basis }';

CREATE INDEX IF NOT EXISTS idx_journal_requests_org_id ON public.journal_requests(org_id);
CREATE INDEX IF NOT EXISTS idx_journal_requests_status ON public.journal_requests(status);
CREATE INDEX IF NOT EXISTS idx_journal_requests_created_at ON public.journal_requests(created_at DESC);

ALTER TABLE public.journal_requests ENABLE ROW LEVEL SECURITY;

-- org-admin: создавать заявки только для своей организации
CREATE POLICY "Org admin can insert journal requests for own org"
  ON public.journal_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT p.organization_id FROM public.profiles p
      WHERE p.id = auth.uid() AND p.organization_id IS NOT NULL
    )
  );

-- org-admin: видеть только заявки своей организации
CREATE POLICY "Org admin can select own org journal requests"
  ON public.journal_requests
  FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT p.organization_id FROM public.profiles p
      WHERE p.id = auth.uid() AND p.organization_id IS NOT NULL
    )
  );

-- super_admin: полный доступ (SELECT, UPDATE, DELETE)
CREATE POLICY "Super admins can do all on journal requests"
  ON public.journal_requests
  FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.rbac_user_roles WHERE user_id = auth.uid() AND role = 'super_admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.rbac_user_roles WHERE user_id = auth.uid() AND role = 'super_admin')
  );
