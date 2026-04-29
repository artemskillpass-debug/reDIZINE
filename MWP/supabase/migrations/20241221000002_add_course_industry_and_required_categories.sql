-- Миграция: добавление отрасли для курсов и обязательных категорий для отраслей

-- 1) Добавляем поле industry в таблицу courses
ALTER TABLE public.courses 
ADD COLUMN IF NOT EXISTS industry text NULL;

-- 2) Создаём таблицу для связи отраслей с обязательными категориями курсов
-- industry = NULL означает "для всех отраслей"
CREATE TABLE IF NOT EXISTS public.industry_required_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  industry text NULL, -- NULL = для всех отраслей
  required_category text NOT NULL,
  priority text CHECK (priority IN ('high', 'medium', 'low')) DEFAULT 'high',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
  -- UNIQUE ограничение будет создано позже через индекс
);

-- Если таблица уже существует с NOT NULL, изменяем колонку
ALTER TABLE public.industry_required_categories 
ALTER COLUMN industry DROP NOT NULL;

-- 3) Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_industry_required_categories_industry ON public.industry_required_categories(industry);
CREATE INDEX IF NOT EXISTS idx_industry_required_categories_category ON public.industry_required_categories(required_category);
CREATE INDEX IF NOT EXISTS idx_courses_industry ON public.courses(industry);

-- Уникальный индекс для (industry, required_category) с учетом NULL
-- В PostgreSQL UNIQUE с NULL работает так: каждый NULL уникален, поэтому для NULL-категорий 
-- нужно использовать частичный индекс или проверку на уровне приложения
CREATE UNIQUE INDEX IF NOT EXISTS idx_industry_required_categories_unique 
ON public.industry_required_categories (industry, required_category)
WHERE industry IS NOT NULL;

-- Для универсальных категорий (industry IS NULL) создаем отдельный уникальный индекс
CREATE UNIQUE INDEX IF NOT EXISTS idx_industry_required_categories_universal_unique
ON public.industry_required_categories (required_category)
WHERE industry IS NULL;

-- 4) Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION public.update_industry_required_categories_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5) Триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS trigger_update_industry_required_categories_updated_at ON public.industry_required_categories;
CREATE TRIGGER trigger_update_industry_required_categories_updated_at
  BEFORE UPDATE ON public.industry_required_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_industry_required_categories_updated_at();

-- 6) Включаем RLS
ALTER TABLE public.industry_required_categories ENABLE ROW LEVEL SECURITY;

-- 7) Политики RLS для industry_required_categories

-- Удаляем существующие политики, если они есть (для идемпотентности миграции)
DROP POLICY IF EXISTS "super_admins read all industry required categories" ON public.industry_required_categories;
DROP POLICY IF EXISTS "super_admins insert industry required categories" ON public.industry_required_categories;
DROP POLICY IF EXISTS "super_admins update industry required categories" ON public.industry_required_categories;
DROP POLICY IF EXISTS "super_admins delete industry required categories" ON public.industry_required_categories;
DROP POLICY IF EXISTS "org_admins read own industry required categories" ON public.industry_required_categories;

-- super_admin может читать все обязательные категории
CREATE POLICY "super_admins read all industry required categories"
ON public.industry_required_categories
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- super_admin может создавать обязательные категории
CREATE POLICY "super_admins insert industry required categories"
ON public.industry_required_categories
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- super_admin может обновлять обязательные категории
CREATE POLICY "super_admins update industry required categories"
ON public.industry_required_categories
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

-- super_admin может удалять обязательные категории
CREATE POLICY "super_admins delete industry required categories"
ON public.industry_required_categories
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'super_admin'
  )
);

-- org_admin может читать обязательные категории для своей отрасли
-- А также универсальные категории (industry IS NULL) для всех отраслей
CREATE POLICY "org_admins read own industry required categories"
ON public.industry_required_categories
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'org_admin'
  )
  AND (
    -- Может читать универсальные категории (для всех отраслей)
    industry_required_categories.industry IS NULL
    OR
    -- Может читать категории для своей отрасли
    EXISTS (
      SELECT 1 FROM public.profiles p2
      JOIN public.organizations o ON o.id = p2.organization_id
      WHERE p2.id = auth.uid()
      AND p2.role = 'org_admin'
      AND o.industry = industry_required_categories.industry
    )
  )
);

-- 8) Вставляем стандартные обязательные категории для проверок
-- Эти категории обязательны для ВСЕХ отраслей (используем NULL как универсальное значение)
-- Если industry = NULL, значит категория обязательна для всех отраслей

-- Вставляем обязательные категории для ВСЕХ отраслей (NULL означает "для всех")
-- Используем DO блок с проверками для безопасной вставки
DO $$
BEGIN
  -- Пожарная безопасность
  IF NOT EXISTS (
    SELECT 1 FROM public.industry_required_categories 
    WHERE industry IS NULL AND required_category = 'Пожарная безопасность'
  ) THEN
    INSERT INTO public.industry_required_categories (industry, required_category, priority)
    VALUES (NULL, 'Пожарная безопасность', 'high');
  END IF;

  -- Охрана труда
  IF NOT EXISTS (
    SELECT 1 FROM public.industry_required_categories 
    WHERE industry IS NULL AND required_category = 'Охрана труда'
  ) THEN
    INSERT INTO public.industry_required_categories (industry, required_category, priority)
    VALUES (NULL, 'Охрана труда', 'high');
  END IF;

  -- Санитарно-эпидемиологическая защищенность
  IF NOT EXISTS (
    SELECT 1 FROM public.industry_required_categories 
    WHERE industry IS NULL AND required_category = 'Санитарно-эпидемиологическая защищенность'
  ) THEN
    INSERT INTO public.industry_required_categories (industry, required_category, priority)
    VALUES (NULL, 'Санитарно-эпидемиологическая защищенность', 'high');
  END IF;

  -- Антитеррор
  IF NOT EXISTS (
    SELECT 1 FROM public.industry_required_categories 
    WHERE industry IS NULL AND required_category = 'Антитеррор'
  ) THEN
    INSERT INTO public.industry_required_categories (industry, required_category, priority)
    VALUES (NULL, 'Антитеррор', 'high');
  END IF;

  -- Оснащение для инвалидов 
  IF NOT EXISTS (
    SELECT 1 FROM public.industry_required_categories 
    WHERE industry IS NULL AND required_category = 'Оснащение для инвалидов '
  ) THEN
    INSERT INTO public.industry_required_categories (industry, required_category, priority)
    VALUES (NULL, 'Оснащение для инвалидов ', 'medium');
  END IF;
END $$;


-- Комментарии
COMMENT ON COLUMN public.courses.industry IS 'Отрасль организации, для которой предназначен курс (например: Образование, Строительство, IT)';
COMMENT ON TABLE public.industry_required_categories IS 'Обязательные категории курсов для отраслей (для подготовки к проверкам)';
COMMENT ON COLUMN public.industry_required_categories.industry IS 'Отрасль организации (NULL означает "для всех отраслей")';
COMMENT ON COLUMN public.industry_required_categories.required_category IS 'Обязательная категория курса';
COMMENT ON COLUMN public.industry_required_categories.priority IS 'Приоритет категории: high, medium, low';

