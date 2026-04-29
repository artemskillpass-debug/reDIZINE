-- Миграция 2: Добавить поля интеграции с 1С в таблицу profiles
-- Существующие поля НЕ удаляются и НЕ изменяются
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS external_1c_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS sync_source TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- Уникальность external_1c_id в рамках одной организации
-- (один и тот же uid из 1С может теоретически появиться в разных орг, но не в одной)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_external_1c_id_org
  ON public.profiles(external_1c_id, organization_id)
  WHERE external_1c_id IS NOT NULL;

-- Индекс для фильтрации активных сотрудников
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);
