-- Миграция: создание таблицы check_ups для хранения информации о курсах организации
-- org-admin может заполнять подробную информацию о курсах: какие нужно пройти, приоритеты, сроки и т.д.

-- 1) Создаем таблицу check_ups
CREATE TABLE IF NOT EXISTS public.check_ups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  required boolean NOT NULL DEFAULT false,
  priority text CHECK (priority IN ('high', 'medium', 'low')) DEFAULT 'medium',
  deadline timestamp with time zone NULL,
  notes text NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  UNIQUE(organization_id, course_id)
);

-- 2) Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_check_ups_organization_id ON public.check_ups(organization_id);
CREATE INDEX IF NOT EXISTS idx_check_ups_course_id ON public.check_ups(course_id);
CREATE INDEX IF NOT EXISTS idx_check_ups_required ON public.check_ups(required);
CREATE INDEX IF NOT EXISTS idx_check_ups_priority ON public.check_ups(priority);

-- 3) Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION public.update_check_ups_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4) Триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS trigger_update_check_ups_updated_at ON public.check_ups;
CREATE TRIGGER trigger_update_check_ups_updated_at
  BEFORE UPDATE ON public.check_ups
  FOR EACH ROW
  EXECUTE FUNCTION public.update_check_ups_updated_at();

-- 5) Включаем RLS
ALTER TABLE public.check_ups ENABLE ROW LEVEL SECURITY;

-- 6) Политики RLS для check_ups

-- org-admin может читать check_ups своей организации
CREATE POLICY "org_admins read own organization check_ups"
ON public.check_ups
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = check_ups.organization_id
  )
);

-- org-admin может создавать check_ups для своей организации
CREATE POLICY "org_admins insert own organization check_ups"
ON public.check_ups
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = check_ups.organization_id
  )
  AND created_by = auth.uid()
);

-- org-admin может обновлять check_ups своей организации
CREATE POLICY "org_admins update own organization check_ups"
ON public.check_ups
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = check_ups.organization_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = check_ups.organization_id
  )
);

-- org-admin может удалять check_ups своей организации
CREATE POLICY "org_admins delete own organization check_ups"
ON public.check_ups
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
    AND p.organization_id = check_ups.organization_id
  )
);

-- super_admin может читать все check_ups
CREATE POLICY "super_admins read all check_ups"
ON public.check_ups
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- super_admin может создавать check_ups
CREATE POLICY "super_admins insert check_ups"
ON public.check_ups
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
  AND created_by = auth.uid()
);

-- super_admin может обновлять все check_ups
CREATE POLICY "super_admins update check_ups"
ON public.check_ups
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- super_admin может удалять все check_ups
CREATE POLICY "super_admins delete check_ups"
ON public.check_ups
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- Комментарии к таблице и колонкам
COMMENT ON TABLE public.check_ups IS 'Информация о курсах организации: обязательные курсы, приоритеты, сроки, примечания';
COMMENT ON COLUMN public.check_ups.organization_id IS 'ID организации';
COMMENT ON COLUMN public.check_ups.course_id IS 'ID курса';
COMMENT ON COLUMN public.check_ups.required IS 'Обязательный ли курс для прохождения';
COMMENT ON COLUMN public.check_ups.priority IS 'Приоритет курса: high, medium, low';
COMMENT ON COLUMN public.check_ups.deadline IS 'Срок выполнения курса';
COMMENT ON COLUMN public.check_ups.notes IS 'Примечания и дополнительная информация о курсе';
COMMENT ON COLUMN public.check_ups.created_by IS 'ID пользователя, создавшего запись';

