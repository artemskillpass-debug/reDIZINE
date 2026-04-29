-- Миграция: добавление поля created_by для отслеживания владельца создания пользователя
-- и настройка RLS политик для ограничения доступа супер-админов только своими пользователями

-- 1) Добавляем поле created_by в profiles (кто создал пользователя)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS created_by uuid NULL 
  REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 2) Индекс для выборок по владельцу
CREATE INDEX IF NOT EXISTS idx_profiles_created_by ON public.profiles(created_by);

-- 3) Удаляем старые политики чтения для super_admin, если они были
DROP POLICY IF EXISTS "sa read all profiles" ON public.profiles;
DROP POLICY IF EXISTS "super_admin read all" ON public.profiles;

-- 4) Новая политика: супер-админ читает только своих созданных пользователей (и себя)
CREATE POLICY "sa read own created profiles"
ON public.profiles
FOR SELECT
USING (
  -- читать свои (чтобы видеть себя в интерфейсе)
  id = auth.uid()
  OR
  -- читать тех, кого создал текущий SA
  created_by = auth.uid()
);

-- 5) Обновление профиля: можно только свою запись
DROP POLICY IF EXISTS "update own profile" ON public.profiles;
CREATE POLICY "update own profile"
ON public.profiles
FOR UPDATE
USING (auth.uid() = id);

-- 6) Вставка профиля разрешается только через service_role (Edge Functions)
-- Явных insert-политик для обычных пользователей не даем
-- Edge Functions используют service_role, который обходит RLS

-- 7) Удаление профиля: только через service_role (Edge Functions)
-- Для обычных пользователей удаление запрещено через RLS

COMMENT ON COLUMN public.profiles.created_by IS 'ID супер-админа, который создал этого пользователя. NULL для пользователей, созданных до внедрения этой системы.';


























































































































