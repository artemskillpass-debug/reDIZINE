# Edge Function: admin-create-user-with-courses

Создаёт пользователя (employee) из панели Super Admin с назначением курсов и опциональным ограничением времени доступа. Отправляет письмо с данными для входа через Resend.

## Описание

Вызывается из модалки «Создать пользователя» на странице пользователей Super Admin:
1. Создаётся пользователь в Auth (или находится существующий по email)
2. Создаётся/обновляется профиль с ролью `employee`
3. Назначаются выбранные курсы через таблицу `assignments` (та же схема, что в модалке «Назначить курс»)
4. При `limit_access=true` в `assignments` записывается `expires_at` (дата истечения доступа)
5. На email отправляется письмо: курсы, данные для входа (или «используйте существующий пароль»), при ограничении — «Доступ до: …»

## Требования

### Environment Variables (Supabase Secrets)

- `RESEND_API_KEY` (обязательно) — API ключ Resend для отправки email
- `RESEND_FROM_EMAIL` (опционально) — Email отправителя, только адрес. По умолчанию: `no-reply@skillpass.kz`
- `RESEND_FROM_NAME` (опционально) — Display name отправителя. По умолчанию: `SkillPass — обучение и сертификаты`
- `APP_URL` (опционально) — URL приложения для ссылки в письме. По умолчанию: `https://skillpass.kz`
- `SUPER_ADMIN_EMAILS` (опционально) — Список email через запятую для fallback-проверки super_admin

### Автоматически доступные переменные

- `SUPABASE_URL` — URL проекта Supabase
- `SUPABASE_SERVICE_ROLE_KEY` — Service role key для Auth и БД

## Payload (тело запроса)

```json
{
  "email": "user@example.com",
  "full_name": "Иван Иванов",
  "password": "secure-password",
  "course_ids": ["uuid-1", "uuid-2"],
  "limit_access": true,
  "access_until": "2025-12-31T23:59:59.000Z"
}
```

| Поле           | Тип     | Обязательно | Описание                                                                 |
|----------------|--------|-------------|--------------------------------------------------------------------------|
| `email`        | string | да          | Email пользователя                                                       |
| `full_name`    | string \| null | нет  | Имя (отображаемое)                                                       |
| `password`     | string | да          | Пароль (для нового пользователя; для существующего в письме не отправляется) |
| `course_ids`   | string[] | нет       | Массив UUID курсов (берутся только опубликованные)                      |
| `limit_access` | boolean | нет       | Ограничить время доступа                                                 |
| `access_until` | string \| null | нет  | ISO datetime истечения доступа (если `limit_access=true`)                |

## Response (успех)

```json
{
  "ok": true,
  "user_id": "uuid",
  "user_created": true,
  "courses_granted": [
    { "id": "uuid", "title": "Название курса 1" }
  ],
  "limit_access": true,
  "access_until": "2025-12-31T23:59:59.000Z",
  "email_sent": true
}
```

При ошибке отправки email:

```json
{
  "ok": true,
  "user_id": "uuid",
  "user_created": false,
  "courses_granted": [...],
  "limit_access": false,
  "access_until": null,
  "email_sent": false,
  "email_error": "описание ошибки Resend"
}
```

### Ошибка (ok: false)

```json
{
  "ok": false,
  "where": "input:email",
  "error": "email is required"
}
```

## Безопасность

- Вызывать может только `super_admin` (проверка через `rbac_user_roles`, `profiles.role`, `SUPER_ADMIN_EMAILS`).
- В запросе обязательно передаётся `Authorization: Bearer <jwt>` (текущая сессия пользователя).

## Назначение курсов

- Используется таблица `assignments` и поле `expires_at` (как в модалке «Назначить курс»).
- Upsert по `(course_id, user_id)` — повторный вызов не создаёт дубликатов.
- Если `limit_access=false` или `access_until` не передан — `expires_at` сохраняется как `null` (бессрочный доступ).
