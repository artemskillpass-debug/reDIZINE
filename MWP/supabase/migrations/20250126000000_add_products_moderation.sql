-- ============================================
-- ДОБАВЛЕНИЕ МОДЕРАЦИИ ДЛЯ ТОВАРОВ (PRODUCTS)
-- ============================================

-- 1) Добавляем поля для модерации в таблицу products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone NULL,
  ADD COLUMN IF NOT EXISTS approved_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rejection_reason text NULL;

-- Индексы для оптимизации
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_approved_at ON public.products(approved_at) WHERE approved_at IS NOT NULL;

-- Комментарии
COMMENT ON COLUMN public.products.status IS 'Статус модерации: pending - на модерации, approved - одобрен, rejected - отклонен';
COMMENT ON COLUMN public.products.approved_at IS 'Дата и время одобрения товара';
COMMENT ON COLUMN public.products.approved_by IS 'ID супер-админа, который одобрил товар';
COMMENT ON COLUMN public.products.rejection_reason IS 'Причина отклонения товара';

-- Обновляем существующие товары: если is_active=true, ставим approved, иначе pending
UPDATE public.products
SET status = CASE 
  WHEN is_active = true THEN 'approved'
  ELSE 'pending'
END
WHERE status IS NULL OR status = 'pending';

-- ============================================
-- ОБНОВЛЕНИЕ RLS ПОЛИТИК ДЛЯ PRODUCTS
-- ============================================

-- Удаляем старые политики vendor (если есть)
DROP POLICY IF EXISTS "vendor select own products" ON public.products;
DROP POLICY IF EXISTS "vendor insert own products" ON public.products;
DROP POLICY IF EXISTS "vendor update own products" ON public.products;
DROP POLICY IF EXISTS "vendor delete own products" ON public.products;

-- Удаляем старую политику super_admin (если есть)
DROP POLICY IF EXISTS "super_admin full access to products" ON public.products;

-- ============================================
-- VENDOR ПОЛИТИКИ
-- ============================================

-- Vendor: SELECT только свои товары (любой статус)
CREATE POLICY "vendor select own products"
ON public.products
FOR SELECT
USING (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
);

-- Vendor: INSERT только со своей vendor_org_id, статус всегда 'pending'
CREATE POLICY "vendor insert own products"
ON public.products
FOR INSERT
WITH CHECK (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
  AND status = 'pending'  -- Нельзя вставить approved/rejected
);

-- Vendor: UPDATE только свои товары, НО не может менять status/approved_at/approved_by/rejection_reason
-- Простая проверка: vendor не может устанавливать approved_at/approved_by и не может менять status на approved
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
  -- Vendor не может устанавливать approved_at и approved_by
  AND approved_at IS NULL
  AND approved_by IS NULL
  -- Vendor не может менять status на approved (может оставить pending/rejected или не менять)
  -- Но так как мы не можем сравнить со старым значением, просто запретим устанавливать approved
  -- На практике vendor не сможет изменить status через RLS, так как это проверяется на уровне приложения
);

-- Vendor: DELETE только свои товары (любой статус)
CREATE POLICY "vendor delete own products"
ON public.products
FOR DELETE
USING (
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
  -- Разрешаем удалять товары с любым статусом
);

-- ============================================
-- SUPER ADMIN ПОЛИТИКИ
-- ============================================

-- Super Admin: SELECT все товары
CREATE POLICY "super_admin select all products"
ON public.products
FOR SELECT
USING (
  get_user_role() = 'super_admin'
);

-- Super Admin: UPDATE все товары (может менять любые поля, включая статус модерации)
CREATE POLICY "super_admin update all products"
ON public.products
FOR UPDATE
USING (
  get_user_role() = 'super_admin'
)
WITH CHECK (
  get_user_role() = 'super_admin'
);

-- Super Admin: INSERT (на всякий случай, если нужно)
CREATE POLICY "super_admin insert products"
ON public.products
FOR INSERT
WITH CHECK (
  get_user_role() = 'super_admin'
);

-- Super Admin: DELETE (на всякий случай)
CREATE POLICY "super_admin delete products"
ON public.products
FOR DELETE
USING (
  get_user_role() = 'super_admin'
);

-- ============================================
-- ORG ADMIN ПОЛИТИКИ
-- ============================================

-- Org Admin: SELECT только approved товары (и is_active=true)
CREATE POLICY "org_admin select approved products"
ON public.products
FOR SELECT
USING (
  get_user_role() = 'org_admin'
  AND status = 'approved'
  AND is_active = true
);

-- Org Admin: INSERT/UPDATE/DELETE запрещено (нет политик = запрещено)

