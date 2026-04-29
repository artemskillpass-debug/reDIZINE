-- RLS политики для бакета product-images
-- Позволяет вендорам загружать и управлять своими изображениями,
-- а всем пользователям — читать их (публичные URL)

-- 1. Публичное чтение — все могут просматривать изображения товаров
CREATE POLICY "product_images_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

-- 2. Загрузка — разрешена аутентифицированным пользователям
CREATE POLICY "product_images_authenticated_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images');

-- 3. Обновление — пользователь может обновлять только свои файлы
--    Путь: product-images/{userId}/...
CREATE POLICY "product_images_owner_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. Удаление — пользователь может удалять только свои файлы
CREATE POLICY "product_images_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
