-- RPC: выбор ответственного org-admin для подстановки в журнал ПБ при «Отметиться».
-- Вызывается от имени сотрудника (auth.uid() = p_employee_id).
-- Логика: предпочтительно created_by сотрудника (если он org_admin этой организации), иначе первый org_admin по id.

CREATE OR REPLACE FUNCTION public.get_org_instructor_for_fire(
  p_org_id uuid,
  p_employee_id uuid
)
RETURNS TABLE (
  instructor_id uuid,
  instructor_full_name text,
  instructor_position text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
  v_created_by uuid;
  v_row record;
BEGIN
  -- Только сотрудник может запрашивать инструктора для своей организации
  SELECT organization_id, created_by INTO v_org_id, v_created_by
  FROM public.profiles
  WHERE id = p_employee_id AND auth.uid() = p_employee_id;
  IF v_org_id IS NULL OR v_org_id != p_org_id THEN
    RETURN; -- пустой результат
  END IF;

  -- 1) Предпочтительно: тот, кто создал сотрудника (если он org_admin этой организации)
  IF v_created_by IS NOT NULL THEN
    SELECT p.id, p.full_name, p.position INTO v_row
    FROM public.profiles p
    WHERE p.id = v_created_by
      AND p.organization_id = p_org_id
      AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
    LIMIT 1;
    IF FOUND THEN
      instructor_id := v_row.id;
      instructor_full_name := NULLIF(TRIM(COALESCE(v_row.full_name, '')), '');
      instructor_position := NULLIF(TRIM(COALESCE(v_row.position, '')), '');
      IF instructor_full_name IS NULL THEN instructor_full_name := '—'; END IF;
      IF instructor_position IS NULL THEN instructor_position := '—'; END IF;
      RETURN NEXT;
      RETURN;
    END IF;
  END IF;

  -- 2) Иначе: первый org_admin организации (по id)
  SELECT p.id, p.full_name, p.position INTO v_row
  FROM public.profiles p
  WHERE p.organization_id = p_org_id
    AND p.role IN ('org_admin', 'admin', 'owner', 'super_admin')
  ORDER BY p.id
  LIMIT 1;
  IF FOUND THEN
    instructor_id := v_row.id;
    instructor_full_name := NULLIF(TRIM(COALESCE(v_row.full_name, '')), '');
    instructor_position := NULLIF(TRIM(COALESCE(v_row.position, '')), '');
    IF instructor_full_name IS NULL THEN instructor_full_name := '—'; END IF;
    IF instructor_position IS NULL THEN instructor_position := '—'; END IF;
    RETURN NEXT;
    RETURN;
  END IF;

  -- 3) Не найден — возвращаем null и текст для UI
  instructor_id := NULL;
  instructor_full_name := 'Не назначен ответственный';
  instructor_position := '—';
  RETURN NEXT;
END;
$$;

COMMENT ON FUNCTION public.get_org_instructor_for_fire(uuid, uuid) IS
  'Для журнала ПБ: возвращает org-admin как инструктирующего (предпочтительно created_by сотрудника). Вызов только от employee_id = auth.uid().';
