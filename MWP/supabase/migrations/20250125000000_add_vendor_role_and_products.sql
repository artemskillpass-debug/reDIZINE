-- ============================================
-- ДОБАВЛЕНИЕ РОЛИ VENDOR И ТАБЛИЦЫ PRODUCTS
-- ============================================

-- 1) Создаем таблицу products для товаров продавцов
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Индексы для оптимизации
CREATE INDEX IF NOT EXISTS idx_products_vendor_org_id ON public.products(vendor_org_id);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products(is_active) WHERE is_active = true;

-- Комментарии
COMMENT ON TABLE public.products IS 'Товары продавцов (vendors)';
COMMENT ON COLUMN public.products.vendor_org_id IS 'ID организации-продавца (FK -> organizations.id)';
COMMENT ON COLUMN public.products.title IS 'Название товара';
COMMENT ON COLUMN public.products.description IS 'Описание товара';
COMMENT ON COLUMN public.products.price IS 'Цена товара';
COMMENT ON COLUMN public.products.is_active IS 'Активен ли товар';

-- Включаем RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS ПОЛИТИКИ ДЛЯ PRODUCTS
-- ============================================

-- Super Admin: полный доступ
CREATE POLICY "super_admin full access to products"
ON public.products
FOR ALL
USING (
  get_user_role() = 'super_admin'
)
WITH CHECK (
  get_user_role() = 'super_admin'
);

-- Vendor: SELECT только свои товары
CREATE POLICY "vendor select own products"
ON public.products
FOR SELECT
USING (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
);

-- Vendor: INSERT только с vendor_org_id = своя организация
CREATE POLICY "vendor insert own products"
ON public.products
FOR INSERT
WITH CHECK (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
);

-- Vendor: UPDATE только свои товары
CREATE POLICY "vendor update own products"
ON public.products
FOR UPDATE
USING (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
)
WITH CHECK (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
);

-- Vendor: DELETE только свои товары
CREATE POLICY "vendor delete own products"
ON public.products
FOR DELETE
USING (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
);

-- ============================================
-- RLS ПОЛИТИКИ ДЛЯ PROFILES (добавляем vendor)
-- ============================================

-- Vendor: SELECT только свой профиль
CREATE POLICY "vendor select own profile"
ON public.profiles
FOR SELECT
USING (
  get_user_role() = 'vendor'
  AND id = auth.uid()
);

-- Vendor: UPDATE только свой профиль (но не role/organization_id)
-- Ограничиваем через WITH CHECK, чтобы нельзя было менять роль и организацию
CREATE POLICY "vendor update own profile"
ON public.profiles
FOR UPDATE
USING (
  get_user_role() = 'vendor'
  AND id = auth.uid()
)
WITH CHECK (
  get_user_role() = 'vendor'
  AND id = auth.uid()
  AND role = 'vendor'  -- Нельзя менять роль
  AND organization_id = get_user_organization_id()  -- Нельзя менять организацию
);

-- ============================================
-- RLS ПОЛИТИКИ ДЛЯ ORGANIZATIONS (добавляем vendor)
-- ============================================

-- Vendor: SELECT только свою организацию
CREATE POLICY "vendor select own organization"
ON public.organizations
FOR SELECT
USING (
  get_user_role() = 'vendor'
  AND id = get_user_organization_id()
);

-- Vendor: UPDATE только свою организацию (реквизиты, описание и т.д.)
CREATE POLICY "vendor update own organization"
ON public.organizations
FOR UPDATE
USING (
  get_user_role() = 'vendor'
  AND id = get_user_organization_id()
)
WITH CHECK (
  get_user_role() = 'vendor'
  AND id = get_user_organization_id()
  AND type = 'vendor'  -- Нельзя менять тип организации
);

-- ============================================
-- ПОЛИТИКА ДЛЯ SUPER_ADMIN: обновление role и organization_id в profiles
-- ============================================

-- Super Admin может обновлять role и organization_id в profiles
-- (это нужно для назначения роли vendor пользователю)
-- Проверяем, что обновление делает super_admin
CREATE POLICY "super_admin can update profiles role and org"
ON public.profiles
FOR UPDATE
USING (
  get_user_role() = 'super_admin'
)
WITH CHECK (
  get_user_role() = 'super_admin'
);

-- ============================================
-- ФУНКЦИЯ ДЛЯ ОБНОВЛЕНИЯ updated_at
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггер для автоматического обновления updated_at
CREATE TRIGGER update_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

















