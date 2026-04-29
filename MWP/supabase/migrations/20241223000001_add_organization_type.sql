-- Добавляем поле type в таблицу organizations для различения клиентов и продавцов
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'client' CHECK (type IN ('client', 'vendor'));

-- Комментарий к полю
COMMENT ON COLUMN public.organizations.type IS 'Тип организации: client - клиент, vendor - продавец/поставщик';

-- Обновляем существующие организации: по умолчанию все клиенты
UPDATE public.organizations 
SET type = 'client' 
WHERE type IS NULL;

