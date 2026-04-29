-- Миграция: функции для одобрения и отклонения заявок на доступ

-- Функция для проверки, является ли пользователь супер-админом
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_role text;
  has_super_role boolean;
BEGIN
  -- Проверяем роль в rbac_user_roles
  SELECT EXISTS (
    SELECT 1 FROM public.rbac_user_roles
    WHERE user_id = auth.uid() AND role = 'super_admin'
  ) INTO has_super_role;
  
  IF has_super_role THEN
    RETURN true;
  END IF;
  
  -- Получаем роль из профиля
  SELECT role INTO user_role
  FROM public.profiles
  WHERE id = auth.uid();
  
  -- Проверяем роль super_admin в профиле
  IF user_role = 'super_admin' THEN
    RETURN true;
  END IF;
  
  RETURN false;
END;
$$;

-- Функция для отклонения заявки на доступ
CREATE OR REPLACE FUNCTION public.reject_access_request(req_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Проверка прав: только супер-админ может отклонять заявки
  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Access denied. Only super admin can reject requests.';
  END IF;
  
  -- Проверяем, что заявка существует и имеет статус pending или approved (можно отклонить и одобренную)
  IF NOT EXISTS (
    SELECT 1 FROM public.access_requests
    WHERE id = req_id AND status IN ('pending', 'approved')
  ) THEN
    RAISE EXCEPTION 'Request not found or already rejected';
  END IF;
  
  -- Обновляем статус заявки на rejected
  UPDATE public.access_requests
  SET status = 'rejected'
  WHERE id = req_id;
END;
$$;

-- Функция для одобрения заявки на доступ
CREATE OR REPLACE FUNCTION public.approve_access_request(
  req_id uuid,
  target_role text DEFAULT 'org_admin'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  request_record RECORD;
  new_user_id uuid;
  new_org_id uuid;
BEGIN
  -- Проверка прав: только супер-админ может одобрять заявки
  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Access denied. Only super admin can approve requests.';
  END IF;
  
  -- Получаем данные заявки (может быть pending или rejected для повторного одобрения)
  SELECT * INTO request_record
  FROM public.access_requests
  WHERE id = req_id AND status IN ('pending', 'rejected');
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or already approved';
  END IF;
  
  -- Проверяем, существует ли уже пользователь с таким email
  SELECT id INTO new_user_id
  FROM auth.users
  WHERE email = request_record.email
  LIMIT 1;
  
  -- Если пользователь не существует, создаем его через auth.users
  -- Но это требует service_role, поэтому лучше делать через Edge Function
  -- Здесь мы просто обновляем статус, а создание пользователя должно быть через Edge Function
  
  -- Обновляем статус заявки на approved
  UPDATE public.access_requests
  SET status = 'approved'
  WHERE id = req_id;
  
  -- Если есть organization_id, можно обновить его
  -- Но создание пользователя лучше делать через Edge Function admin-add-user
END;
$$;

-- Функция для удаления заявки на доступ
CREATE OR REPLACE FUNCTION public.delete_access_request(req_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Проверка прав: только супер-админ может удалять заявки
  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Access denied. Only super admin can delete requests.';
  END IF;
  
  -- Проверяем, что заявка существует
  IF NOT EXISTS (
    SELECT 1 FROM public.access_requests
    WHERE id = req_id
  ) THEN
    RAISE EXCEPTION 'Request not found';
  END IF;
  
  -- Удаляем заявку
  DELETE FROM public.access_requests
  WHERE id = req_id;
END;
$$;

-- Комментарии к функциям
COMMENT ON FUNCTION public.reject_access_request(uuid) IS 'Отклоняет заявку на доступ (включая отклонение одобренных). Доступно только супер-админам.';
COMMENT ON FUNCTION public.approve_access_request(uuid, text) IS 'Одобряет заявку на доступ (включая повторное одобрение отклоненных). Доступно только супер-админам. target_role может быть org_admin или employee.';
COMMENT ON FUNCTION public.delete_access_request(uuid) IS 'Удаляет заявку на доступ. Доступно только супер-админам.';

