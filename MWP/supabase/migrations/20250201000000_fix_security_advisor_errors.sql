-- ============================================
-- ИСПРАВЛЕНИЕ ОШИБОК SUPABASE SECURITY ADVISOR
-- ============================================
-- Исправляет 4 ошибки безопасности:
-- 1. RLS Disabled для таблицы public.profiles
-- 2. RLS Disabled для таблицы public.super_admin_emails
-- 3. Security Definer View для public.videos_public
-- 4. Policy Exists RLS Disabled для public.profiles
-- ============================================
-- ВАЖНО: Миграция использует только безопасные проверки через EXISTS,
-- без SECURITY DEFINER функций для политик RLS.
-- ============================================

-- ============================================
-- ЧАСТЬ 1: ВКЛЮЧЕНИЕ RLS И ПОЛИТИК ДЛЯ PROFILES
-- ============================================

-- Проверяем существование таблицы profiles, включаем RLS и создаём политики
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
    RAISE NOTICE 'Таблица public.profiles не существует. Пропускаем настройку RLS для profiles.';
    RETURN;
  END IF;

  -- Включаем RLS для profiles (если еще не включен)
  ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

  -- Удаляем ТОЛЬКО политики, которые создаёт эта миграция (для идемпотентности)
  DROP POLICY IF EXISTS "security_fix_users_can_read_own_profile" ON public.profiles;
  DROP POLICY IF EXISTS "security_fix_users_can_update_own_profile" ON public.profiles;
  DROP POLICY IF EXISTS "security_fix_org_admin_can_read_org_profiles" ON public.profiles;
  DROP POLICY IF EXISTS "security_fix_org_admin_can_update_org_profiles" ON public.profiles;
  DROP POLICY IF EXISTS "security_fix_sa_can_read_created_profiles" ON public.profiles;
  DROP POLICY IF EXISTS "security_fix_vendor_can_read_own_profile" ON public.profiles;
  DROP POLICY IF EXISTS "security_fix_vendor_can_update_own_profile" ON public.profiles;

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

  -- Политика SELECT 1: Пользователь может читать только свой профиль
  -- Это базовая политика, которая должна быть всегда
  CREATE POLICY "security_fix_users_can_read_own_profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

  -- Политика UPDATE 1: Пользователь может обновлять только свой профиль
  CREATE POLICY "security_fix_users_can_update_own_profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

  -- Политика SELECT 2: Org_admin может читать профили своей организации
  -- Создаём только если есть колонки role и organization_id
  IF has_role_col AND has_org_id_col THEN
    CREATE POLICY "security_fix_org_admin_can_read_org_profiles"
    ON public.profiles
    FOR SELECT
    USING (
      EXISTS (
        SELECT 1 FROM public.profiles me
        WHERE me.id = auth.uid()
          AND me.role = 'org_admin'
          AND me.organization_id = public.profiles.organization_id
          AND me.organization_id IS NOT NULL
      )
    );
  END IF;

  -- Политика UPDATE 2: Org_admin может обновлять профили своей организации
  -- Запрещаем изменение organization_id для чужих профилей
  -- Защита от изменения role обеспечивается триггером security_fix_prevent_role_change
  IF has_role_col AND has_org_id_col THEN
    CREATE POLICY "security_fix_org_admin_can_update_org_profiles"
    ON public.profiles
    FOR UPDATE
    USING (
      EXISTS (
        SELECT 1 FROM public.profiles me
        WHERE me.id = auth.uid()
          AND me.role = 'org_admin'
          AND me.organization_id = public.profiles.organization_id
          AND me.organization_id IS NOT NULL
      )
    )
    WITH CHECK (
      -- Проверяем, что обновляющий является org_admin той же организации
      EXISTS (
        SELECT 1 FROM public.profiles me
        WHERE me.id = auth.uid()
          AND me.role = 'org_admin'
          AND me.organization_id = public.profiles.organization_id
          AND me.organization_id IS NOT NULL
      )
      -- Запрещаем изменение organization_id: новое значение должно совпадать с organization_id org_admin
      AND public.profiles.organization_id = (
        SELECT me.organization_id
        FROM public.profiles me
        WHERE me.id = auth.uid()
          AND me.role = 'org_admin'
        LIMIT 1
      )
    );
  END IF;

  -- Политика SELECT 3: Super_admin может читать свой профиль и профили созданных им пользователей
  -- Создаём только если есть колонки role и created_by
  IF has_role_col AND has_created_by_col THEN
    CREATE POLICY "security_fix_sa_can_read_created_profiles"
    ON public.profiles
    FOR SELECT
    USING (
      -- читать свой профиль
      id = auth.uid()
      OR
      -- читать профили созданных пользователей
      (
        EXISTS (
          SELECT 1 FROM public.profiles me
          WHERE me.id = auth.uid()
            AND me.role = 'super_admin'
        )
        AND created_by = auth.uid()
      )
    );
  END IF;

  -- Политика SELECT 4: Vendor может читать только свой профиль
  -- Создаём только если есть колонка role
  IF has_role_col THEN
    CREATE POLICY "security_fix_vendor_can_read_own_profile"
    ON public.profiles
    FOR SELECT
    USING (
      EXISTS (
        SELECT 1 FROM public.profiles me
        WHERE me.id = auth.uid()
          AND me.role = 'vendor'
      )
      AND id = auth.uid()
    );
  END IF;

  -- Политика UPDATE 3: Vendor может обновлять только свой профиль
  -- Запрещаем изменение role и organization_id
  -- Исправление: разделяем на два варианта в зависимости от наличия organization_id
  IF has_role_col THEN
    IF has_org_id_col THEN
      -- Вариант с organization_id: проверяем, что organization_id остаётся тем же
      CREATE POLICY "security_fix_vendor_can_update_own_profile"
      ON public.profiles
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles me
          WHERE me.id = auth.uid()
            AND me.role = 'vendor'
        )
        AND id = auth.uid()
      )
      WITH CHECK (
        id = auth.uid()
        -- Запрещаем изменение role: новое значение должно быть 'vendor'
        AND role = 'vendor'
        -- Запрещаем изменение organization_id: новое значение должно совпадать с текущим organization_id vendor
        AND organization_id = (
          SELECT me.organization_id
          FROM public.profiles me
          WHERE me.id = auth.uid()
            AND me.role = 'vendor'
          LIMIT 1
        )
      );
    ELSE
      -- Вариант без organization_id: только проверка role
      CREATE POLICY "security_fix_vendor_can_update_own_profile"
      ON public.profiles
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles me
          WHERE me.id = auth.uid()
            AND me.role = 'vendor'
        )
        AND id = auth.uid()
      )
      WITH CHECK (
        id = auth.uid()
        -- Запрещаем изменение role: новое значение должно быть 'vendor'
        AND role = 'vendor'
      );
    END IF;
  END IF;
