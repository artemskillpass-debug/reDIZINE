-- Политика profiles_super_admin_select не должна зависеть от get_user_role():
-- функция может отсутствовать в БД или вести себя иначе.
-- Проверка super_admin через отдельную SECURITY DEFINER-функцию: чтение profiles
-- внутри функции выполняется с правами владельца и не триггерит рекурсию RLS.

CREATE OR REPLACE FUNCTION public.auth_is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'super_admin'
  );
$$;

REVOKE ALL ON FUNCTION public.auth_is_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_is_super_admin() TO authenticated;

DROP POLICY IF EXISTS "profiles_super_admin_select" ON public.profiles;

CREATE POLICY "profiles_super_admin_select"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth_is_super_admin());
