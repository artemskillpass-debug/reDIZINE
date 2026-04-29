-- Политика: org_admin и сотрудники могут видеть базовую публичную информацию
-- о вендорских организациях при просмотре маркетплейса.
-- Чувствительные контакты по отделам (responsible_person_*, accountant_*, etc.)
-- по-прежнему защищены на уровне приложения (loadVendorInfo требует одобренную заявку).

DROP POLICY IF EXISTS "org_admin view vendor orgs for marketplace" ON public.organizations;

CREATE POLICY "org_admin view vendor orgs for marketplace"
ON public.organizations
FOR SELECT
USING (
  type = 'vendor'
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role IN ('org_admin', 'employee', 'org_user')
  )
);
