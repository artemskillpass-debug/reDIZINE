-- Две подписи в журнале: инструктируемый (employee_signed_at) и инструктирующий (instructor_signed_at).
-- Добавляем поля для подписи инструктора и instructor_id.

ALTER TABLE public.briefing_journal_entries
  ADD COLUMN IF NOT EXISTS instructor_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS instructor_signature_text text NULL;

COMMENT ON COLUMN public.briefing_journal_entries.instructor_id IS 'Кто подписал как инструктор (org-admin).';
COMMENT ON COLUMN public.briefing_journal_entries.instructor_signature_text IS 'Текст подписи инструктора (например: Подтверждаю проведение инструктажа).';
COMMENT ON COLUMN public.briefing_journal_entries.instructor_signed_at IS 'Время подписи инструктирующего.';

-- Статусы: draft, pending (сотрудник подписал, ждёт подписи инструктора), approved (инструктор подписал).
-- Ограничение уже есть (draft, pending, approved), не меняем.