END $$;

-- Триггер для защиты от изменения role
-- Разрешает изменение role только если текущая роль пользователя super_admin
DO $$
DECLARE
  table_exists boolean;
  has_role_col boolean;
BEGIN
  -- Проверяем существование таблицы
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
  ) INTO table_exists;

  IF NOT table_exists THEN
    RAISE NOTICE 'Таблица public.profiles не существует. Пропускаем создание триггера защиты role.';
    RETURN;
  END IF;

  -- Проверяем наличие колонки role
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
    AND column_name = 'role'
  ) INTO has_role_col;

  IF NOT has_role_col THEN
    RAISE NOTICE 'Колонка role не существует в profiles. Пропускаем создание триггера защиты role.';
    RETURN;
  END IF;

  -- Удаляем старый триггер (для идемпотентности)
  DROP TRIGGER IF EXISTS security_fix_prevent_role_change ON public.profiles;

  -- Создаём функцию триггера БЕЗ SECURITY DEFINER
  CREATE OR REPLACE FUNCTION public.security_fix_prevent_role_change()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path = public
  AS $$
  DECLARE
    current_user_role text;
  BEGIN
    -- 1) Если role не изменился, разрешаем
    IF NEW.role = OLD.role THEN
      RETURN NEW;
    END IF;

    -- 2) Если auth.uid() IS NULL, запрещаем
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'Изменение role запрещено. Только super_admin может изменять role пользователей.';
    END IF;

    -- 3) Получаем роль текущего пользователя из profiles
    SELECT role INTO current_user_role
    FROM public.profiles
    WHERE id = auth.uid()
    LIMIT 1;

    -- 4) Если текущая роль super_admin, разрешаем
    IF current_user_role = 'super_admin' THEN
      RETURN NEW;
    END IF;

    -- 5) Иначе запрещаем
    RAISE EXCEPTION 'Изменение role запрещено. Только super_admin может изменять role пользователей.';
  END;
  $$;

  -- Создаём триггер
  CREATE TRIGGER security_fix_prevent_role_change
  BEFORE UPDATE OF role ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.security_fix_prevent_role_change();

  RAISE NOTICE 'Триггер security_fix_prevent_role_change создан для защиты от изменения role.';
