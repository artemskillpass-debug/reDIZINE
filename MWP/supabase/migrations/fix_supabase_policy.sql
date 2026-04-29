-- ============================================
-- ИСПРАВЛЕНИЕ ПОЛИТИК RLS ДЛЯ ТАБЛИЦЫ profiles
-- БЕЗ РЕКУРСИИ
-- ============================================

-- ШАГ 1: Удаляем ВСЕ старые политики, которые могут вызывать рекурсию
DROP POLICY IF EXISTS "org_admin can read profiles in their organization" ON profiles;
DROP POLICY IF EXISTS "org_admin can update profiles in their organization" ON profiles;
DROP POLICY IF EXISTS "users can read own profile" ON profiles;
DROP POLICY IF EXISTS "users can update own profile" ON profiles;

-- ШАГ 2: Создаем функцию безопасности для получения organization_id пользователя
-- Эта функция НЕ вызывает рекурсию, так как использует SECURITY DEFINER
CREATE OR REPLACE FUNCTION get_user_organization_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
  user_org_id uuid;
BEGIN
  SELECT organization_id INTO user_org_id
  FROM profiles
  WHERE id = auth.uid()
  LIMIT 1;
  
  RETURN user_org_id;
END;
$$;

-- ШАГ 3: Создаем функцию для проверки роли пользователя
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
  user_role text;
BEGIN
  SELECT role INTO user_role
  FROM profiles
  WHERE id = auth.uid()
  LIMIT 1;
  
  RETURN user_role;
END;
$$;

-- ШАГ 4: Политика для чтения собственного профиля (для всех ролей)
-- Это должно быть ПЕРВЫМ, чтобы пользователь всегда мог прочитать свой профиль
CREATE POLICY "users can read own profile"
ON profiles FOR SELECT
USING (auth.uid() = id);

-- ШАГ 5: Политика для чтения профилей своей организации (для org_admin)
-- Используем функцию, чтобы избежать рекурсии
CREATE POLICY "org_admin can read profiles in their organization"
ON profiles FOR SELECT
USING (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = profiles.organization_id
);

-- ШАГ 6: Политика для обновления собственного профиля
CREATE POLICY "users can update own profile"
ON profiles FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ШАГ 7: Политика для обновления профилей своей организации (для org_admin)
CREATE POLICY "org_admin can update profiles in their organization"
ON profiles FOR UPDATE
USING (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = profiles.organization_id
)
WITH CHECK (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = profiles.organization_id
);

