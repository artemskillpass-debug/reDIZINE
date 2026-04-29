-- Профиль клиентской организации: тип, форма собственности, география, численность
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS org_kind text,
  ADD COLUMN IF NOT EXISTS ownership_form text,
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS employee_count integer;

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_org_kind_check;

ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_org_kind_check
  CHECK (org_kind IS NULL OR org_kind IN ('state', 'private', 'ngo'));

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_employee_count_check;

ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_employee_count_check
  CHECK (employee_count IS NULL OR employee_count >= 0);

COMMENT ON COLUMN public.organizations.org_kind IS 'Тип организации: state — государственная, private — частная, ngo — НКО';
COMMENT ON COLUMN public.organizations.ownership_form IS 'Форма собственности (ГУ, КГУ, АО, ТОО и т.д.)';
COMMENT ON COLUMN public.organizations.region IS 'Регион / область / город (фильтрация и отчёты)';
COMMENT ON COLUMN public.organizations.employee_count IS 'Количество сотрудников (масштаб организации)';