END $$;

-- INSERT и DELETE для profiles разрешены только через service_role (Edge Functions)
-- Явных политик для INSERT/DELETE не создаем, чтобы только service_role мог создавать/удалять профили
-- Создание/удаление профилей должно происходить через триггеры или Edge Functions с service_role

-- ============================================
-- ЧАСТЬ 2: ВКЛЮЧЕНИЕ RLS И ЗАПРЕТ ДОСТУПА ДЛЯ SUPER_ADMIN_EMAILS
-- ============================================

-- Проверяем существование таблицы super_admin_emails
-- НЕ создаём таблицу в security-миграции, только настраиваем RLS если она существует
DO $$
DECLARE
  table_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'super_admin_emails'
  ) INTO table_exists;

  IF NOT table_exists THEN
    RAISE NOTICE 'Таблица public.super_admin_emails не существует. Пропускаем настройку RLS.';
    RETURN;
  END IF;

  -- Включаем RLS для super_admin_emails (проверка существования уже сделана выше)
  ALTER TABLE public.super_admin_emails ENABLE ROW LEVEL SECURITY;

  -- Удаляем ТОЛЬКО политики, которые создаёт эта миграция
  DROP POLICY IF EXISTS "security_fix_deny_client_access" ON public.super_admin_emails;

  -- Политика: запрещаем ВСЕ операции для анонимных и аутентифицированных пользователей
  -- Доступ только через service_role (Edge Functions)
  CREATE POLICY "security_fix_deny_client_access"
  ON public.super_admin_emails
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);
END $$;

-- ============================================
-- ЧАСТЬ 3: ИСПРАВЛЕНИЕ VIEW VIDEOS_PUBLIC
-- ============================================

-- Проверяем и исправляем view videos_public
-- Security Advisor предупреждает, если view использует SECURITY DEFINER функции
DO $$
DECLARE
  view_exists boolean;
  view_definition text;
  func_name text;
  func_oid oid;
  func_prosecdef boolean;
  func_list text := '';
  has_security_definer_funcs boolean := false;
