-- Миграция 3: Таблица логов синхронизации с 1С
CREATE TABLE IF NOT EXISTS public.sync_log (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  synced_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  records_total    INT         NOT NULL DEFAULT 0,
  records_created  INT         NOT NULL DEFAULT 0,
  records_updated  INT         NOT NULL DEFAULT 0,
  records_deactivated INT      NOT NULL DEFAULT 0,
  status           TEXT        NOT NULL DEFAULT 'success', -- 'success' | 'error'
  error_msg        TEXT        NULL
);

CREATE INDEX IF NOT EXISTS idx_sync_log_org_id ON public.sync_log(org_id);
CREATE INDEX IF NOT EXISTS idx_sync_log_synced_at ON public.sync_log(synced_at DESC);

-- RLS: org_admin видит только логи своей организации
ALTER TABLE public.sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_admin_read_own_sync_log"
  ON public.sync_log
  FOR SELECT
  USING (
    org_id IN (
      SELECT organization_id FROM public.profiles
      WHERE id = auth.uid() AND role = 'org_admin'
    )
  );

-- Service role может всё (edge functions используют service role key)
CREATE POLICY "service_role_all_sync_log"
  ON public.sync_log
  FOR ALL
  USING (auth.role() = 'service_role');
