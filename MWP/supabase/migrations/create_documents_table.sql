-- Миграция для создания таблицы documents
-- Таблица для хранения информации о документах пользователей

-- Создаем таблицу documents
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('удостоверения', 'сертификаты', 'тех_паспорт')),
  filename TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_path TEXT NOT NULL, -- Путь к файлу в Storage для удаления
  file_size BIGINT,
  mime_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Создаем индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category);
CREATE INDEX IF NOT EXISTS idx_documents_user_category ON documents(user_id, category);
CREATE INDEX IF NOT EXISTS idx_documents_created_at ON documents(created_at DESC);

-- Включаем Row Level Security (RLS)
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

-- Политика: пользователи могут видеть только свои документы
CREATE POLICY "Users can view their own documents"
  ON documents
  FOR SELECT
  USING (auth.uid() = user_id);

-- Политика: пользователи могут создавать только свои документы
CREATE POLICY "Users can insert their own documents"
  ON documents
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Политика: пользователи могут обновлять только свои документы
CREATE POLICY "Users can update their own documents"
  ON documents
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Политика: пользователи могут удалять только свои документы
CREATE POLICY "Users can delete their own documents"
  ON documents
  FOR DELETE
  USING (auth.uid() = user_id);

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_documents_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггер для автоматического обновления updated_at
CREATE TRIGGER update_documents_updated_at_trigger
  BEFORE UPDATE ON documents
  FOR EACH ROW
  EXECUTE FUNCTION update_documents_updated_at();

-- Комментарии к таблице и полям
COMMENT ON TABLE documents IS 'Таблица для хранения информации о документах пользователей';
COMMENT ON COLUMN documents.id IS 'Уникальный идентификатор документа';
COMMENT ON COLUMN documents.user_id IS 'Идентификатор пользователя-владельца документа';
COMMENT ON COLUMN documents.category IS 'Категория документа: удостоверения, сертификаты, тех_паспорт';
COMMENT ON COLUMN documents.filename IS 'Имя файла документа';
COMMENT ON COLUMN documents.file_url IS 'URL файла в Supabase Storage';
COMMENT ON COLUMN documents.file_path IS 'Путь к файлу в Storage (для удаления)';
COMMENT ON COLUMN documents.file_size IS 'Размер файла в байтах';
COMMENT ON COLUMN documents.mime_type IS 'MIME-тип файла (например, application/pdf, application/vnd.openxmlformats-officedocument.wordprocessingml.document)';

