-- Журнал ПБ: устраняем NULL в employee_id и делаем колонку NOT NULL.
-- 1) Backfill: строкам с employee_id IS NULL проставляем первого сотрудника организации (по id).
-- 2) Строки, у которых в организации нет ни одного профиля, удаляем (сиротские записи).
-- 3) Ставим ограничение NOT NULL.

UPDATE public.fire_safety_briefings f
SET employee_id = (
  SELECT p.id
  FROM public.profiles p
  WHERE p.organization_id = f.org_id
  ORDER BY p.id
  LIMIT 1
)
WHERE f.employee_id IS NULL;

DELETE FROM public.fire_safety_briefings
WHERE employee_id IS NULL;

ALTER TABLE public.fire_safety_briefings
  ALTER COLUMN employee_id SET NOT NULL;

COMMENT ON COLUMN public.fire_safety_briefings.employee_id IS 'Сотрудник, прошедший инструктаж (обязательно для новых записей).';
