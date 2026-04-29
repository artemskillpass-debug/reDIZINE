-- Миграция: Добавление поля organization_certificates_draft для хранения данных о сертификатах на организацию
-- Структура: JSONB объект с ключами courseTitle -> { required: true, status?: 'pending' | 'issued', certificate_id?: string, issued_at?: string, pdf_path?: string }

-- Добавление поля для сертификатов на организацию (JSONB)
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS organization_certificates_draft JSONB;

-- Создание GIN индекса для поиска по JSONB полю
CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_organization_certificates_draft 
ON course_purchase_requests USING GIN (organization_certificates_draft)
WHERE organization_certificates_draft IS NOT NULL;

-- Комментарий к новому полю для документации
COMMENT ON COLUMN course_purchase_requests.organization_certificates_draft IS 'Данные о сертификатах на организацию. Структура: { [courseTitle]: { required: true, status?: "pending" | "issued", certificate_id?: string, issued_at?: string, pdf_path?: string } }';

