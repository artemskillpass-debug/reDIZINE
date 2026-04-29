-- Ремонт: старая версия 20260326203000 использовала EXISTS (SELECT … FROM profiles)
-- и вызывала infinite recursion. Пересоздаём политику через get_user_role().
-- Безопасно на чистой БД (DROP IF EXISTS + CREATE).

DROP POLICY IF EXISTS "profiles_super_admin_select" ON public.profiles;

CREATE POLICY "profiles_super_admin_select"
ON public.profiles
FOR SELECT
TO authenticated
USING (get_user_role() = 'super_admin');
