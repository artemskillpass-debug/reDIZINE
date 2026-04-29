# Edge Function: admin-delete-user

Функция для удаления пользователей супер-администратором.

## Требования

- Супер-админ может удалять только пользователей, которых он сам создал (проверка по `created_by`)
- Удаляет пользователя из Auth и из таблицы `profiles`

## Деплой

```bash
supabase functions deploy admin-delete-user --project-ref <your-project-ref>
```

## Секреты (env vars)

- `SUPABASE_URL` - автоматически установлен
- `SUPABASE_SERVICE_ROLE_KEY` - автоматически установлен
- `SUPER_ADMIN_EMAILS` (опционально) - список email для проверки super_admin по email

## Использование

```typescript
POST /functions/v1/admin-delete-user
Headers:
  Authorization: Bearer <user-token>
  Content-Type: application/json
Body:
  {
    "user_id": "<uuid-to-delete>"
  }
```

## Ответы

- `200 OK` - пользователь удалён
- `400 Bad Request` - неверный запрос или ошибка удаления
- `401 Unauthorized` - нет токена или токен невалиден
- `403 Forbidden` - пользователь не является super_admin или не является владельцем удаляемого пользователя
- `404 Not Found` - пользователь с указанным ID не найден







