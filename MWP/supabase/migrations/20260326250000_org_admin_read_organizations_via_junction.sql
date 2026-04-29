-- org_admin видит организации не только по profiles.organization_id, но и по связям
-- в org_admin_organizations. Иначе PostgREST embed organizations(*) из junction
-- возвращает null для «чужой» организации — в профиле org/profile не появляется вторая компания.

DROP POLICY IF EXISTS "org_admin read organizations linked in org_admin_organizations" ON public.organizations;

CREATE POLICY "org_admin read organizations linked in org_admin_organizations"
ON public.organizations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.org_admin_organizations oao
    WHERE oao.organization_id = organizations.id
      AND oao.user_id = auth.uid()
  )
);

COMMENT ON POLICY "org_admin read organizations linked in org_admin_organizations" ON public.organizations IS
  'Мульти-орг: org_admin читает строки organizations, к которым привязан через org_admin_organizations.';
