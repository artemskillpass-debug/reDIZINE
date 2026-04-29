-- Добавление полей контактной информации для продавцов (vendors)
-- Эта информация видна org-admin только если у него есть одобренный товар от этого продавца

-- Добавляем поля контактов продавца
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS responsible_person_phone text,
ADD COLUMN IF NOT EXISTS responsible_person_email text,
ADD COLUMN IF NOT EXISTS accountant_phone text,
ADD COLUMN IF NOT EXISTS accountant_email text,
ADD COLUMN IF NOT EXISTS tech_specialist_phone text,
ADD COLUMN IF NOT EXISTS tech_specialist_email text,
ADD COLUMN IF NOT EXISTS manager_phone text,
ADD COLUMN IF NOT EXISTS manager_email text,
ADD COLUMN IF NOT EXISTS office_phone text,
ADD COLUMN IF NOT EXISTS office_email text;

-- Комментарии к полям
COMMENT ON COLUMN public.organizations.responsible_person_phone IS 'Телефон ответственного лица продавца';
COMMENT ON COLUMN public.organizations.responsible_person_email IS 'Email ответственного лица продавца';
COMMENT ON COLUMN public.organizations.accountant_phone IS 'Телефон бухгалтерии продавца';
COMMENT ON COLUMN public.organizations.accountant_email IS 'Email бухгалтерии продавца';
COMMENT ON COLUMN public.organizations.tech_specialist_phone IS 'Телефон технического специалиста продавца';
COMMENT ON COLUMN public.organizations.tech_specialist_email IS 'Email технического специалиста продавца';
COMMENT ON COLUMN public.organizations.manager_phone IS 'Телефон менеджера продавца';
COMMENT ON COLUMN public.organizations.manager_email IS 'Email менеджера продавца';
COMMENT ON COLUMN public.organizations.office_phone IS 'Телефон канцелярии продавца';
COMMENT ON COLUMN public.organizations.office_email IS 'Email канцелярии продавца';

-- Политика: org-admin может просматривать контактную информацию продавца
-- только если у него есть одобренный товар от этого продавца
DROP POLICY IF EXISTS "org_admins can view vendor contacts for approved items" ON public.organizations;
CREATE POLICY "org_admins can view vendor contacts for approved items"
ON public.organizations
FOR SELECT
USING (
  -- Super admin всегда видит всё
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
  OR
  -- org-admin видит контакты продавца только если есть одобренный товар
  (
    type = 'vendor'
    AND EXISTS (
      SELECT 1 
      FROM public.profiles p
      INNER JOIN public.marketplace_requests mr ON mr.organization_id = p.organization_id
      INNER JOIN public.marketplace_items mi ON mi.id = mr.item_id
      INNER JOIN public.profiles vendor_profile ON vendor_profile.id = mi.created_by
      WHERE p.id = auth.uid()
      AND p.role = 'org_admin'
      AND mr.status = 'approved'
      AND vendor_profile.organization_id = organizations.id
    )
  )
);

