-- =============================================================================
-- Org-admin: доступ к записям инструктажей сотрудников организации через
-- членство (org_members или profiles), БЕЗ использования org_id в таблице записей.
-- Существующие политики для сотрудников (employee_id = auth.uid()) НЕ ТРОГАЕМ.
-- =============================================================================

DO $$
DECLARE
  has_org_members boolean;
  has_profiles boolean;
  om_user_col text;
  om_org_col text;
  om_role_col text;
  pf_org_col text;
  pf_role_col text;
BEGIN
  -- Проверяем существование таблиц
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'org_members'
  ) INTO has_org_members;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) INTO has_profiles;

  IF NOT has_org_members AND NOT has_profiles THEN
    RAISE EXCEPTION 'Миграция: не найдена ни org_members, ни profiles. Укажите вручную таблицу членства (org_members с user_id/member_id, org_id, role или profiles с organization_id/org_id и role).';
  END IF;

  -- Включаем RLS на briefing_journal_entries, если ещё не включён
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE relname = 'briefing_journal_entries' AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) THEN
    ALTER TABLE public.briefing_journal_entries ENABLE ROW LEVEL SECURITY;
  END IF;

  -- Удаляем старую политику org-admin (та, что опиралась на org_id в таблице)
  DROP POLICY IF EXISTS "org_admins read org briefing entries" ON public.briefing_journal_entries;

  -- Вариант A: org_members (только если есть ВСЕ колонки: user_id/member_id, org_id/organization_id, role)
  IF has_org_members THEN
    SELECT column_name INTO om_user_col
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'org_members'
      AND column_name IN ('user_id', 'member_id')
    ORDER BY CASE column_name WHEN 'user_id' THEN 1 WHEN 'member_id' THEN 2 END
    LIMIT 1;

    SELECT column_name INTO om_org_col
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'org_members'
      AND column_name IN ('org_id', 'organization_id')
    LIMIT 1;

    SELECT column_name INTO om_role_col
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'org_members'
      AND column_name = 'role'
    LIMIT 1;

    -- Если в org_members нет role (или других колонок) — переходим к profiles
    IF om_user_col IS NOT NULL AND om_org_col IS NOT NULL AND om_role_col IS NOT NULL THEN
      EXECUTE format(
      $pol$
      CREATE POLICY "Org admins can read employees briefing entries"
      ON public.briefing_journal_entries
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.org_members admin_om
          WHERE admin_om.%I = auth.uid()
            AND admin_om.%I IN ('org_admin', 'admin', 'owner', 'super_admin')
            AND admin_om.%I IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.org_members emp_om
              WHERE emp_om.%I = briefing_journal_entries.employee_id
                AND emp_om.%I = admin_om.%I
            )
        )
      )
      $pol$,
      om_user_col, om_role_col, om_org_col,
      om_user_col, om_org_col, om_org_col
    );
      RAISE NOTICE 'Политика создана на основе public.org_members (колонки: %, %, %).', om_user_col, om_org_col, om_role_col;
      RETURN;
    END IF;
    -- В org_members нет role или других колонок — используем profiles
  END IF;

  -- Вариант B: profiles (organization_id или org_id, role)
  IF has_profiles THEN
    SELECT column_name INTO pf_org_col
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles'
      AND column_name IN ('org_id', 'organization_id')
    LIMIT 1;
    IF pf_org_col IS NULL THEN
      RAISE EXCEPTION 'Миграция: в profiles не найдена колонка org_id или organization_id. Укажите вручную таблицу членства.';
    END IF;

    SELECT column_name INTO pf_role_col
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles'
      AND column_name = 'role'
    LIMIT 1;
    IF pf_role_col IS NULL THEN
      RAISE EXCEPTION 'Миграция: в profiles не найдена колонка role. Невозможно определить админов. Укажите вручную источник роли.';
    END IF;

    EXECUTE format(
      $pol$
      CREATE POLICY "Org admins can read employees briefing entries"
      ON public.briefing_journal_entries
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles me
          WHERE me.id = auth.uid()
            AND me.%I IN ('org_admin', 'admin', 'owner', 'super_admin')
            AND me.%I IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.profiles emp
              WHERE emp.id = briefing_journal_entries.employee_id
                AND emp.%I = me.%I
            )
        )
      )
      $pol$,
      pf_role_col, pf_org_col,
      pf_org_col, pf_org_col
    );
    RAISE NOTICE 'Политика создана на основе public.profiles (колонки: %, %).', pf_org_col, pf_role_col;
    RETURN;
  END IF;

  RAISE EXCEPTION 'Миграция: не удалось создать политику (ни org_members, ни profiles не подошли).';
END $$;

-- =============================================================================
-- Ручные проверки (можно выполнить в Supabase SQL Editor)
-- =============================================================================

-- 1) Количество записей в briefing_journal_entries (без учёта RLS — от имени postgres/service_role)
-- SELECT count(*) AS total_briefing_entries FROM public.briefing_journal_entries;

-- 2) Пример join «админ → сотрудники организации → записи» (только структура, без секретов)
--    Выполнять под ролью с RLS (anon/authenticated), чтобы убедиться, что политика пропускает только свои данные.
-- Для org_admin (подставь свой user_id и organization_id):
/*
SELECT
  b.id,
  b.employee_id,
  b.employee_fio,
  b.briefing_type,
  b.briefing_date,
  b.status
FROM public.briefing_journal_entries b
WHERE EXISTS (
  SELECT 1 FROM public.profiles me
  WHERE me.id = auth.uid()
    AND me.role IN ('org_admin','admin','owner','super_admin')
    AND me.organization_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles emp
      WHERE emp.id = b.employee_id AND emp.organization_id = me.organization_id
    )
)
ORDER BY b.briefing_date DESC
LIMIT 10;
*/

-- =============================================================================
-- НАПОМИНАНИЕ ДЛЯ ФРОНТА
-- =============================================================================
-- Для org-admin НЕ фильтровать по employee_id = auth.uid().
-- Нужно выбирать записи по сотрудникам организации: запрос по org_id через
-- membership (например, все employee_id из profiles где organization_id = org
-- текущего админа), либо один запрос к briefing_journal_entries без фильтра
-- по employee_id — RLS сам вернёт только записи сотрудников своей организации.
-- =============================================================================
