-- ============================================
-- МИГРАЦИЯ: добавление политики DELETE для certificates
-- org_admin может удалять сертификаты своей организации
-- ============================================

-- Удаляем старую политику, если существует (для идемпотентности)
DROP POLICY IF EXISTS "org_admin can delete own organization certificates" ON public.certificates;

-- Политика DELETE: org_admin может удалять только сертификаты своей организации
CREATE POLICY "org_admin can delete own organization certificates"
ON public.certificates
FOR DELETE
USING (
  get_user_role() = 'org_admin'
  AND get_user_organization_id() = certificates.organization_id
);

-- Комментарий
COMMENT ON POLICY "org_admin can delete own organization certificates" ON public.certificates 
IS 'org_admin может удалять сертификаты только своей организации';





















