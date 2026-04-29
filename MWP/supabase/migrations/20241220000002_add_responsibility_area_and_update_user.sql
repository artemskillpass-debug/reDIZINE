-- Миграция: добавление поля области ответственности для org-admin и политик для обновления пользователей

-- 1) Добавляем поле responsibility_area в таблицу profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS responsibility_area text NULL;

-- 2) Индекс для быстрого поиска по области ответственности
CREATE INDEX IF NOT EXISTS idx_profiles_responsibility_area ON public.profiles(responsibility_area) WHERE responsibility_area IS NOT NULL;

-- 3) Обновляем политики для profiles: org_admin может обновлять пользователей из своей организации
-- ВАЖНО: не удаляем политику для super_admin, добавляем только для org_admin

-- Политика: org_admin может обновлять пользователей из своей организации
DROP POLICY IF EXISTS "org_admin_update_organization_users" ON public.profiles;
CREATE POLICY "org_admin_update_organization_users"
ON public.profiles
FOR UPDATE
USING (
  -- Можно обновлять себя
  id = auth.uid()
  OR
  -- Можно обновлять пользователей из своей организации (employee и org_admin)
  public.is_org_admin_same_org(id)
)
WITH CHECK (
  -- Можно обновлять себя
  id = auth.uid()
  OR
  -- Можно обновлять пользователей из своей организации (employee и org_admin)
  public.is_org_admin_same_org(id)
);

-- 4) Комментарии
COMMENT ON COLUMN public.profiles.responsibility_area IS 'Область ответственности для org-admin (например, "Бухгалтер", "HR" и т.д.)';

