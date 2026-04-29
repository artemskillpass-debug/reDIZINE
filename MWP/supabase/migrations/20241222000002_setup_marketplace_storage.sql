-- Создание storage bucket для изображений товаров маркетплейса
INSERT INTO storage.buckets (id, name, public)
VALUES ('marketplace-images', 'marketplace-images', true)
ON CONFLICT (id) DO NOTHING;

-- Политика для загрузки (INSERT) - только super_admin
CREATE POLICY "Super admins can upload marketplace images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'marketplace-images' AND
  (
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
  )
);

-- Политика для чтения (SELECT) - все аутентифицированные пользователи
CREATE POLICY "Authenticated users can read marketplace images"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'marketplace-images');

-- Политика для удаления (DELETE) - только super_admin
CREATE POLICY "Super admins can delete marketplace images"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'marketplace-images' AND
  (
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
  )
);

-- Политика для обновления (UPDATE) - только super_admin
CREATE POLICY "Super admins can update marketplace images"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'marketplace-images' AND
  (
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
  )
)
WITH CHECK (
  bucket_id = 'marketplace-images' AND
  (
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
  )
);

