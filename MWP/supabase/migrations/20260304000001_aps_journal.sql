-- Журнал учёта технического обслуживания по АПС

-- 1) Категории (объекты/локации)
CREATE TABLE IF NOT EXISTS public.aps_categories (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title       text        NOT NULL,
  description text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_aps_categories_org_id
  ON public.aps_categories(org_id);

-- 2) Шапка журнала (поля 1-9) — одна на категорию
CREATE TABLE IF NOT EXISTS public.aps_journals (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id           uuid        NOT NULL REFERENCES public.aps_categories(id) ON DELETE CASCADE,
  org_id                uuid        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  object_name           text,
  systems_list          text,
  contract_number       text,
  annual_cost           text,
  customer_bank_details text,
  executor_bank_details text,
  responsible_person    text,
  order_number          text,
  executor_persons      text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE(category_id)
);

CREATE INDEX IF NOT EXISTS idx_aps_journals_category_id
  ON public.aps_journals(category_id);
CREATE INDEX IF NOT EXISTS idx_aps_journals_org_id
  ON public.aps_journals(org_id);

-- 3) Записи технического обслуживания
CREATE TABLE IF NOT EXISTS public.aps_entries (
  id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  category_id        uuid        NOT NULL REFERENCES public.aps_categories(id) ON DELETE CASCADE,
  work_date          date        NOT NULL,
  system_types       text,
  work_description   text,
  replaced_items     text,
  executor_signature text,
  customer_signature text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_aps_entries_category_id
  ON public.aps_entries(category_id);
CREATE INDEX IF NOT EXISTS idx_aps_entries_org_id
  ON public.aps_entries(org_id);

-- Функция updated_at
CREATE OR REPLACE FUNCTION public.update_aps_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_aps_journals_updated_at ON public.aps_journals;
CREATE TRIGGER trigger_aps_journals_updated_at
  BEFORE UPDATE ON public.aps_journals
  FOR EACH ROW EXECUTE FUNCTION public.update_aps_updated_at();

DROP TRIGGER IF EXISTS trigger_aps_entries_updated_at ON public.aps_entries;
CREATE TRIGGER trigger_aps_entries_updated_at
  BEFORE UPDATE ON public.aps_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_aps_updated_at();

-- RLS
ALTER TABLE public.aps_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aps_journals    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aps_entries     ENABLE ROW LEVEL SECURITY;

-- org_admin: только своя организация
CREATE POLICY "org_admin aps_categories"
ON public.aps_categories FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = aps_categories.org_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = aps_categories.org_id
  )
);

CREATE POLICY "org_admin aps_journals"
ON public.aps_journals FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = aps_journals.org_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = aps_journals.org_id
  )
);

CREATE POLICY "org_admin aps_entries"
ON public.aps_entries FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = aps_entries.org_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'org_admin'
      AND organization_id = aps_entries.org_id
  )
);

-- super_admin: полный доступ
CREATE POLICY "super_admin aps_categories"
ON public.aps_categories FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
);

CREATE POLICY "super_admin aps_journals"
ON public.aps_journals FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
);

CREATE POLICY "super_admin aps_entries"
ON public.aps_entries FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
);

COMMENT ON TABLE public.aps_categories IS
  'Категории журнала ТО АПС (объекты, локации). Каскадное удаление шапки и записей.';
COMMENT ON TABLE public.aps_journals IS
  'Шапка журнала ТО АПС (поля 1-9). Один журнал на категорию.';
COMMENT ON TABLE public.aps_entries IS
  'Записи результатов ТО систем автоматической пожарной сигнализации.';
