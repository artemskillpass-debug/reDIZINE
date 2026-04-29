-- =============================================================================
-- ДИАГНОСТИКА (реальная схема проекта):
-- =============================================================================
-- 1) Где хранится принадлежность к организации: public.profiles
--    Колонка org:  profiles.organization_id  (FK -> public.organizations.id)
--    Колонка user: profiles.id  (= auth.uid())
-- 2) Где хранится роль org-admin: public.profiles.role
--    Значения: 'org_admin', 'admin', 'owner', 'super_admin' (админы организации)
-- 3) Таблица организаций: public.organizations
-- 4) Фронт org-admin журналов: src/hooks/useBriefingJournalEntriesForOrg.ts
--    Сейчас запрос делает .eq('org_id', orgId) — после этой миграции фильтр
--    по org_id на фронте нужно УБРАТЬ; RLS сама вернёт только записи сотрудников
--    организации текущего админа.
-- =============================================================================
-- Политика: НЕ используем briefing_journal_entries.org_id.
-- Связь: текущий пользователь (profiles me) — админ в org X;
--        запись принадлежит employee_id; сотрудник (profiles emp) в той же org X.
-- =============================================================================

-- Включаем RLS, если ещё не включён
ALTER TABLE public.briefing_journal_entries ENABLE ROW LEVEL SECURITY;

-- Удаляем старые политики org-admin (если были привязаны к org_id в таблице)
DROP POLICY IF EXISTS "org_admins read org briefing entries" ON public.briefing_journal_entries;
DROP POLICY IF EXISTS "Org admins can read employees briefing entries" ON public.briefing_journal_entries;

-- Новая политика SELECT: org-admin видит записи всех сотрудников своей организации
-- (связь только через profiles: me = текущий пользователь-админ, emp = сотрудник по employee_id)
CREATE POLICY "Org admins can read employees briefing entries"
  ON public.briefing_journal_entries
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles me
      JOIN public.profiles emp ON emp.organization_id = me.organization_id
      WHERE me.id = auth.uid()
        AND me.role IN ('org_admin', 'admin', 'owner', 'super_admin')
        AND me.organization_id IS NOT NULL
        AND emp.id = briefing_journal_entries.employee_id
    )
  );

-- =============================================================================
-- ПРОВЕРКА (выполнить вручную в Supabase SQL Editor под ролью org_admin):
-- =============================================================================

-- 1) Общее количество записей в таблице (под service_role или без RLS):
-- SELECT count(*) AS total_briefing_entries FROM public.briefing_journal_entries;

-- 2) Записи, доступные текущему пользователю (RLS применится; подставь auth.uid() при ручной проверке):
-- SELECT id, employee_id, employee_fio, briefing_type, briefing_date, status
-- FROM public.briefing_journal_entries
-- ORDER BY briefing_date DESC
-- LIMIT 10;

-- =============================================================================
-- ВАЖНО ДЛЯ ФРОНТА (src/hooks/useBriefingJournalEntriesForOrg.ts):
-- Для org-admin НЕ фильтровать по .eq('org_id', orgId) — иначе при пустом/null org_id
-- в записях выборка будет пустой. Запрос только по .eq('briefing_type', journalId)
-- и опционально по фильтрам; RLS сама вернёт только записи сотрудников организации.
-- =============================================================================
