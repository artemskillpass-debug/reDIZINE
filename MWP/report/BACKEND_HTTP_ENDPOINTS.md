# HTTP API бэкенда SkillPass (Go / Echo)

**Источник:** единственная точка регистрации маршрутов — `backend/cmd/api/main.go`.  
**Стек:** Echo v4, JWT через `internal/transport/http/middleware/auth.go`.

**Важно про авторизацию группы `/functions/v1/*`:** middleware `RequireAuth` подключается **только если** задана переменная окружения `AUTH_JWT_SECRET` (непустая строка). Если секрет пустой, маршруты группы регистрируются **без** проверки JWT (см. условие в `main.go`). В штатной конфигурации с секретом для защищённых эндпоинтов нужен заголовок `Authorization: Bearer <access_token>`.

---

## Сводная таблица эндпоинтов

| Метод | Путь | Защита / особенности |
|------|------|----------------------|
| GET | `/healthz` | Публично. Проверка живости сервиса (JSON: `ok`, `time`). |
| GET | `/files/certificates/*` | Раздача статики из каталога `CERTIFICATES_DIR` (не JSON API). |
| POST | `/auth/login` | Публично. Выдача токена после успешного логина. |
| POST | `/functions/v1/chat-proxy` | Заголовок `x-chat-secret` (должен совпадать с `CHAT_SECRET`), тело JSON. Не JWT. |
| POST | `/functions/v1/sync-from-1c` | Синхронизация с 1С; токен синхронизации передаётся как `Bearer` в `Authorization` (разбор в `IntegrationHandler.SyncFrom1C`). Не входит в JWT-группу. |
| POST | `/functions/v1/admin-add-user` | JWT (если включён middleware). |
| POST | `/functions/v1/admin-create-user-with-courses` | JWT. |
| POST | `/functions/v1/admin-delete-user` | JWT. |
| POST | `/functions/v1/admin-delete-organization` | JWT. |
| POST | `/functions/v1/admin-update-user` | JWT. |
| POST | `/functions/v1/org-create-employee` | JWT. |
| POST | `/functions/v1/org-import-employees` | JWT. |
| POST | `/functions/v1/approve-access-request` | JWT. |
| POST | `/functions/v1/approve-course-purchase` | JWT. |
| POST | `/functions/v1/generate-sync-token` | JWT. Генерация токена для синка (не путать с вызовом `sync-from-1c`). |
| POST | `/functions/v1/org-create-fire-briefing-event` | JWT. Обработчик: `BriefingHandler.CreateBriefingEvent`. |
| POST | `/functions/v1/org-create-labor-briefing-event` | JWT. Тот же обработчик `CreateBriefingEvent`. |
| POST | `/functions/v1/org-create-atz-briefing-event` | JWT. Тот же обработчик `CreateBriefingEvent`. |
| POST | `/functions/v1/org-delete-briefing-event` | JWT. |
| POST | `/functions/v1/org-delete-briefing-journal-entry` | JWT. |
| POST | `/functions/v1/sign_briefing_event` | JWT. |
| POST | `/functions/v1/sign_briefing_journal_instructor` | JWT. |
| POST | `/functions/v1/update_briefing_event_schedule` | JWT. |
| POST | `/functions/v1/generate-certificate` | JWT. |
| GET | `/functions/v1/auth/me` | JWT. Текущий пользователь по токену (`AuthHandler.Me`). |

**Итого:** 1 GET (`/healthz`) + раздача статики `/files/certificates` + 1 GET в API (`/functions/v1/auth/me`) + **21 POST** с путём, начинающимся на `/functions/v1/` (включая `chat-proxy` и `sync-from-1c`, зарегистрированные на корневом роутере, и 19 POST внутри JWT-группы) + 1 POST `/auth/login`. **Все эти маршруты задаются в одном файле `main.go`.**

---

## Группировка по назначению

### Служебные и статика

- **`GET /healthz`** — health-check для оркестраторов и мониторинга.
- **`GET /files/certificates/...`** — отдача файлов сертификатов с диска (`e.Static`).

### Аутентификация

- **`POST /auth/login`** — вход, ответ с JWT (реализация: `AuthHandler.Login`).
- **`GET /functions/v1/auth/me`** — профиль по access token (`AuthHandler.Me`).

### Интеграции (1С, синк)

- **`POST /functions/v1/sync-from-1c`** — приём данных синхронизации; авторизация через bearer-токен синка (см. handler).
- **`POST /functions/v1/generate-sync-token`** — выпуск токена для синка (под JWT, если middleware включён).

### Пользователи и организации (админ / орг)

Обработчик: `UserHandler` (`internal/transport/http/handler/users.go`).

- `POST .../admin-add-user`
- `POST .../admin-create-user-with-courses`
- `POST .../admin-delete-user`
- `POST .../admin-delete-organization`
- `POST .../admin-update-user`
- `POST .../org-create-employee`
- `POST .../org-import-employees`
- `POST .../approve-access-request`
- `POST .../approve-course-purchase`

### Брифинги

Обработчик: `BriefingHandler` (`internal/transport/http/handler/briefings.go`). Три пути создания событий ведут в **один** метод `CreateBriefingEvent` (различается контекстом/типом в теле запроса на уровне use case).

- `POST .../org-create-fire-briefing-event`
- `POST .../org-create-labor-briefing-event`
- `POST .../org-create-atz-briefing-event`
- `POST .../org-delete-briefing-event`
- `POST .../org-delete-briefing-journal-entry`
- `POST .../sign_briefing_event`
- `POST .../sign_briefing_journal_instructor`
- `POST .../update_briefing_event_schedule`

### Сертификаты

- **`POST /functions/v1/generate-certificate`** — `CertificateHandler.GenerateCertificate`.

### Чат-прокси (n8n / webhook)

- **`POST /functions/v1/chat-proxy`** — проксирование к внешнему webhook; секрет `x-chat-secret`, не стандартный JWT (`ChatHandler.Proxy`).

---

## Замечания для фронта и интеграций

1. **Префикс совместимости с Supabase:** бизнес-эндпоинты лежат под `/functions/v1/...`, как в прежних Edge Functions.
2. **CORS:** глобальный CORS middleware в `main.go` не подключён; обработчики `chat-proxy` и `sync-from-1c` частично выставляют заголовки для `OPTIONS` внутри себя — при необходимости уточняйте поведение браузерных preflight на вашем окружении.
3. **Stub-режим:** при отсутствии `DATABASE_URL` или ошибке подключения к PostgreSQL часть use case подменяется заглушками (`stub`); это влияет на фактическое поведение, но **не меняет список URL**.

---

*Документ сформирован по состоянию кода в репозитории; при добавлении маршрутов обновляйте `cmd/api/main.go` и этот файл.*
