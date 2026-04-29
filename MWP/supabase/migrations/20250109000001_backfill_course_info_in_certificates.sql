-- ============================================
-- МИГРАЦИЯ: backfill курсов для старых записей сертификатов
-- Заполняет course_id и course_title для существующих записей, где курс не указан
-- ============================================

-- 1) Backfill для именных сертификатов (certificates)
-- Все именные сертификаты относятся к БиОТ (Безопасность и Охрана Труда)
-- Находим курс БиОТ по названию и обновляем записи

UPDATE public.certificates
SET 
  course_id = (
    SELECT id 
    FROM public.courses 
    WHERE (
      LOWER(title) LIKE '%безопасность%охрана%труд%' 
      OR LOWER(title) LIKE '%безопасность%охрана%труда%'
      OR LOWER(title) = 'безопасность и охрана труда'
      OR LOWER(title) = 'безопасность и охрана труда (биот)'
      OR LOWER(category) = 'охрана труда'
    )
    AND status = 'published'
    LIMIT 1
  ),
  course_title = (
    SELECT title 
    FROM public.courses 
    WHERE (
      LOWER(title) LIKE '%безопасность%охрана%труд%' 
      OR LOWER(title) LIKE '%безопасность%охрана%труда%'
      OR LOWER(title) = 'безопасность и охрана труда'
      OR LOWER(title) = 'безопасность и охрана труда (биот)'
      OR LOWER(category) = 'охрана труда'
    )
    AND status = 'published'
    LIMIT 1
  )
WHERE 
  course_id IS NULL 
  AND course_title IS NULL;

-- 2) Backfill для сертификатов на организацию (org_certificates)
-- Все организационные сертификаты относятся к Антитеррористической защищенности
-- Находим курс Антитеррор по названию и обновляем записи

UPDATE public.org_certificates
SET 
  course_id = (
    SELECT id 
    FROM public.courses 
    WHERE (
      LOWER(title) LIKE '%антитеррорист%'
      OR LOWER(title) LIKE '%антитерроризм%'
      OR LOWER(title) LIKE '%антитеррор%'
      OR LOWER(category) LIKE '%антитеррор%'
    )
    AND status = 'published'
    LIMIT 1
  ),
  course_title = (
    SELECT title 
    FROM public.courses 
    WHERE (
      LOWER(title) LIKE '%антитеррорист%'
      OR LOWER(title) LIKE '%антитерроризм%'
      OR LOWER(title) LIKE '%антитеррор%'
      OR LOWER(category) LIKE '%антитеррор%'
    )
    AND status = 'published'
    LIMIT 1
  )
WHERE 
  course_id IS NULL 
  AND course_title IS NULL;

-- 3) Комментарий к миграции
COMMENT ON TABLE public.certificates IS 'Сертификаты сотрудников. Данные "заморожены" для сохранения исторической информации. Backfill: старые записи обновлены курсом БиОТ.';
COMMENT ON TABLE public.org_certificates IS 'Сертификаты на организацию (без привязки к сотруднику). Данные "заморожены" для сохранения исторической информации. Backfill: старые записи обновлены курсом Антитеррор.';
















