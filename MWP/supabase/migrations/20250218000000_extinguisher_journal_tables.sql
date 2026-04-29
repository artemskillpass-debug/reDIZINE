-- Журнал огнетушителей: категории, паспорта и записи ТО

-- 1) Категории огнетушителей (локации, этажи и т.п.)
CREATE TABLE IF NOT EXISTS public.extinguisher_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_extinguisher_categories_org_id ON public.extinguisher_categories(org_id);

-- 2) Паспорт огнетушителя (поля 1-8) — один на категорию
CREATE TABLE IF NOT EXISTS public.extinguisher_passports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.extinguisher_categories(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  number text,
  date_commissioning date,
  location text,
  type_brand text,
  manufacturer text,
  factory_number text,
  date_manufacture date,
  otv_brand text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(category_id)
);

CREATE INDEX IF NOT EXISTS idx_extinguisher_passports_category_id ON public.extinguisher_passports(category_id);
CREATE INDEX IF NOT EXISTS idx_extinguisher_passports_org_id ON public.extinguisher_passports(org_id);

-- 3) Записи технического обслуживания (строки таблицы)
CREATE TABLE IF NOT EXISTS public.extinguisher_service_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_id uuid NOT NULL REFERENCES public.extinguisher_passports(id) ON DELETE CASCADE,
  date_and_type text,
  appearance text,
  total_mass text,
  pressure_or_gas_mass text,
  mobility_state text,
  measures_taken text,
  responsible_person text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_extinguisher_service_records_passport_id ON public.extinguisher_service_records(passport_id);

-- Триггер updated_at
CREATE OR REPLACE FUNCTION public.update_extinguisher_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_extinguisher_passports_updated_at ON public.extinguisher_passports;
CREATE TRIGGER trigger_extinguisher_passports_updated_at
  BEFORE UPDATE ON public.extinguisher_passports
  FOR EACH ROW EXECUTE FUNCTION public.update_extinguisher_updated_at();

DROP TRIGGER IF EXISTS trigger_extinguisher_service_records_updated_at ON public.extinguisher_service_records;
CREATE TRIGGER trigger_extinguisher_service_records_updated_at
  BEFORE UPDATE ON public.extinguisher_service_records
  FOR EACH ROW EXECUTE FUNCTION public.update_extinguisher_updated_at();

-- RLS
ALTER TABLE public.extinguisher_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extinguisher_passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extinguisher_service_records ENABLE ROW LEVEL SECURITY;

-- org_admin: только свои org
CREATE POLICY "org_admin extinguisher_categories"
ON public.extinguisher_categories FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'org_admin' AND organization_id = extinguisher_categories.org_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'org_admin' AND organization_id = extinguisher_categories.org_id
  )
);

CREATE POLICY "org_admin extinguisher_passports"
ON public.extinguisher_passports FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'org_admin' AND organization_id = extinguisher_passports.org_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'org_admin' AND organization_id = extinguisher_passports.org_id
  )
);

CREATE POLICY "org_admin extinguisher_service_records"
ON public.extinguisher_service_records FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.extinguisher_passports ep
    JOIN public.profiles p ON p.organization_id = ep.org_id AND p.id = auth.uid() AND p.role = 'org_admin'
    WHERE ep.id = extinguisher_service_records.passport_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.extinguisher_passports ep
    JOIN public.profiles p ON p.organization_id = ep.org_id AND p.id = auth.uid() AND p.role = 'org_admin'
    WHERE ep.id = extinguisher_service_records.passport_id
  )
);

-- super_admin: полный доступ
CREATE POLICY "super_admin extinguisher_categories"
ON public.extinguisher_categories FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
);

CREATE POLICY "super_admin extinguisher_passports"
ON public.extinguisher_passports FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
);

CREATE POLICY "super_admin extinguisher_service_records"
ON public.extinguisher_service_records FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
);

COMMENT ON TABLE public.extinguisher_categories IS 'Категории огнетушителей (локации, этажи). При удалении категории каскадно удаляются паспорт и записи ТО.';
COMMENT ON TABLE public.extinguisher_passports IS 'Паспорт огнетушителя (поля 1-8). Один паспорт на категорию.';
COMMENT ON TABLE public.extinguisher_service_records IS 'Записи технического обслуживания огнетушителя (строки таблицы ТО).';
