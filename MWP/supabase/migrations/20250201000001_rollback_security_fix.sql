-- ============================================
-- ОТКАТ ИЗМЕНЕНИЙ МИГРАЦИИ 20250201000000_fix_security_advisor_errors
-- ============================================
-- Эта миграция отменяет изменения безопасности и возвращает старые политики
-- ВНИМАНИЕ: Это вернёт SECURITY DEFINER функции и может создать уязвимости!
-- ============================================

-- ============================================
-- ЧАСТЬ 1: УДАЛЕНИЕ ПОЛИТИК И ТРИГГЕРА ИЗ SECURITY FIX
-- ============================================

-- Удаляем все политики, созданные миграцией security fix
DROP POLICY IF EXISTS "security_fix_users_can_read_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "security_fix_users_can_update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "security_fix_org_admin_can_read_org_profiles" ON public.profiles;
DROP POLICY IF EXISTS "security_fix_org_admin_can_update_org_profiles" ON public.profiles;
DROP POLICY IF EXISTS "security_fix_sa_can_read_created_profiles" ON public.profiles;
DROP POLICY IF EXISTS "security_fix_vendor_can_read_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "security_fix_vendor_can_update_own_profile" ON public.profiles;

-- Удаляем триггер и функцию защиты role
DROP TRIGGER IF EXISTS security_fix_prevent_role_change ON public.profiles;
DROP FUNCTION IF EXISTS public.security_fix_prevent_role_change();

-- Удаляем политику для super_admin_emails
DROP POLICY IF EXISTS "security_fix_deny_client_access" ON public.super_admin_emails;

-- ============================================
-- ЧАСТЬ 2: ВОССТАНОВЛЕНИЕ СТАРЫХ ФУНКЦИЙ С SECURITY DEFINER
-- ============================================

-- Восстанавливаем функцию get_user_organization_id() с SECURITY DEFINER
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
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
  
  RETURN user_org_id;
END;
$$;

-- Восстанавливаем функцию get_user_role() с SECURITY DEFINER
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
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
  
  RETURN user_role;
END;
$$;

-- ============================================
-- ЧАСТЬ 3: ВОССТАНОВЛЕНИЕ СТАРЫХ ПОЛИТИК ДЛЯ PROFILES
-- ============================================

DO $$
DECLARE
  table_exists boolean;
  has_role_col boolean;
  has_org_id_col boolean;
  has_created_by_col boolean;
