-- Супер-админ: создание и обновление организаций (клиенты/справочники в /sa).
-- Ранее была только политика SELECT ("super_admin read all organizations"), из-за чего
-- INSERT/UPDATE из приложения под ролью super_admin могли не проходить при включённом RLS.

DROP POLICY IF EXISTS "super_admin insert organizations" ON public.organizations;
CREATE POLICY "super_admin insert organizations"
ON public.organizations
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

DROP POLICY IF EXISTS "super_admin update organizations" ON public.organizations;
CREATE POLICY "super_admin update organizations"
ON public.organizations
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);
