-- Миграция: Добавление дополнительных полей для заявок на покупку курсов
-- Добавляет поля для банковских реквизитов, контактной информации и данных счета

-- Добавление поля для юридического адреса
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS legal_address TEXT;

-- Добавление поля для IBAN (расчетного счета)
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS iban TEXT;

-- Добавление поля для названия банка
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS bank_name TEXT;

-- Добавление поля для должности контактного лица
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS contact_position TEXT;

-- Добавление поля для данных счета (JSONB для хранения полной информации о счете)
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS invoice_data JSONB;

-- Добавление поля для данных о всех выбранных курсах (JSONB массив)
ALTER TABLE course_purchase_requests
ADD COLUMN IF NOT EXISTS courses_data JSONB;

-- Создание GIN индекса для поиска по invoice_data (работает с JSONB объектом)
CREATE INDEX IF NOT EXISTS idx_course_purchase_requests_invoice_data 
ON course_purchase_requests USING GIN (invoice_data)
WHERE invoice_data IS NOT NULL;

-- Комментарии к новым полям для документации
COMMENT ON COLUMN course_purchase_requests.legal_address IS 'Юридический адрес организации';
COMMENT ON COLUMN course_purchase_requests.iban IS 'Расчетный счет (IBAN) организации';
COMMENT ON COLUMN course_purchase_requests.bank_name IS 'Название банка';
COMMENT ON COLUMN course_purchase_requests.contact_position IS 'Должность контактного лица';
COMMENT ON COLUMN course_purchase_requests.invoice_data IS 'Полные данные счета на оплату (JSON объект с invoiceNumber, invoiceDate, items, totalAmount и т.д.)';
COMMENT ON COLUMN course_purchase_requests.courses_data IS 'Массив всех выбранных курсов с деталями (JSON массив)';

