-- ============================================================
-- ИСПРАВЛЕНИЕ RLS политики "vendor update own products"
-- ============================================================
-- Проблема: WITH CHECK проверял approved_at IS NULL AND approved_by IS NULL.
-- Когда admin отклоняет товар, он устанавливает approved_by = admin_id.
-- После этого vendor не мог редактировать свой же отклонённый товар,
-- так как WITH CHECK падал из-за ненулевого approved_by.
-- ============================================================

DROP POLICY IF EXISTS "vendor update own products" ON public.products;

CREATE POLICY "vendor update own products"
ON public.products
FOR UPDATE
TO authenticated
USING (
  -- Vendor может редактировать только свои товары, которые не были одобрены
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
  AND status IN ('pending', 'rejected')
)
WITH CHECK (
  -- При сохранении: vendor всё ещё владелец + статус должен быть pending (товар ушёл на модерацию)
  get_user_role() = 'vendor'
  AND vendor_org_id = get_user_organization_id()
  AND status = 'pending'
);
