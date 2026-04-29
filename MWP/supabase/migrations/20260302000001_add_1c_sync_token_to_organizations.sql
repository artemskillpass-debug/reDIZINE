-- Миграция 1: Добавить поля синхронизации с 1С в таблицу organizations
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS sync_token TEXT UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  ADD COLUMN IF NOT EXISTS sync_token_created_at TIMESTAMPTZ NULL;

-- Индекс для быстрого поиска организации по токену (используется в edge function sync-from-1c)
CREATE INDEX IF NOT EXISTS idx_organizations_sync_token ON public.organizations(sync_token);
