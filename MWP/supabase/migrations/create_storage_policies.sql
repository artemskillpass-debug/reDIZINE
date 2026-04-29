-- Миграция для создания политик RLS для Storage bucket 'documents'
-- Выполните этот SQL в Supabase SQL Editor

-- Удаляем старые политики, если они существуют
DROP POLICY IF EXISTS "Users can upload their own documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own documents" ON storage.objects;

-- Политика для загрузки файлов (INSERT)
-- Проверяет, что путь начинается с user_id пользователя
CREATE POLICY "Users can upload their own documents"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'documents' AND
  (name LIKE auth.uid()::text || '/%')
);

-- Политика для чтения файлов (SELECT)
CREATE POLICY "Users can view their own documents"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'documents' AND
  (name LIKE auth.uid()::text || '/%')
);

-- Политика для удаления файлов (DELETE)
CREATE POLICY "Users can delete their own documents"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'documents' AND
  (name LIKE auth.uid()::text || '/%')
);




