BEGIN
  -- Проверяем существование таблицы
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
  ) INTO table_exists;

  IF NOT table_exists THEN
    RAISE NOTICE 'Таблица public.profiles не существует. Пропускаем восстановление политик.';
    RETURN;
  END IF;

  -- Проверяем наличие колонок
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
    AND column_name = 'role'
  ) INTO has_role_col;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
    AND column_name = 'organization_id'
  ) INTO has_org_id_col;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
    AND column_name = 'created_by'
  ) INTO has_created_by_col;

  -- Удаляем старые политики перед восстановлением (для идемпотентности)
  DROP POLICY IF EXISTS "users can read own profile" ON public.profiles;
  DROP POLICY IF EXISTS "users can update own profile" ON public.profiles;
  DROP POLICY IF EXISTS "org_admin can read profiles in their organization" ON public.profiles;
  DROP POLICY IF EXISTS "org_admin can update profiles in their organization" ON public.profiles;
  DROP POLICY IF EXISTS "sa read own created profiles" ON public.profiles;
  DROP POLICY IF EXISTS "update own profile" ON public.profiles;
  DROP POLICY IF EXISTS "vendor select own profile" ON public.profiles;
  DROP POLICY IF EXISTS "vendor update own profile" ON public.profiles;
  DROP POLICY IF EXISTS "super_admin can update profiles role and org" ON public.profiles;

  -- Политика 1: Пользователь может читать свой профиль
  CREATE POLICY "users can read own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

  -- Политика 2: Пользователь может обновлять свой профиль
  CREATE POLICY "users can update own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

  -- Политика 3: Org_admin может читать профили своей организации
  -- Использует функции с SECURITY DEFINER
  IF has_role_col AND has_org_id_col THEN
    CREATE POLICY "org_admin can read profiles in their organization"
    ON public.profiles
    FOR SELECT
    USING (
      get_user_role() = 'org_admin'
      AND get_user_organization_id() = public.profiles.organization_id
    );
  END IF;

  -- Политика 4: Org_admin может обновлять профили своей организации
  -- Использует функции с SECURITY DEFINER
  IF has_role_col AND has_org_id_col THEN
    CREATE POLICY "org_admin can update profiles in their organization"
    ON public.profiles
    FOR UPDATE
    USING (
      get_user_role() = 'org_admin'
      AND get_user_organization_id() = public.profiles.organization_id
    )
    WITH CHECK (
      get_user_role() = 'org_admin'
      AND get_user_organization_id() = public.profiles.organization_id
    );
  END IF;

  -- Политика 5: Super_admin может читать свой профиль и профили созданных им пользователей
  IF has_role_col AND has_created_by_col THEN
    CREATE POLICY "sa read own created profiles"
    ON public.profiles
    FOR SELECT
    USING (
      -- читать свой профиль
      id = auth.uid()
      OR
      -- читать профили созданных пользователей
      created_by = auth.uid()
    );
  END IF;

  -- Политика 6: Альтернативная политика update own profile (из 003_profiles_owner.sql)
  CREATE POLICY "update own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id);

  -- Политика 7: Vendor может читать только свой профиль
  IF has_role_col THEN
    CREATE POLICY "vendor select own profile"
    ON public.profiles
    FOR SELECT
    USING (
      get_user_role() = 'vendor'
      AND id = auth.uid()
    );
  END IF;

  -- Политика 8: Vendor может обновлять только свой профиль
  IF has_role_col THEN
    CREATE POLICY "vendor update own profile"
    ON public.profiles
    FOR UPDATE
    USING (
      get_user_role() = 'vendor'
      AND id = auth.uid()
    )
    WITH CHECK (
      get_user_role() = 'vendor'
      AND id = auth.uid()
      AND role = 'vendor'  -- Нельзя менять роль
      AND (
        NOT has_org_id_col
        OR organization_id = get_user_organization_id()  -- Нельзя менять организацию
      )
    );
  END IF;

  -- Политика 9: Super_admin может обновлять role и organization_id (из 20250125000000_add_vendor_role_and_products.sql)
  IF has_role_col AND has_org_id_col THEN
    CREATE POLICY "super_admin can update profiles role and org"
    ON public.profiles
    FOR UPDATE
    USING (
      get_user_role() = 'super_admin'
    )
    WITH CHECK (
      get_user_role() = 'super_admin'
    );
  END IF;

  RAISE NOTICE 'Старые политики для profiles восстановлены.';
END $$;

-- ============================================
-- ЧАСТЬ 4: SUPER_ADMIN_EMAILS
-- ============================================

-- Удаляем политику security fix, но RLS оставляем включенным
-- (так как до security fix миграции RLS мог быть отключен, но мы не отключаем его здесь)
-- Если нужно полностью откатить, можно добавить:
-- ALTER TABLE public.super_admin_emails DISABLE ROW LEVEL SECURITY;
-- Но это небезопасно, поэтому оставляем RLS включенным

-- ============================================
-- ФИНАЛЬНЫЕ ПРОВЕРКИ
-- ============================================

DO $$
DECLARE
  profiles_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
  ) INTO profiles_exists;

  IF profiles_exists THEN
    RAISE NOTICE 'Откат миграции безопасности выполнен.';
    RAISE NOTICE 'ВНИМАНИЕ: Восстановлены функции с SECURITY DEFINER (get_user_role, get_user_organization_id).';
    RAISE NOTICE 'Восстановлены старые политики, использующие эти функции.';
    RAISE NOTICE 'Триггер защиты role удалён.';
  END IF;
END $$;

-- Комментарии
COMMENT ON FUNCTION get_user_role() IS 'Восстановлена старая функция с SECURITY DEFINER. Может создавать уязвимости безопасности.';
COMMENT ON FUNCTION get_user_organization_id() IS 'Восстановлена старая функция с SECURITY DEFINER. Может создавать уязвимости безопасности.';