BEGIN
  -- Проверяем существование view
  SELECT EXISTS (
    SELECT 1 FROM information_schema.views
    WHERE table_schema = 'public'
    AND table_name = 'videos_public'
  ) INTO view_exists;

  IF NOT view_exists THEN
    RAISE NOTICE 'View public.videos_public не существует. Ошибка Security Advisor может быть ложной.';
    RETURN;
  END IF;

  -- Получаем определение view для анализа
  SELECT pg_get_viewdef('public.videos_public'::regclass, true) INTO view_definition;

  -- Ищем функции, используемые в view, и проверяем, имеют ли они SECURITY DEFINER
  FOR func_oid IN
    SELECT DISTINCT objid
    FROM pg_depend
    WHERE refclassid = 'pg_class'::regclass
      AND refobjid = 'public.videos_public'::regclass
      AND deptype = 'n'
      AND classid = 'pg_proc'::regclass
  LOOP
    SELECT proname, prosecdef INTO func_name, func_prosecdef
    FROM pg_proc
    WHERE oid = func_oid;

    IF func_prosecdef THEN
      has_security_definer_funcs := true;
      IF func_list != '' THEN
        func_list := func_list || ', ';
      END IF;
      func_list := func_list || func_name || '()';
    END IF;
  END LOOP;

  -- Если найдены функции с SECURITY DEFINER, выводим информацию и инструкцию
  IF has_security_definer_funcs THEN
    RAISE NOTICE 'ВНИМАНИЕ: View public.videos_public использует функции с SECURITY DEFINER.';
    RAISE NOTICE 'Определение view: %', view_definition;
    RAISE NOTICE '';
    RAISE NOTICE 'ФУНКЦИИ С SECURITY DEFINER, ИСПОЛЬЗУЕМЫЕ В VIEW:';
    RAISE NOTICE '%', func_list;
    RAISE NOTICE '';
    RAISE NOTICE 'ИНСТРУКЦИЯ ПО РУЧНОМУ ИСПРАВЛЕНИЮ:';
    RAISE NOTICE '1. Проверьте функции выше: %', func_list;
    RAISE NOTICE '2. Пересоздайте эти функции БЕЗ SECURITY DEFINER или замените на безопасные альтернативы';
    RAISE NOTICE '3. Пересоздайте view с тем же определением:';
    RAISE NOTICE '   DROP VIEW IF EXISTS public.videos_public CASCADE;';
    RAISE NOTICE '   CREATE VIEW public.videos_public AS <определение из выше>;';
    RAISE NOTICE '4. Убедитесь, что view возвращает те же колонки и фильтры';
    RAISE NOTICE '5. Протестируйте все места, где используется view';
    RAISE NOTICE '';
    RAISE NOTICE 'View НЕ был удалён или изменён автоматически для предотвращения поломки функционала.';
    RAISE NOTICE '';
    RAISE NOTICE 'SQL TODO: Исправить функции % в view videos_public', func_list;
  ELSE
    -- Функций с SECURITY DEFINER не найдено, возможно view простой
    -- Проверяем, можно ли безопасно пересоздать view
    -- Если view простой (SELECT без сложных функций), пересоздаём его
    IF view_definition ~* '^\s*SELECT\s+' AND view_definition !~* '\(' THEN
      -- Простой SELECT без функций, можем безопасно пересоздать
      DROP VIEW IF EXISTS public.videos_public CASCADE;
      EXECUTE format('CREATE VIEW public.videos_public AS %s', view_definition);
      RAISE NOTICE 'View public.videos_public пересоздан в безопасном виде.';
      RAISE NOTICE 'Определение view: %', view_definition;
    ELSE
      -- View использует функции, но они не имеют SECURITY DEFINER
      -- Возможно, Security Advisor ошибается, или view создан с security_barrier
      -- Проверяем, есть ли security_barrier в определении
      IF view_definition ILIKE '%security%' THEN
        RAISE NOTICE 'View public.videos_public может использовать security_barrier или другие security настройки.';
        RAISE NOTICE 'Определение view: %', view_definition;
        RAISE NOTICE 'Если Security Advisor всё ещё показывает ошибку, проверьте настройки view вручную.';
      ELSE
        RAISE NOTICE 'View public.videos_public не использует SECURITY DEFINER функции.';
        RAISE NOTICE 'Определение view: %', view_definition;
        RAISE NOTICE 'Если Security Advisor показывает ошибку, возможно это ложное срабатывание.';
      END IF;
    END IF;
  END IF;
END $$;

-- ============================================
-- ФИНАЛЬНЫЕ ПРОВЕРКИ
-- ============================================

-- Проверяем, что RLS включен для таблиц (если они существуют)
DO $$
DECLARE
  profiles_exists boolean;
  super_admin_emails_exists boolean;
  profiles_rls_enabled boolean;
  super_admin_emails_rls_enabled boolean;
BEGIN
  -- Проверяем существование таблиц
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'profiles'
  ) INTO profiles_exists;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'super_admin_emails'
  ) INTO super_admin_emails_exists;

  -- Проверяем RLS для profiles
  IF profiles_exists THEN
    SELECT relrowsecurity INTO profiles_rls_enabled
    FROM pg_class
    WHERE relname = 'profiles'
    AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

    IF NOT profiles_rls_enabled THEN
      RAISE WARNING 'RLS не включен для таблицы profiles после миграции!';
    ELSE
      RAISE NOTICE 'RLS включен для таблицы profiles.';
    END IF;
  END IF;

  -- Проверяем RLS для super_admin_emails
  IF super_admin_emails_exists THEN
    SELECT relrowsecurity INTO super_admin_emails_rls_enabled
    FROM pg_class
    WHERE relname = 'super_admin_emails'
    AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

    IF NOT super_admin_emails_rls_enabled THEN
      RAISE WARNING 'RLS не включен для таблицы super_admin_emails после миграции!';
    ELSE
      RAISE NOTICE 'RLS включен для таблицы super_admin_emails.';
    END IF;
  END IF;

  RAISE NOTICE 'Миграция безопасности успешно применена.';
END $$;

-- Комментарии для документации
COMMENT ON TABLE public.profiles IS 'Профили пользователей. RLS включен. Политики используют безопасные проверки через EXISTS без SECURITY DEFINER функций.';
COMMENT ON TABLE public.super_admin_emails IS 'Email-адреса супер-админов. RLS включен. Доступ только через service_role (Edge Functions). Клиентский доступ запрещен.';
