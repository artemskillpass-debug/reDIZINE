-- Добавляем поле "номер телефона" в заявки на доступ (для связи с заявителем)
ALTER TABLE public.access_requests
  ADD COLUMN IF NOT EXISTS phone text;

COMMENT ON COLUMN public.access_requests.phone IS 'Номер телефона контактного лица заявителя';
