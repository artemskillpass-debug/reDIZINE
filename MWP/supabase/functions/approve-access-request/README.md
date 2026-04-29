# Edge Function: approve-access-request

Одобряет заявку на доступ, создаёт аккаунт Employee и отправляет данные для входа на email через Resend.

## Описание

Когда супер-админ одобряет заявку на доступ:
1. Заявка переводится в статус `approved`
2. Создаётся/обновляется пользователь в Supabase Auth
3. Создаётся/обновляется профиль с ролью `employee` и привязкой к организации
4. Генерируется безопасный пароль (14 символов)
5. На email отправляется письмо с данными для входа

## Требования

### Environment Variables (Supabase Secrets)

- `RESEND_API_KEY` (обязательно) - API ключ Resend для отправки email
- `APP_URL` (опционально) - URL приложения для ссылки в письме. По умолчанию: `https://skillpass.kz`
- `RESEND_FROM_EMAIL` (опционально) - Email отправителя, только адрес без имени. По умолчанию: `no-reply@skillpass.kz`
- `RESEND_FROM_NAME` (опционально) - Display name отправителя (отображается в Gmail и др.). По умолчанию: `SkillPass — обучение и сертификаты`

### Автоматически доступные переменные

- `SUPABASE_URL` - URL проекта Supabase
- `SUPABASE_SERVICE_ROLE_KEY` - Service role key для работы с Auth API

## Использование

### Запрос

```typescript
const { data, error } = await supabase.functions.invoke('approve-access-request', {
  body: { request_id: 'uuid-заявки' }
})
```

### Успешный ответ

```json
{
  "ok": true,
  "request_id": "uuid",
  "user_id": "uuid",
  "email": "user@example.com",
  "user_created": true
}
```

### Ответ с предупреждением (пользователь создан, но email не отправлен)

```json
{
  "ok": true,
  "request_id": "uuid",
  "user_id": "uuid",
  "email": "user@example.com",
  "user_created": true,
  "warning": "User created but email not sent",
  "email_error": "описание ошибки"
}
```

### Ошибка

```json
{
  "ok": false,
  "where": "auth:create-user",
  "error": "описание ошибки"
}
```

## Безопасность

- Только пользователи с ролью `super_admin` могут вызывать эту функцию
- Проверка прав выполняется через `profiles.role` и `rbac_user_roles`
- Пароль генерируется на сервере и никогда не сохраняется в БД
- Service role используется только внутри Edge Function

## Обработка ошибок

- Если заявка уже одобрена → возвращается ошибка
- Если email отсутствует → возвращается ошибка
- Если пользователь уже существует → обновляется пароль
- Если Resend упал → пользователь создаётся, но возвращается предупреждение

## Структура письма

Письмо содержит:
- Приветствие
- Информацию об одобрении заявки
- Email и пароль в читаемом формате
- Ссылку на страницу входа
- Рекомендацию изменить пароль при первом входе
