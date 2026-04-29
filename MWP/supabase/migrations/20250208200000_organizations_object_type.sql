-- Тип объекта организации для чек-листа (влияет на перечень рекомендуемых журналов).

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS object_type text NULL,
  ADD COLUMN IF NOT EXISTS object_type_updated_at timestamptz NULL DEFAULT now();

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_object_type_check;

ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_object_type_check
  CHECK (object_type IS NULL OR object_type IN (
    'education',
    'healthcare',
    'mass_people',
    'warehouse_trade',
    'production',
    'office'
  ));

COMMENT ON COLUMN public.organizations.object_type IS 'Тип объекта: education, healthcare, mass_people, warehouse_trade, production, office';
COMMENT ON COLUMN public.organizations.object_type_updated_at IS 'Время последнего обновления типа объекта';
