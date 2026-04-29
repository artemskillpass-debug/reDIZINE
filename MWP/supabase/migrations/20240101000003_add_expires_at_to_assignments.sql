-- Добавление поля expires_at в таблицу assignments для временных назначений

-- Добавляем поле expires_at (может быть NULL для бессрочных назначений)
ALTER TABLE public.assignments 
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- Создаем индекс для быстрого поиска по expires_at
CREATE INDEX IF NOT EXISTS idx_assignments_expires_at ON public.assignments(expires_at);

-- Функция для проверки, активен ли доступ (не истек ли срок)
-- Можно использовать в представлениях или запросах
CREATE OR REPLACE FUNCTION public.is_assignment_active(assignment_expires_at TIMESTAMPTZ)
RETURNS BOOLEAN AS $$
BEGIN
  -- Если expires_at NULL, доступ бессрочный
  IF assignment_expires_at IS NULL THEN
    RETURN TRUE;
  END IF;
  -- Иначе проверяем, не истек ли срок
  RETURN assignment_expires_at > NOW();
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Комментарий к полю
COMMENT ON COLUMN public.assignments.expires_at IS 'Дата и время истечения доступа к курсу. NULL означает бессрочный доступ.';

