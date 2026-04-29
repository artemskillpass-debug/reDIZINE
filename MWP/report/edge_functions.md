# Supabase Edge Functions — Полная документация

> Дата составления: апрель 2026  
> Расположение функций: `MWP/supabase/functions/`  
> Всего функций: **24**  
> Среда выполнения: Deno (TypeScript)

---

## Общие соглашения

| Соглашение | Описание |
|---|---|
| **Метод** | Все функции принимают только `POST` (кроме preflight `OPTIONS`) |
| **Авторизация** | Bearer JWT в заголовке `Authorization`, кроме `sync-from-1c` (sync_token) и `chat-proxy` (x-chat-secret) |
| **Ответ** | Всегда HTTP 200, успех: `{ ok: true, ... }`, ошибка: `{ ok: false, where, error }` |
| **Service Role** | Функции используют `SUPABASE_SERVICE_ROLE_KEY` для обхода RLS |
| **Email** | Отправка через Resend API (`RESEND_API_KEY`) |

---

## Группы функций

1. [Управление пользователями (Admin)](#1-управление-пользователями-admin)
2. [Заявки и покупки](#2-заявки-и-покупки)
3. [Сотрудники организации (Org)](#3-сотрудники-организации-org)
4. [Инструктажи — Создание событий](#4-инструктажи--создание-событий)
5. [Инструктажи — Подписание и журнал](#5-инструктажи--подписание-и-журнал)
6. [Инструктажи — Удаление](#6-инструктажи--удаление)
7. [Сертификаты](#7-сертификаты)
8. [Интеграции и синхронизация](#8-интеграции-и-синхронизация)
9. [AI-чат](#9-ai-чат)

---

## 1. Управление пользователями (Admin)

---

### `admin-add-user`

**Назначение:** Создание одного или нескольких пользователей (сотрудников или org_admin) суперадмином или org_admin организации. После создания автоматически отправляет письмо с данными для входа через Resend.

**Кто может вызывать:** `super_admin` или `org_admin`

**Режимы работы:**
- **Одиночный** — тело с одним объектом пользователя
- **Пакетный** — тело с полем `users: []` или `entries: []`

**Входные параметры (тело запроса):**

```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "full_name": "Иванов Иван Иванович",
  "org_id": "uuid-организации",
  "role": "employee",
  "hire_date": "2024-01-15",
  "birth_year": 1990,
  "position": "Инженер",
  "department": "Технический отдел",
  "responsibility_area": "Цех №1"
}
```

| Поле | Обязателен | Описание |
|---|---|---|
| `email` | Да | Email нового пользователя |
| `password` | Да | Пароль (передаётся пользователю по email) |
| `full_name` / `login` / `name` | Нет | ФИО (принимает несколько алиасов) |
| `org_id` / `organization_id` | Для org_admin: берётся автоматически; для super_admin + role=org_admin: обязателен | UUID организации |
| `role` | Нет | `"employee"` (по умолчанию) или `"org_admin"` |
| `hire_date` | Нет | Дата приёма `YYYY-MM-DD` или Excel serial number |
| `birth_year` | Нет | Год рождения (1900–текущий) |
| `position` | Нет | Должность |
| `department` | Нет | Отдел |
| `responsibility_area` | Нет | Зона ответственности (только для org_admin) |

**Что делает после создания пользователя:**
1. `auth.admin.createUser` с `email_confirm: true`
2. `profiles.upsert` — создаёт профиль
3. `rbac_user_roles.insert` — добавляет роль если `org_admin`
4. `org_members.insert` — привязывает к организации
5. Создаёт событие `briefing_events` типа `intro` (вводный инструктаж по ОТ)
6. Создаёт событие `fire_intro` (вводный по ПБ)
7. Создаёт событие `atz_intro` (вводный по АТЗ)
8. Отправляет письмо с логином/паролем через Resend

**Ответ (успех):**

```json
{
  "ok": true,
  "userId": "uuid",
  "role": "employee",
  "organization_id": "uuid",
  "hire_date": "2024-01-15",
  "warnings": []
}
```

**Переменные окружения:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_PUBLIC_ORIGIN`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_FROM_NAME`, `APP_URL`, `SUPER_ADMIN_EMAILS`

---

### `admin-create-user-with-courses`

**Назначение:** Создание пользователя и **одновременное назначение ему курсов** (маркетплейс / продажи). Используется суперадмином для быстрого предоставления доступа к платформе с курсами.

**Кто может вызывать:** только `super_admin`

**Входные параметры:**

```json
{
  "email": "student@example.com",
  "password": "Pass123!",
  "full_name": "Петров Пётр",
  "course_ids": ["uuid-курса-1", "uuid-курса-2"],
  "limit_access": true,
  "access_until": "2025-12-31T23:59:59Z"
}
```

| Поле | Обязателен | Описание |
|---|---|---|
| `email` | Да | Email пользователя |
| `password` | Да | Пароль |
| `full_name` | Нет | ФИО |
| `course_ids` | Нет | UUID опубликованных курсов |
| `limit_access` | Нет | Ограничить доступ по времени |
| `access_until` | Только если `limit_access: true` | ISO дата окончания доступа |

**Что делает:**
1. Создаёт/находит пользователя в auth (если уже существует — не меняет пароль)
2. Создаёт профиль с ролью `employee`
3. Для каждого курса создаёт запись в `assignments` (с `expires_at` если `limit_access`)
4. Отправляет письмо со списком курсов и данными входа

**Особенность:** Если пользователь уже существует — курсы добавляются к нему, пароль не сбрасывается.

**Ответ (успех):**

```json
{
  "ok": true,
  "user_id": "uuid",
  "user_created": true,
  "courses_granted": [{"id": "uuid", "title": "Название курса"}],
  "limit_access": true,
  "access_until": "2025-12-31T23:59:59Z",
  "email_sent": true
}
```

---

### `admin-delete-organization`

**Назначение:** Полное удаление организации из системы. Перед удалением отвязывает всех пользователей (устанавливает `organization_id = null`).

**Кто может вызывать:** только `super_admin`

**Входные параметры:**

```json
{
  "organization_id": "uuid-организации"
}
```

**Что делает:**
1. Проверяет существование организации
2. Считает количество привязанных пользователей
3. Обновляет всем пользователям `organization_id = null` (отвязывает)
4. Удаляет запись организации из `organizations`

**Ответ (успех):**

```json
{
  "ok": true,
  "organizationId": "uuid",
  "usersAffected": 42
}
```

> ⚠️ Пользователи **не удаляются**, только отвязываются от организации.

---

### `admin-delete-user`

**Назначение:** Удаление одного или нескольких пользователей из системы. Поддерживает одиночный и пакетный режим.

**Кто может вызывать:** `super_admin` (любых пользователей) или `org_admin` (только сотрудников своей организации, не может удалять других adminов)

**Входные параметры (одиночный):**

```json
{ "user_id": "uuid" }
```

**Пакетный режим:**

```json
{ "user_ids": ["uuid1", "uuid2"] }
```

**Что делает (для каждого пользователя):**
1. Проверяет, что нельзя удалить самого себя
2. Делает снимок данных в `briefing_events` (snapshot перед удалением — для аудита)
3. Удаляет из `org_members`
4. Удаляет из `rbac_user_roles`
5. Удаляет все `assignments` пользователя
6. Удаляет из `auth` через `auth.admin.deleteUser`
7. Удаляет профиль из `profiles`
8. Проверяет что профиль действительно исчез (eventual consistency)

**Ответ (успех, пакетный):**

```json
{
  "ok": true,
  "mode": "batch-delete",
  "total": 3,
  "successCount": 3,
  "failureCount": 0,
  "successes": [{"userId": "uuid"}],
  "failures": [],
  "warnings": []
}
```

---

### `admin-update-user`

**Назначение:** Обновление данных пользователя: пароль, ФИО, роль, зона ответственности, должность.

**Кто может вызывать:** `super_admin` (любых пользователей) или `org_admin` (только своей организации)

**Входные параметры:**

```json
{
  "user_id": "uuid",
  "password": "NewPass123!",
  "full_name": "Новое ФИО",
  "role": "org_admin",
  "responsibility_area": "Цех №2",
  "position": "Главный инженер"
}
```

| Поле | Обязателен | Описание |
|---|---|---|
| `user_id` | Да | UUID целевого пользователя |
| `password` | Нет | Новый пароль (через `auth.admin.updateUserById`) |
| `full_name` | Нет | Новое ФИО |
| `role` | Нет | Новая роль (`org_admin` / `employee`) |
| `responsibility_area` | Нет | Зона ответственности (только для org_admin) |
| `position` | Нет | Должность |

**При смене роли на `org_admin`:** добавляет запись в `rbac_user_roles`  
**При смене роли с `org_admin`:** удаляет из `rbac_user_roles`

---

## 2. Заявки и покупки

---

### `approve-access-request`

**Назначение:** Одобрение заявки на доступ к платформе (`access_requests`). Создаёт аккаунт пользователя и отправляет ему данные для входа.

**Кто может вызывать:** только `super_admin`

**Входные параметры:**

```json
{
  "request_id": "uuid-заявки"
}
```

**Что делает:**
1. Загружает заявку из `access_requests`
2. Генерирует безопасный пароль (14 символов: буквы + цифры + спецсимволы)
3. Создаёт пользователя в auth или обновляет пароль если уже существует
4. Создаёт/обновляет профиль с ролью `employee`
5. Обновляет заявку: `status = "approved"`, `approved_at`, `approved_by`
6. Отправляет письмо с данными входа через Resend

**Ответ (успех):**

```json
{
  "ok": true,
  "request_id": "uuid",
  "user_id": "uuid",
  "email": "user@example.com",
  "user_created": true
}
```

---

### `approve-course-purchase`

**Назначение:** Одобрение заявки на покупку курсов (`course_purchase_requests`). Создаёт аккаунт пользователя, назначает курсы и отправляет уведомление.

**Кто может вызывать:** только `super_admin`

**Входные параметры:**

```json
{
  "request_id": "uuid-заявки"
}
```

**Что делает:**
1. Загружает заявку из `course_purchase_requests`
2. Извлекает список курсов из `courses_data` (JSON-поле заявки)
3. Находит опубликованные курсы по их названиям в таблице `courses`
4. Создаёт/находит пользователя (по `contact_email`)
5. Создаёт профиль с ролью `employee`
6. Для каждого курса создаёт запись в `assignments` (`status: "assigned"`)
7. Обновляет заявку: `status = "approved"`
8. Отправляет письмо со списком доступных курсов

**Ответ (успех):**

```json
{
  "ok": true,
  "request_id": "uuid",
  "user_id": "uuid",
  "user_created": true,
  "courses_granted": ["Охрана труда", "Пожарная безопасность"],
  "email_sent": true
}
```

---

## 3. Сотрудники организации (Org)

---

### `org-create-employee`

**Назначение:** Создание сотрудника от имени org_admin. Аналог `admin-add-user` но только для org_admin и только с ролью `employee`.

**Кто может вызывать:** только `org_admin`

**Входные параметры:**

```json
{
  "email": "employee@company.com",
  "password": "Pass123!",
  "full_name": "Сидоров Сидор Сидорович",
  "hire_date": "2024-03-01",
  "birth_year": 1988,
  "position": "Слесарь",
  "department": "Цех №3"
}
```

**Что делает:**
1. Создаёт пользователя в auth
2. Создаёт профиль в `profiles` с `organization_id = orgId` вызывающего
3. Добавляет в `org_members`
4. Отправляет письмо с данными входа через Resend
5. Создаёт событие вводного инструктажа `intro` (ОТ)
6. Создаёт событие `fire_intro` (ПБ)
7. АТЗ инструктаж **не создаётся автоматически** — org_admin создаёт его вручную

**Ответ (успех):**

```json
{
  "ok": true,
  "user_id": "uuid",
  "email": "employee@company.com"
}
```

---

### `org-import-employees`

**Назначение:** Пакетный импорт сотрудников (например, из Excel). Создаёт до 5 пользователей параллельно, пропускает уже существующих.

**Кто может вызывать:** только `org_admin`

**Входные параметры:**

```json
{
  "employees": [
    {
      "email": "emp1@company.com",
      "login": "Иванов Иван",
      "hire_date": "2024-01-10",
      "birth_year": 1985,
      "position": "Токарь",
      "department": "Цех №1"
    }
  ]
}
```

| Поле | Обязателен | Описание |
|---|---|---|
| `email` | Да | Email сотрудника |
| `password` | Нет | Если не указан — генерируется автоматически (12–16 символов) |
| `login` | Нет | ФИО (используется как `full_name`) |
| `hire_date` | Нет | Дата приёма `YYYY-MM-DD` |
| `birth_year` | Нет | Год рождения |
| `position` | Нет | Должность |
| `department` | Нет | Отдел |

**Особенности:**
- Параллельность: 5 пользователей одновременно (`CONCURRENCY = 5`)
- Если email уже зарегистрирован — статус `"skipped"` (не ошибка)
- Resend отправляет с retry при 429 и 5xx (до 3 попыток с backoff 1/2/4 сек)
- Для каждого созданного сотрудника автоматически создаются события `intro`, `fire_intro`, `atz_intro`

**Ответ:**

```json
{
  "ok": true,
  "total": 10,
  "created": 8,
  "skipped": 2,
  "failed": 0,
  "results": [
    {"index": 0, "email": "emp1@company.com", "status": "created"},
    {"index": 1, "email": "exists@company.com", "status": "skipped", "reason": "already_exists"}
  ]
}
```

---

## 4. Инструктажи — Создание событий

---

### `org-create-atz-briefing-event`

**Назначение:** Создание события инструктажа по **антитеррористической защищённости (АТЗ)** типа `atz_instruction`. Org_admin назначает сотруднику конкретное занятие.

**Кто может вызывать:** `org_admin` (и выше: `admin`, `owner`, `super_admin`)

**Входные параметры:**

```json
{
  "employee_id": "uuid-сотрудника",
  "scheduled_at": "2025-06-15T09:00:00Z"
}
```

**Что делает:**
- Проверяет что сотрудник из той же организации
- Создаёт событие `briefing_events` с типом `atz_instruction`
- Сохраняет снимки ФИО, должности, отдела, года рождения сотрудника и инструктора

**Ответ:**

```json
{
  "ok": true,
  "event_id": "uuid",
  "briefing_type": "atz_instruction",
  "scheduled_at": "2025-06-15T09:00:00.000Z"
}
```

---

### `org-create-fire-briefing-event`

**Назначение:** Создание **внепланового или целевого** инструктажа по пожарной безопасности. Типы: `fire_unplanned` или `fire_targeted`.

**Кто может вызывать:** `org_admin` (и выше)

**Входные параметры:**

```json
{
  "employee_id": "uuid-сотрудника",
  "briefing_type": "fire_unplanned",
  "scheduled_at": "2025-06-20T10:00:00Z"
}
```

| `briefing_type` | Описание |
|---|---|
| `fire_unplanned` | Внеплановый инструктаж по ПБ |
| `fire_targeted` | Целевой инструктаж по ПБ |

---

### `org-create-labor-briefing-event`

**Назначение:** Создание **внепланового или целевого** инструктажа по **охране труда**. Типы: `labor_unplanned` или `labor_targeted`. Обязательно поле `reason` (основание проведения).

**Кто может вызывать:** `org_admin` (и выше)

**Входные параметры:**

```json
{
  "employee_id": "uuid-сотрудника",
  "briefing_type": "labor_unplanned",
  "scheduled_at": "2025-07-01T09:00:00Z",
  "reason": "Изменение технологического процесса на участке №2"
}
```

> Поле `reason` обязательно для обоих типов (`labor_unplanned` и `labor_targeted`).

---

### `create_next_fire_briefing_event`

**Назначение:** Автоматически создаёт **следующее событие ПБ** в цепочке после того, как предыдущее было закрыто и отмечено в журнале.

**Логика цепочки:**
- После закрытия `fire_intro` → создаётся `fire_primary` (на следующий день)
- После закрытия `fire_primary` → создаётся `fire_repeat` (через 6/12/24 месяца в зависимости от типа объекта)

**Кто может вызывать:** сотрудник (сам за себя) или org_admin той же организации

**Входные параметры:**

```json
{
  "employee_id": "uuid-сотрудника",
  "completed_type": "intro",
  "briefing_date": "2025-06-10"
}
```

| `completed_type` | Следующее событие |
|---|---|
| `"intro"` | `fire_primary` (через 1 день) |
| `"primary"` | `fire_repeat` (через 6/12/24 мес.) |

**Периодичность `fire_repeat`** зависит от `organizations.object_type`:
- `education`, `healthcare` → 6 месяцев
- `office` → 24 месяца
- прочие → 12 месяцев

---

### `update_briefing_event_schedule`

**Назначение:** Перенос даты/времени события инструктажа. Также позволяет указать/изменить место проведения.

**Кто может вызывать:** `org_admin` той же организации

**Входные параметры:**

```json
{
  "event_id": "uuid-события",
  "scheduled_at": "2025-08-15T09:00:00Z",
  "location": "Кабинет охраны труда, 2 этаж"
}
```

**Ограничения:**
- Только события со статусом `"assigned"` (ещё не подписанные)
- Только типы: `primary`, `repeat`, `fire_primary`, `fire_repeat`, `fire_unplanned`, `fire_targeted`, `labor_unplanned`, `labor_targeted`, `atz_primary`, `atz_repeat`
- Нельзя переносить `intro`-события (они фиксированы датой приёма)

---

## 5. Инструктажи — Подписание и журнал

---

### `sign_briefing_event`

**Назначение:** Главная функция подписи инструктажа сотрудником. Работает для всех видов инструктажей (ОТ, ПБ, АТЗ) и автоматически создаёт следующее событие в цепочке.

**Кто может вызывать:** только **сам сотрудник** (owner события)

**Входные параметры:**

```json
{
  "event_id": "uuid-события",
  "signature_text": "Иванов И.И."
}
```

**Поддерживаемые типы событий:**
- ОТ: `intro`, `primary`, `repeat`, `labor_unplanned`, `labor_targeted`
- ПБ: `fire_intro`, `fire_primary`, `fire_repeat`, `fire_unplanned`, `fire_targeted`
- АТЗ: `atz_intro`, `atz_primary`, `atz_repeat`, `atz_instruction`

**Что делает:**
1. Проверяет что событие принадлежит вызывающему (`employee_id === uid`)
2. Проверяет что дата события уже прошла (`scheduled_at <= now`)
3. Определяет домен журнала (`labor` / `fire` / `antiterror`)
4. Создаёт запись в `briefing_journal_entries` со всеми данными сотрудника и инструктора
5. Обновляет событие: `status = "closed"`, `employee_signed_at`, `journal_entry_id`
6. **Автоматически создаёт следующее событие** в цепочке:
   - `intro` → создаёт `primary` (ОТ, через 1 день)
   - `primary`/`repeat` → создаёт `repeat` (ОТ, через 6 месяцев)
   - `fire_intro` → создаёт `fire_primary` (ПБ, через 1 день)
   - `fire_primary` → создаёт `fire_repeat` (ПБ, через 6/12/24 мес.)
   - `atz_intro` → создаёт `atz_primary` (АТЗ, через 1 день)
   - `atz_primary` → создаёт `atz_repeat` (АТЗ, через 6/12/24 мес.)

**Особенность АТЗ:** при подписи сотрудником поле `instructor_signed_at` устанавливается сразу (MVP — без отдельной подписи инструктора).

**Ответ:**

```json
{
  "ok": true,
  "journal_entry_id": "uuid",
  "next_event": {
    "id": "uuid",
    "briefing_type": "primary",
    "scheduled_at": "2025-07-01T09:00:00.000Z"
  },
  "created_primary": true
}
```

---

### `sign_intro_briefing`

**Назначение:** Специализированная функция подписи **только вводного инструктажа (intro)** по охране труда. Упрощённая версия `sign_briefing_event` только для типа `intro`.

> Фактически дублирует часть логики `sign_briefing_event`. Может быть legacy-функцией.

**Кто может вызывать:** только сам сотрудник

**Входные параметры:**

```json
{
  "event_id": "uuid-события",
  "signature_text": "Иванов И.И."
}
```

**Что делает:**
1. Проверяет что тип события = `"intro"`
2. Создаёт запись в `briefing_journal_entries` (без `next_due_at`)
3. Закрывает событие: `status = "closed"`
4. Не создаёт следующее событие (в отличие от `sign_briefing_event`)

---

### `sign_briefing_journal_instructor`

**Назначение:** Подпись записи журнала инструктором. Подтверждает что инструктаж был проведён. Используется после того как сотрудник уже подписался.

**Кто может вызывать:** `org_admin` той же организации

**Входные параметры:**

```json
{
  "journal_entry_id": "uuid-записи-журнала"
}
```

**Что делает:**
1. Проверяет что запись принадлежит организации вызывающего
2. Проверяет что инструктор ещё не подписывался (`instructor_signed_at = null`)
3. Обновляет запись:
   - `instructor_id = uid`
   - `instructor_signed_at = now`
   - `instructor_signature_text = "Подтверждаю проведение инструктажа"`
   - `status = "approved"`

---

## 6. Инструктажи — Удаление

---

### `org-delete-briefing-event`

**Назначение:** Удаление события инструктажа из календаря. Можно удалить только ещё не подписанные события или события у удалённых сотрудников.

**Кто может вызывать:** `org_admin` той же организации

**Входные параметры:**

```json
{
  "event_id": "uuid-события"
}
```

**Ограничения:**
- Только события со статусом `"assigned"` (если сотрудник существует)
- Если сотрудник удалён (`employee_deleted_snapshot = true`) — можно удалить в любом статусе

---

### `org-delete-briefing-journal-entry`

**Назначение:** Удаление записи из журнала инструктажей. Для исправления ошибок (например, запись была создана случайно).

**Кто может вызывать:** `org_admin` той же организации

**Входные параметры:**

```json
{
  "journal_entry_id": "uuid-записи"
}
```

**Проверяет:** что сотрудник из записи принадлежит организации вызывающего.

---

## 7. Сертификаты

---

### `generate-certificate`

**Назначение:** Многофункциональная функция для работы с PDF-сертификатами. Поддерживает 3 режима: **генерация**, **скачивание** (получение подписанной ссылки), **удаление**.

**Кто может вызывать:** `org_admin` (для своей организации) или `super_admin`

#### Режим генерации (именной сертификат сотрудника)

```json
{
  "employee_id": "uuid-сотрудника",
  "course_id": "uuid-курса",
  "course_title": "Охрана труда"
}
```

**Что делает:**
1. Загружает данные сотрудника и организации
2. Генерирует PDF с шаблоном (`certificate_template.png` + шрифт `NotoSerif-Regular.ttf`)
3. Загружает PDF в Supabase Storage (bucket `certificates`)
4. Сохраняет запись в таблице `certificates`

#### Режим генерации (сертификат организации, тип `org_antiterror`)

```json
{
  "type": "org_antiterror",
  "organization_id": "uuid-организации",
  "course_id": "uuid-курса",
  "course_title": "Антитеррористическая подготовка"
}
```

Сохраняет в `org_certificates`.

#### Режим скачивания

```json
{
  "certificate_id": "uuid-сертификата",
  "action": "download"
}
```

Возвращает signed URL на 600 секунд для скачивания PDF из Storage.

#### Режим удаления

```json
{
  "action": "delete",
  "certificate_id": "uuid-сертификата",
  "certificate_type": "employee"
}
```

| `certificate_type` | Таблица |
|---|---|
| `"employee"` | `certificates` |
| `"org"` | `org_certificates` |

Удаляет файл из Storage и запись из БД.

**Шаблоны сертификатов:**
- `templates/ohranaTruda.ts` — охрана труда
- `templates/antiterror.ts` — антитеррористическая подготовка

---

## 8. Интеграции и синхронизация

---

### `generate-sync-token`

**Назначение:** Генерация токена синхронизации для организации. Токен используется для интеграции с 1С или другими внешними системами (передаётся в `sync-from-1c`).

**Кто может вызывать:** только `org_admin`

**Входные параметры:** тело не нужно (JWT достаточно)

**Что делает:**
1. Проверяет что вызывающий — `org_admin`
2. Вызывает PostgreSQL RPC `generate_sync_token` (через pgcrypto) или генерирует в Deno
3. Сохраняет токен в `organizations.sync_token` + `sync_token_created_at`

**Ответ:**

```json
{
  "ok": true,
  "token": "a3f8c2d1e4...",
  "org_id": "uuid-организации"
}
```

---

### `sync-from-1c`

**Назначение:** Принимает данные сотрудников от внешней системы (1С). Синхронизирует сотрудников: создаёт новых, обновляет существующих, деактивирует уволенных.

**Авторизация:** не JWT, а `Bearer <sync_token>` — токен из `organizations.sync_token`

**Входные параметры:**

```json
{
  "employees": [
    {
      "uid": "1C-идентификатор",
      "email": "emp@company.com",
      "full_name": "Кузнецов Алексей",
      "hire_date": "2023-05-01",
      "birth_year": 1990,
      "position": "Бухгалтер",
      "department": "Финансы",
      "is_active": true
    }
  ]
}
```

| Поле | Обязателен | Описание |
|---|---|---|
| `uid` | Да | Уникальный ID из 1С (`external_1c_id` в profiles) |
| `email` | Для новых | Email (нужен только при создании) |
| `is_active` | Нет | `false` = деактивировать сотрудника (по умолчанию `true`) |

**Логика:**
- **Новый** (по `external_1c_id` не найден): создаёт auth-пользователя с временным паролем + профиль
- **Существующий**: обновляет поля (`full_name`, `hire_date`, `birth_year`, `position`, `department`, `is_active`)
- **Email уже занят другим**: привязывает `external_1c_id` к существующему профилю

**После каждого запуска** пишет лог в таблицу `sync_log`.

**Ответ:**

```json
{
  "success": true,
  "created": 5,
  "updated": 12,
  "deactivated": 1,
  "total": 18,
  "errors": []
}
```

---

## 9. AI-чат

---

### `chat-proxy`

**Назначение:** Публичный прокси для AI-чата на лендинге. Перенаправляет сообщения в n8n webhook, возвращает ответ ИИ. Не требует авторизации Supabase.

**Авторизация:** секретный заголовок `x-chat-secret` (сравнивается с env `CHAT_SECRET`)

**Входные параметры:**

```json
{
  "message": "Как купить курс по охране труда?",
  "sessionId": "session-uuid",
  "userId": null
}
```

| Поле | Обязателен | Описание |
|---|---|---|
| `message` | Да | Сообщение пользователя |
| `sessionId` | Нет | ID сессии (генерируется автоматически если не передан) |
| `userId` | Нет | ID авторизованного пользователя (если есть) |

**Поток данных:**  
`Фронт → chat-proxy → n8n webhook → AI → n8n → chat-proxy → Фронт`

**Переменные окружения:**
- `CHAT_SECRET` — секрет для проверки запросов от фронта
- `N8N_WEBHOOK_URL` — URL вебхука n8n
- `N8N_WEBHOOK_SECRET` — секрет для аутентификации с n8n

**Ответ (успех):**

```json
{
  "reply": "Для покупки курса вы можете..."
}
```

---

## Переменные окружения (сводная таблица)

| Переменная | Используется в | Описание |
|---|---|---|
| `SUPABASE_URL` | Все функции | URL Supabase проекта |
| `SUPABASE_SERVICE_ROLE_KEY` | Все функции | Service Role ключ (обходит RLS) |
| `SUPABASE_ANON_KEY` | `generate-certificate` | Публичный ключ (для проверки JWT пользователей) |
| `APP_PUBLIC_ORIGIN` | Все функции с CORS | URL фронтенда (добавляется в CORS whitelist) |
| `APP_URL` | Функции с email | Базовый URL для ссылок в письмах |
| `RESEND_API_KEY` | Все email-функции | API ключ Resend для отправки писем |
| `RESEND_FROM_EMAIL` | Все email-функции | Email отправителя |
| `RESEND_FROM_NAME` | Все email-функции | Имя отправителя |
| `SUPER_ADMIN_EMAILS` | Admin-функции | Список email суперадминов через запятую |
| `CHAT_SECRET` | `chat-proxy` | Секрет для защиты чат-прокси |
| `N8N_WEBHOOK_URL` | `chat-proxy` | URL вебхука n8n |
| `N8N_WEBHOOK_SECRET` | `chat-proxy` | Секрет для аутентификации с n8n |

---

## Таблицы БД, с которыми работают функции

| Таблица | Функции |
|---|---|
| `profiles` | Все функции управления пользователями |
| `rbac_user_roles` | `admin-add-user`, `admin-delete-user`, `admin-update-user`, `approve-*` |
| `organizations` | `admin-delete-organization`, `generate-sync-token`, `sync-from-1c`, `create_next_fire_briefing_event` |
| `org_members` | `admin-add-user`, `admin-delete-user`, `org-create-employee`, `org-import-employees`, `sync-from-1c` |
| `assignments` | `admin-create-user-with-courses`, `admin-delete-user`, `approve-course-purchase` |
| `courses` | `admin-create-user-with-courses`, `approve-course-purchase` |
| `access_requests` | `approve-access-request` |
| `course_purchase_requests` | `approve-course-purchase` |
| `briefing_events` | `admin-add-user`, `admin-delete-user`, `org-create-employee`, `org-import-employees`, `org-create-*-briefing-event`, `org-delete-briefing-event`, `sign_briefing_event`, `sign_intro_briefing`, `create_next_fire_briefing_event`, `update_briefing_event_schedule` |
| `briefing_journal_entries` | `sign_briefing_event`, `sign_intro_briefing`, `sign_briefing_journal_instructor`, `org-delete-briefing-journal-entry` |
| `certificates` | `generate-certificate` |
| `org_certificates` | `generate-certificate` |
| `sync_log` | `sync-from-1c` |

---

## Схема ролей и доступа

```
super_admin
├── admin-add-user ✓
├── admin-create-user-with-courses ✓
├── admin-delete-organization ✓
├── admin-delete-user ✓
├── admin-update-user ✓
├── approve-access-request ✓
├── approve-course-purchase ✓
└── generate-certificate ✓ (любая организация)

org_admin
├── admin-add-user ✓ (только своя организация)
├── admin-delete-user ✓ (только сотрудники, не другие admin)
├── admin-update-user ✓ (только своя организация)
├── generate-sync-token ✓
├── generate-certificate ✓ (только своя организация)
├── org-create-employee ✓
├── org-import-employees ✓
├── org-create-*-briefing-event ✓ (для сотрудников своей организации)
├── org-delete-briefing-event ✓
├── org-delete-briefing-journal-entry ✓
├── sign_briefing_journal_instructor ✓
└── update_briefing_event_schedule ✓

employee (сотрудник)
├── sign_briefing_event ✓ (только свои события)
├── sign_intro_briefing ✓ (только своё intro-событие)
└── create_next_fire_briefing_event ✓ (только для себя)

public (без авторизации)
└── chat-proxy ✓ (только с x-chat-secret)

1C / внешние системы
└── sync-from-1c ✓ (только с sync_token организации)
```
