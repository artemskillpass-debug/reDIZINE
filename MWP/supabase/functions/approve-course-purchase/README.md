# Edge Function: approve-course-purchase

Одобряет заявку на покупку курса, создаёт аккаунт Employee (если нужно), выдаёт доступ к курсам и отправляет данные для входа на email через Resend.

## Описание

Когда супер-админ одобряет заявку на покупку курса:
1. Заявка переводится в статус `approved`
2. Создаётся/обновляется пользователь в Supabase Auth (если email не найден)
3. Создаётся/обновляется профиль с ролью `employee`
4. Выдаётся доступ к курсам через таблицу `assignments`
5. Генерируется безопасный пароль (14 символов) для нового пользователя
6. На email отправляется письмо с данными для входа и списком курсов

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
const { data, error } = await supabase.functions.invoke('approve-course-purchase', {
  body: { request_id: 'uuid-заявки' }
})
```

### Успешный ответ

```json
{
  "ok": true,
  "request_id": "uuid",
  "user_id": "uuid",
  "user_created": true,
  "courses_granted": ["Название курса 1", "Название курса 2"],
  "email_sent": true
}
```

### Ответ с предупреждением (email не отправлен)

```json
{
  "ok": true,
  "request_id": "uuid",
  "user_id": "uuid",
  "user_created": false,
  "courses_granted": ["Название курса"],
  "email_sent": false,
  "email_error": "описание ошибки"
}
```

### Ошибка

```json
{
  "ok": false,
  "where": "courses:not-found",
  "error": "описание ошибки"
}
```

## Безопасность

- Только пользователи с ролью `super_admin` могут вызывать эту функцию
- Проверка прав выполняется через `profiles.role` и `rbac_user_roles`
- Пароль генерируется на сервере и никогда не сохраняется в БД
- Service role используется только внутри Edge Function

## Структура данных

### Заявка (course_purchase_requests)

- `contact_email` - email пользователя
- `contact_person` - имя контактного лица
- `company_name` - название компании
- `courses_data` - JSON массив курсов с полями:
  - `title` - название курса (обязательно)
  - `category` - категория
  - `description` - описание
  - `price` - цена
  - `employeesCount` - количество сотрудников

### Курсы (courses)

- `id` - UUID курса
- `title` - название курса (используется для поиска)
- `status` - статус курса (должен быть `published`)

### Доступ к курсам (assignments)

- `course_id` - UUID курса
- `user_id` - UUID пользователя (из profiles)
- `status` - статус назначения (`assigned`, `in_progress`, `completed`, `cancelled`)
- `progress` - прогресс прохождения (0-100)

## Обработка ошибок

- Если заявка уже обработана → возвращается ошибка
- Если email отсутствует → возвращается ошибка
- Если курсы не найдены → возвращается ошибка
- Если пользователь уже существует → используется существующий, пароль не отправляется
- Если Resend упал → пользователь создаётся, доступ выдаётся, но возвращается предупреждение

## Структура письма

Письмо содержит:
- Приветствие
- Информацию об одобрении заявки
- Список курсов, к которым выдан доступ
- Email и пароль (если пользователь новый)
- Ссылку на страницу входа
- Рекомендацию изменить пароль (для новых пользователей)
