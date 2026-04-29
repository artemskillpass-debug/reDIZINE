-- Таблица записей ТО огнетушителя с прямой привязкой к категории

CREATE TABLE IF NOT EXISTS public.extinguisher_service_entries (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  category_id          uuid        NOT NULL REFERENCES public.extinguisher_categories(id) ON DELETE CASCADE,
  service_date         date        NOT NULL,
  service_type         text,
  appearance           text,
  mass                 text,
  pressure_or_gas_mass text,
  chassis_state        text,
  actions_taken        text,
  responsible          text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ext_service_entries_category_id
  ON public.extinguisher_service_entries(category_id);

CREATE INDEX IF NOT EXISTS idx_ext_service_entries_org_id
  ON public.extinguisher_service_entries(org_id);

-- Триггер updated_at использует уже существующую функцию update_extinguisher_updated_at
DROP TRIGGER IF EXISTS trigger_ext_service_entries_updated_at
  ON public.extinguisher_service_entries;

CREATE TRIGGER trigger_ext_service_entries_updated_at
  BEFORE UPDATE ON public.extinguisher_service_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_extinguisher_updated_at();

-- RLS
ALTER TABLE public.extinguisher_service_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_admin extinguisher_service_entries"
ON public.extinguisher_service_entries FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = extinguisher_service_entries.org_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = extinguisher_service_entries.org_id
  )
);

CREATE POLICY "super_admin extinguisher_service_entries"
ON public.extinguisher_service_entries FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
);

COMMENT ON TABLE public.extinguisher_service_entries IS
  'Записи ТО огнетушителя — привязаны напрямую к категории и орг. Поддерживают CRUD из UI.';
