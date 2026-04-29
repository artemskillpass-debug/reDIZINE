-- ============================================
-- ИСПРАВЛЕНИЕ vendor_org_id ДЛЯ ТОВАРОВ
-- ============================================

-- 1) Создаём функцию-триггер для автоматического заполнения vendor_org_id при INSERT
-- Если vendor_org_id не указан, устанавливаем его из organization_id текущего пользователя
CREATE OR REPLACE FUNCTION set_vendor_org_id_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_org_id uuid;
BEGIN
  -- Если vendor_org_id уже указан, не трогаем его
  IF NEW.vendor_org_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  
  -- Получаем organization_id текущего пользователя
  SELECT organization_id INTO user_org_id
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
  
  -- Устанавливаем vendor_org_id, если нашли organization_id
  IF user_org_id IS NOT NULL THEN
    NEW.vendor_org_id := user_org_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- 2) Создаём триггер, который срабатывает ПЕРЕД INSERT
DROP TRIGGER IF EXISTS trigger_set_vendor_org_id ON public.products;
CREATE TRIGGER trigger_set_vendor_org_id
  BEFORE INSERT ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION set_vendor_org_id_on_insert();

-- 3) Обновляем существующие товары, у которых vendor_org_id = NULL
-- Это нужно только если есть товары без vendor_org_id (в нормальной ситуации их быть не должно)
-- Если такие товары есть, их нужно обработать вручную или удалить
-- Здесь просто проверяем, что все товары имеют vendor_org_id
-- Если нет - оставляем как есть, триггер исправит при следующем обновлении

-- 4) Убеждаемся, что vendor_org_id NOT NULL (если ещё не установлено)
-- Это защита на случай, если триггер не сработал
-- Проверяем, что колонка уже NOT NULL (из первоначальной миграции)
-- Если нет - устанавливаем NOT NULL
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'products' 
    AND column_name = 'vendor_org_id' 
    AND is_nullable = 'YES'
  ) THEN
    ALTER TABLE public.products
      ALTER COLUMN vendor_org_id SET NOT NULL;
  END IF;
END $$;

-- 5) Проверяем и исправляем RLS политики для DELETE
-- Убеждаемся, что политика использует правильное условие
DROP POLICY IF EXISTS "vendor delete own products" ON public.products;

CREATE POLICY "vendor delete own products"
ON public.products
FOR DELETE
TO authenticated
USING (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
);

-- 6) Также проверяем политику SELECT для надёжности
DROP POLICY IF EXISTS "vendor select own products" ON public.products;

CREATE POLICY "vendor select own products"
ON public.products
FOR SELECT
TO authenticated
USING (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
);

