-- Добавление поля is_published для товаров маркетплейса
ALTER TABLE public.marketplace_items 
ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT false;

-- Создаём индекс для быстрого поиска опубликованных товаров
CREATE INDEX IF NOT EXISTS idx_marketplace_items_is_published ON marketplace_items(is_published) WHERE is_published = true;

-- Комментарий к полю
COMMENT ON COLUMN public.marketplace_items.is_published IS 'Флаг публикации товара. Опубликованные товары отображаются на странице "Опубликованные"';

-- Обновляем старую политику для просмотра активных товаров
-- Теперь она учитывает is_published для обычных пользователей
DROP POLICY IF EXISTS "Authenticated users can view active marketplace items" ON public.marketplace_items;
CREATE POLICY "Authenticated users can view active marketplace items"
ON public.marketplace_items
FOR SELECT
TO authenticated
USING (
  status = 'active'
  AND (
    -- Super admin видит все активные товары
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
    -- Org admin видит только опубликованные товары
    OR (
      is_published = true
      AND (
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'org_admin'
        )
        OR EXISTS (
          SELECT 1 FROM rbac_user_roles
          WHERE rbac_user_roles.user_id = auth.uid()
          AND rbac_user_roles.role = 'org_admin'
        )
      )
    )
  )
);

