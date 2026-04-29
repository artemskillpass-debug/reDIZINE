-- Super_admin: чтение всех профилей (списки пользователей, org_admin в CompaniesClients и т.д.)
-- Ранее действовала только политика «sa read own created profiles» (себя + created_by = uid),
-- из-за чего SELECT org_admin возвращал пустой набор.
--
-- ВАЖНО: нельзя писать EXISTS (SELECT ... FROM profiles ...) в USING — это снова включает RLS
-- на profiles и даёт «infinite recursion detected in policy for relation profiles».
-- Используем get_user_role() (SECURITY DEFINER), как в остальных политиках проекта.

DROP POLICY IF EXISTS "profiles_super_admin_select" ON public.profiles;

CREATE POLICY "profiles_super_admin_select"
ON public.profiles
FOR SELECT
TO authenticated
USING (get_user_role() = 'super_admin');
