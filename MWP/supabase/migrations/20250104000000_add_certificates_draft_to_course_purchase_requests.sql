-- Миграция: Добавление поля certificates_draft для хранения данных сотрудников для сертификатов
-- Структура: JSONB объект с ключами courseId (или course_title) -> массив объектов {fullName, position}

-- Добавление поля для данных сертификатов (JSONB)
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS certificates_draft JSONB;

-- Добавление поля для выданных сертификатов (JSONB)
-- Структура: { [courseId]: [{ fullName, position, certificate_id?, issued_at?, pdf_path? }] }
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS certificates_issued JSONB;

-- Создание GIN индексов для поиска по JSONB полям
CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_certificates_draft 
ON course_purchase_requests USING GIN (certificates_draft)
WHERE certificates_draft IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_certificates_issued 
ON course_purchase_requests USING GIN (certificates_issued)
WHERE certificates_issued IS NOT NULL;

-- Комментарии к новым полям для документации
COMMENT ON COLUMN course_purchase_requests.certificates_draft IS 'Данные сотрудников для будущих сертификатов. Структура: { [courseTitle]: [{ fullName: string, position: string }] }';
COMMENT ON COLUMN course_purchase_requests.certificates_issued IS 'Выданные сертификаты. Структура: { [courseTitle]: [{ fullName: string, position: string, certificate_id?: string, issued_at?: string, pdf_path?: string }] }';

