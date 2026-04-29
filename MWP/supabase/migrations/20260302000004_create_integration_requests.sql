-- Миграция 4: Таблица заявок на подключение 1С
CREATE TABLE IF NOT EXISTS public.integration_requests (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  org_name      TEXT        NOT NULL DEFAULT '',
  contact_name  TEXT        NOT NULL DEFAULT '',
  contact_phone TEXT        NOT NULL DEFAULT '',
  comment       TEXT        NULL,
  status        TEXT        NOT NULL DEFAULT 'new', -- 'new' | 'in_progress' | 'done'
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_integration_requests_org_id ON public.integration_requests(org_id);
CREATE INDEX IF NOT EXISTS idx_integration_requests_status ON public.integration_requests(status);
CREATE INDEX IF NOT EXISTS idx_integration_requests_created_at ON public.integration_requests(created_at DESC);

-- RLS
ALTER TABLE public.integration_requests ENABLE ROW LEVEL SECURITY;
-- org_admin может создавать заявки от своей организации
CREATE POLICY "org_admin_insert_integration_request"
  ON public.integration_requests
  FOR INSERT
  WITH CHECK (
    org_id IN (
      SELECT organization_id FROM public.profiles
      WHERE id = auth.uid() AND role = 'org_admin'
    )
  );

-- org_admin видит свои заявки
CREATE POLICY "org_admin_read_own_integration_requests"
  ON public.integration_requests
  FOR SELECT
  USING (
    org_id IN (
      SELECT organization_id FROM public.profiles
      WHERE id = auth.uid() AND role = 'org_admin'
    )
  );

-- super_admin видит все заявки и может обновлять статус
CREATE POLICY "super_admin_all_integration_requests"
  ON public.integration_requests
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- Service role может всё
CREATE POLICY "service_role_all_integration_requests"
  ON public.integration_requests
  FOR ALL
  USING (auth.role() = 'service_role');
