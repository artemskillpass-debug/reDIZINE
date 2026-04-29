# SkillPass backend — обзор сервера (Go)

Документ описывает структуру репозитория `backend/`, слои архитектуры, точку входа, маршруты HTTP, авторизацию, конфигурацию и сопутствующие артефакты. Актуально для кода в `e:\SkillPass\backend`.

---

## 1. Стек и роль сервера

| Компонент | Технология |
|-----------|------------|
| Язык | Go 1.25 (`go.mod`: модуль `skillpass-backend`) |
| HTTP | [Echo v4](https://github.com/labstack/echo) |
| БД | PostgreSQL через [pgx/v5](https://github.com/jackc/pgx) (`pgxpool`) |
| Миграции | [goose v3](https://github.com/pressly/goose) |
| Аутентификация | JWT (HS256), `github.com/golang-jwt/jwt/v5` |
| Конфиг | Переменные окружения + опционально `.env` (`joho/godotenv`) |
| Хеширование паролей | `golang.org/x/crypto` (в слое use case / репозитория) |

Сервер реализует REST-подобный API в стиле Supabase Edge Functions: префикс **`/functions/v1`** для основной части методов, плюс отдельные публичные маршруты (`/healthz`, `/auth/login`, статика файлов).

---

## 2. Дерево проекта (логическое)

```
backend/
├── cmd/
│   ├── api/main.go          # единственная точка входа HTTP-сервера
│   └── migrate/main.go      # CLI миграций (goose)
├── migrations/              # SQL-миграции goose
├── internal/
│   ├── config/              # загрузка конфигурации из env
│   ├── auth/                # JWT: выпуск/разбор токена, тип Principal
│   ├── domain/              # доменные типы, роли, ID (без зависимостей от БД)
│   ├── application/
│   │   ├── dto/             # входы/выходы use case (application DTO)
│   │   └── usecase/         # бизнес-логика + интерфейсы портов
│   │       └── stub/        # заглушки, если нет БД или ошибка подключения
│   ├── adapters/
│   │   ├── postgres/        # реализация репозиториев (SQL)
│   │   └── storage/         # локальное хранение файлов (сертификаты, материалы и т.д.)
│   └── transport/http/
│       ├── handler/         # HTTP handlers (Echo), привязка к use case
│       ├── middleware/      # JWT middleware, извлечение Principal
│       ├── mapper/          # преобразование HTTP DTO ↔ application DTO
│       └── dto/             # тела запросов/ответов на границе HTTP
├── Dockerfile               # сборка api + migrate, старт: migrate up → api
├── docker-compose.yml       # локальный Postgres и сервис backend
├── Makefile                 # migrate-up/down/status, build, compose
├── .env.example             # пример переменных окружения
├── README.md, ARCHITECTURE.md, FRONTEND_AUTH.md, BACKEND_TODO.md
```

**Слои (упрощённо):**

1. **transport/http** — маршруты, JSON, коды ответов, извлечение `CurrentCaller` из JWT.
2. **application/usecase** — сценарии; зависят от интерфейсов репозиториев (описаны рядом или в том же пакете).
3. **adapters/postgres** — конкретные запросы к БД.
4. **domain** — общие типы (`domain.ID`, роли пользователей и т.д.).

---

## 3. Точка входа и сборка зависимостей

Файл: `cmd/api/main.go`.

Последовательность:

1. `config.Load()` — читает env (и при наличии `.env`).
2. Для каждой «вертикали» вызывается `build*UseCase(cfg)` — создаётся либо **реальный сервис** с `pgxpool` и `postgres.New*Repository`, либо **stub** из `internal/application/usecase/stub`, если:
   - `DATABASE_URL` пустой, или
   - не удалось создать pool / `Ping` не прошёл, или
   - для auth: дополнительно пустой `AUTH_JWT_SECRET`.
3. Создаются **handlers** (`httphandler.New*Handler(...)`).
4. Настраивается Echo: `Recover`, `RequestLogger`.
5. Регистрируются маршруты (см. раздел 5).
6. `e.Start(cfg.App.HTTPAddr)` — адрес по умолчанию **`:8080`** (`HTTP_ADDR`).

**Важно:** для многих подсистем создаётся **отдельный** пул соединений к БД (не один общий singleton pool). Это упрощает код `build*`, но увеличивает число соединений к Postgres при полной нагрузке — при настройке продакшена имеет смысл учитывать лимиты пула.

---

## 4. Конфигурация (переменные окружения)

Источник: `internal/config/config.go`, пример: `backend/.env.example`.

| Переменная | Назначение |
|------------|------------|
| `HTTP_ADDR` | Адрес прослушивания (по умолчанию `:8080`) |
| `DATABASE_URL` | DSN PostgreSQL |
| `DATABASE_PING_TIMEOUT_SECONDS` | Таймаут ping при проверке БД в `build*` и в `cmd/migrate` |
| `MIGRATIONS_DIR` | Каталог миграций для бинарника migrate (по умолчанию `migrations`) |
| `AUTH_JWT_SECRET` | Секрет подписи JWT; **если пусто** — см. раздел 6 |
| `AUTH_JWT_ISSUER` | Issuer JWT (по умолчанию `skillpass-backend`) |
| `SYSTEM_REVIEWER_ID` | ID пользователя-системы для сценариев согласования (domain.ID) |
| `APP_PUBLIC_BASE_URL` | Публичный URL API для ссылок в файлах/письмах |
| `CERTIFICATES_DIR`, `COURSE_MATERIALS_DIR`, `DOCUMENTS_DIR`, `AVATARS_DIR` | Каталоги на диске для файлов |
| `CHAT_SECRET` | Секрет заголовка `x-chat-secret` для `/functions/v1/chat-proxy` |
| `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET` | Внешний webhook для чата (use case `ChatService`) |

---

## 5. Маршруты HTTP

Ниже базовый путь для API: **`/functions/v1`** (группа `api` в `main.go`). Исключения перечислены отдельно.

### 5.1 Без префикса `/functions/v1` (корень приложения)

| Метод | Путь | Назначение | Защита |
|-------|------|------------|--------|
| GET | `/healthz` | Проверка живости + UTC время | Публично |
| GET | `/files/certificates`, `/files/course-materials`, `/files/documents`, `/files/avatars` | Раздача статики из каталогов из конфига | Публично (по URL) |
| POST | `/auth/login` | Логин, выдача JWT | Публично |
| POST | `/functions/v1/chat-proxy` | Прокси чата к n8n, проверка `x-chat-secret` | Не JWT; свой секрет |
| POST | `/functions/v1/sync-from-1c` | Синхронизация из 1С, токен в `Authorization: Bearer` | Не JWT группы; токен синка в use case |

### 5.2 Группа `/functions/v1` и JWT

Регистрация:

```go
api := e.Group("/functions/v1")
if cfg.Auth.JWTSecret != "" {
    api.Use(httpmiddleware.RequireAuth(auth.NewService(...)))
}
```

- Если **`AUTH_JWT_SECRET` задан** — на **все** маршруты группы `api` вешается middleware `RequireAuth`: нужен заголовок `Authorization: Bearer <token>`.
- Если секрет **пустой** — middleware **не подключается**, и вся группа `/functions/v1` остаётся **без JWT** (удобно для отладки, **небезопасно** для продакшена).

Обработчики всё равно передают `currentCaller(c)` в use case: без JWT контекст principal пустой (`internal/transport/http/handler/helpers.go`).

### 5.3 Таблица эндпоинтов под `/functions/v1`

Префикс в таблице опущен: все пути ниже — относительно **`/functions/v1`**.

#### Пользователи и админка (handler `users.go` → `UserUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/admin-add-user` | `AdminAddUser` |
| POST | `/admin-create-user-with-courses` | `AdminCreateUserWithCourses` |
| POST | `/admin-delete-user` | `AdminDeleteUser` |
| POST | `/admin-delete-organization` | `AdminDeleteOrganization` |
| POST | `/admin-update-user` | `AdminUpdateUser` |
| POST | `/org-create-employee` | `OrgCreateEmployee` |
| POST | `/org-import-employees` | `OrgImportEmployees` |
| POST | `/approve-access-request` | `ApproveAccessRequest` |
| POST | `/approve-course-purchase` | `ApproveCoursePurchase` |

#### Заявки (`requests.go` → `RequestsUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/reject-access-request` | `RejectAccessRequest` |
| DELETE | `/access-requests/:id` | `DeleteAccessRequest` |
| POST | `/course-purchase-requests` | `CreateCoursePurchaseRequest` |
| PATCH | `/course-purchase-requests/:id/status` | `UpdateCoursePurchaseRequestStatus` |
| DELETE | `/course-purchase-requests/:id` | `DeleteCoursePurchaseRequest` |
| POST | `/integration-requests` | `CreateIntegrationRequest` |
| PATCH | `/integration-requests/:id` | `UpdateIntegrationRequest` |
| DELETE | `/integration-requests/:id` | `DeleteIntegrationRequest` |

#### Интеграции (`integrations.go` → `IntegrationUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/generate-sync-token` | `GenerateSyncToken` |
| PATCH | `/sync-log/:id` | `UpdateSyncLog` |

*(См. также `POST /functions/v1/sync-from-1c` вне группы с тем же префиксом — зарегистрирован на корневом Echo.)*

#### Инструктажи (`briefings.go` → `BriefingUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/org-create-fire-briefing-event` | `CreateBriefingEvent` |
| POST | `/org-create-labor-briefing-event` | `CreateBriefingEvent` |
| POST | `/org-create-atz-briefing-event` | `CreateBriefingEvent` |
| POST | `/org-delete-briefing-event` | `DeleteBriefingEvent` |
| POST | `/org-delete-briefing-journal-entry` | `DeleteBriefingJournalEntry` |
| POST | `/sign_briefing_event` | `SignBriefingEvent` |
| POST | `/sign_briefing_journal_instructor` | `SignBriefingJournalInstructor` |
| POST | `/update_briefing_event_schedule` | `UpdateBriefingEventSchedule` |

#### Сертификаты (`certificates.go` → `CertificateUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/generate-certificate` | `GenerateCertificate` |

#### Обучение (`learning.go` → `LearningUseCase`)

Курсы, секции, видео, тесты, назначения, прогресс, журнал:

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/courses` | `CreateCourse` |
| PATCH | `/courses/:id` | `UpdateCourse` |
| DELETE | `/courses/:id` | `DeleteCourse` |
| GET | `/courses/:id` | `GetCourse` |
| GET | `/courses/:id/sections` | `ListCourseSections` |
| GET | `/courses/:id/videos` | `ListCourseVideos` |
| GET | `/courses/:id/tests` | `ListCourseTests` |
| POST | `/course-sections` | `CreateCourseSection` |
| PATCH | `/course-sections/:id` | `UpdateCourseSection` |
| DELETE | `/course-sections/:id` | `DeleteCourseSection` |
| POST | `/course-section-materials` | `CreateCourseSectionMaterial` |
| DELETE | `/course-section-materials/:id` | `DeleteCourseSectionMaterial` |
| GET | `/course-section-materials/:id/download` | `DownloadCourseSectionMaterial` |
| POST | `/course-videos` | `CreateCourseVideo` |
| PATCH | `/course-videos/:id` | `UpdateCourseVideo` |
| DELETE | `/course-videos/:id` | `DeleteCourseVideo` |
| POST | `/tests` | `CreateCourseTest` |
| PATCH | `/tests/:id` | `UpdateCourseTest` |
| DELETE | `/tests/:id` | `DeleteCourseTest` |
| POST | `/assignments` | `CreateAssignment` |
| POST | `/assignments/bulk` | `BulkCreateAssignments` |
| PATCH | `/assignments/bulk-reset` | `BulkResetAssignments` |
| PATCH | `/assignments/:id` | `UpdateAssignment` |
| DELETE | `/assignments/:id` | `DeleteAssignment` |
| POST | `/test-results` | `CreateTestResult` |
| POST | `/video-progress` | `CreateVideoProgress` |
| POST | `/video-progress/upsert` | `UpsertVideoProgress` |
| POST | `/journal-entries` | `CreateJournalEntry` |
| POST | `/journal-entries/bulk-approve` | `BulkApproveJournalEntries` |
| PATCH | `/journal-entries/:id` | `UpdateJournalEntry` |
| DELETE | `/journal-entries/:id` | `DeleteJournalEntry` |

#### Организации и профили (`organization.go` → `OrganizationUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/organizations` | `CreateOrganization` |
| PATCH | `/organizations/:id` | `UpdateOrganization` |
| POST | `/profiles` | `CreateProfile` |
| PATCH | `/profiles/:id` | `UpdateProfile` |
| PATCH | `/profiles/bulk-update` | `BulkUpdateProfiles` |
| DELETE | `/profiles/:id` | `DeleteProfile` |
| POST | `/org-admin-organizations` | `CreateOrgAdminOrganizations` |
| DELETE | `/org-admin-organizations` | `DeleteOrgAdminOrganizations` |

#### Маркетплейс (`marketplace.go` → `MarketplaceUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/marketplace-items` | `CreateMarketplaceItem` |
| PATCH | `/marketplace-items/:id` | `UpdateMarketplaceItem` |
| DELETE | `/marketplace-items/:id` | `DeleteMarketplaceItem` |
| POST | `/marketplace-orders` | `CreateMarketplaceOrder` |
| PATCH | `/marketplace-orders/:id/status` | `UpdateMarketplaceOrderStatus` |
| PATCH | `/marketplace-orders/:id/cancel` | `CancelMarketplaceOrder` |
| PATCH | `/marketplace-orders/:id/confirm` | `ConfirmMarketplaceOrder` |
| POST | `/products` | `CreateProduct` |
| PATCH | `/products/:id` | `UpdateProduct` |
| DELETE | `/products/:id` | `DeleteProduct` |

#### Операции / журналы / НС (`operations.go` → `OperationsUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/training-events` | `CreateTrainingEvent` |
| PATCH | `/training-events/:id` | `UpdateTrainingEvent` |
| DELETE | `/training-events/:id` | `DeleteTrainingEvent` |
| POST | `/journal-requests` | `CreateJournalRequest` |
| PATCH | `/journal-requests/:id/approve` | `UpdateJournalRequestStatus` |
| PATCH | `/journal-requests/:id/reject` | `UpdateJournalRequestStatus` |
| DELETE | `/journal-requests/:id` | `DeleteJournalRequest` |
| POST | `/labor-incident-journal-entries` | `CreateLaborIncidentJournalEntry` |
| PATCH | `/labor-incident-journal-entries/:id` | `UpdateLaborIncidentJournalEntry` |
| DELETE | `/labor-incident-journal-entries/:id` | `DeleteLaborIncidentJournalEntry` |

#### Хранилище и документы (`storage.go` → `StorageUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/storage/upload` | `Upload` |
| POST | `/storage/signed-url` | `SignedURL` |
| DELETE | `/storage/object` | `DeleteObject` |
| POST | `/documents` | `CreateDocument` |
| DELETE | `/documents/:id` | `DeleteDocument` |
| POST | `/avatar-upload` | `UploadAvatar` |

#### Прочее (`misc.go` → `MiscUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| POST | `/marketplace-categories` | `CreateMarketplaceCategory` |
| PATCH | `/marketplace-categories/:id` | `UpdateMarketplaceCategory` |
| DELETE | `/marketplace-categories/:id` | `DeleteMarketplaceCategory` |
| POST | `/category-recommendations` | `CreateCategoryRecommendation` |
| DELETE | `/category-recommendations/:id` | `DeleteCategoryRecommendation` |
| POST | `/product-reviews` | `CreateProductReview` |
| POST | `/check-ups` | `CreateCheckUp` |
| POST | `/course-pricing` | `UpsertCoursePricing` |
| POST | `/industrial-safety-pricing` | `UpsertIndustrialSafetyPricing` |

#### Аутентификация (`auth.go` → `AuthUseCase`)

| Метод | Путь | Handler |
|-------|------|---------|
| GET | `/auth/me` | `Me` |

#### Чтение списков (`read.go` → `ReadUseCase`)

Специализированные GET с query-параметрами (фильтры см. в `read.go`):

| Метод | Путь | Handler |
|-------|------|---------|
| GET | `/organizations` | `Organizations` |
| GET | `/users` | `Users` |
| GET | `/access-requests` | `AccessRequests` |
| GET | `/journal-requests` | `JournalRequests` |
| GET | `/courses` | `Courses` |
| GET | `/tests` | `Tests` |
| GET | `/marketplace-items` | `MarketplaceItems` |
| GET | `/marketplace-orders` | `MarketplaceOrders` |
| GET | `/briefing-events` | `BriefingEvents` |
| GET | `/briefing-journal-entries` | `BriefingJournalEntries` |
| GET | `/companies` | `Organizations` (алиас) |

#### Универсальный каталог (`catalog.go` + `ReadUseCase.ListCatalog`)

Один handler-фабрика: `CatalogHandler.Resource(resourceName, currentOnly)`. Маршруты GET; данные и фильтры унифицированы через `CatalogListInput` (query: `id`, `organization_id`, `user_id`, `course_id`, и др. — см. `catalog.go`).

Примеры путей и внутреннего имени ресурса:

| HTTP GET путь | `resource` в `ListCatalog` |
|---------------|----------------------------|
| `/profile` | `profiles` (`currentOnly=true` — «текущий» профиль) |
| `/profiles` | `profiles` |
| `/documents` | `documents` |
| `/assignments` | `assignments` |
| `/test-results` | `test-results` |
| `/video-progress` | `video-progress` |
| `/training-events` | `training-events` |
| `/training-event-attendees` | `training-event-attendees` |
| `/labor-incident-journal-entries` | `labor-incident-journal-entries` |
| `/course-sections` | `course-sections` |
| `/course-videos` | `course-videos` |
| `/course-section-materials` | `course-section-materials` |
| `/journal`, `/journal-entries` | `journal-entries` |
| `/check-ups` | `check-ups` |
| `/industry-required-categories` | `industry-required-categories` |
| `/category-recommendations` | `category-recommendations` |
| `/recommendation-items` | `recommendation-items` |
| `/recommendation-organizations` | `recommendation-organizations` |
| `/marketplace-categories` | `marketplace-categories` |
| `/products` | `products` |
| `/product-reviews` | `product-reviews` |
| `/certificates` | `certificates` |
| `/org-certificates` | `org-certificates` |
| `/integration-requests` | `integration-requests` |
| `/sync-log` | `sync-log` |
| `/journal-help-videos` | `journal-help-videos` |
| `/org-admin-organizations` | `org-admin-organizations` |
| `/course-pricing` | `course-pricing` |
| `/industrial-safety-pricing` | `industrial-safety-pricing` |
| `/course-purchase-requests` | `course-purchase-requests` |

Реализация выборок по ресурсам — в `internal/adapters/postgres/catalog.go` (большой `switch` по `input.Resource`).

---

## 6. Авторизация и контекст вызывающего

### JWT

- Сервис: `internal/auth/service.go` — `IssueAccessToken`, `ParseAccessToken` (HS256).
- Claims: `user_id`, `email`, `role`, `organization_id` (`internal/auth/service.go`).
- Principal: `internal/auth/principal.go`.

### Middleware

- `internal/transport/http/middleware/auth.go` — `RequireAuth`: проверка `Authorization: Bearer`, парсинг токена, сохранение в контекст Echo под ключом `principal`.
- Вспомогательная функция `PrincipalFromContext` используется в `currentCaller` для передачи в use case как `appdto.CurrentCaller`.

### Логин

- `POST /auth/login` обрабатывается вне группы `api`; реализация сценария — `AuthUseCase` (реальный сервис или stub).

### Особые маршруты

- **Чат:** `POST /functions/v1/chat-proxy` — не JWT; проверяется `CHAT_SECRET` через заголовок `x-chat-secret` (`handler/chat.go`).
- **1С:** `POST /functions/v1/sync-from-1c` — не через JWT middleware; авторизация через токен синхронизации в теле/логике use case (`integrations.go` + mapper).

---

## 7. Ошибки и формат ответов

- Успех: обычно `200` + JSON из use case (`writeJSON` в `helpers.go`).
- Ошибки бизнес-логики: `writeError` возвращает JSON с полями вроде `ok`, `where`, `error` (см. `internal/transport/http/dto/common.go` и использование в handlers).

---

## 8. Миграции базы данных

- Каталог: `backend/migrations/`.
- Запуск: `go run ./cmd/migrate` с флагами `-command`, `-dir`, `-timeout` (см. `cmd/migrate/main.go`).
- В Docker-образе при старте контейнера: сначала `/app/migrate -command up`, затем `/app/api` (`Dockerfile`).

Файлы на момент описания: baseline и auth-слой (`000001_*`, `000002_*`).

---

## 9. Доменные пакеты

`internal/domain/`:

- `common.go` — общие примитивы.
- `identity.go` — пользователи, роли.
- `learning.go`, `marketplace.go`, `requests.go`, `documents.go`, `safety.go` — сущности предметной области.

Используются в DTO и в мапперах, без прямого импорта Echo.

---

## 10. Интерфейсы use case (контракты API приложения)

Центральный файл: `internal/application/usecase/interfaces.go` — перечислены все порты: `UserUseCase`, `AuthUseCase`, `IntegrationUseCase`, `BriefingUseCase`, `CertificateUseCase`, `LearningUseCase`, `OrganizationUseCase`, `MarketplaceUseCase`, `OperationsUseCase`, `StorageUseCase`, `RequestsUseCase`, `MiscUseCase`, `ReadUseCase`.

Реализации: `*_service.go` в том же пакете; заглушки: `stub/*.go`.

---

## 11. Тесты

В репозитории есть тесты, например:

- `internal/transport/http/handler/learning_test.go`, `read_test.go`
- `internal/application/usecase/learning_service_test.go`, `read_service_test.go`

Запуск: `go test ./...` из каталога `backend/`.

---

## 12. Связанные документы в репозитории

| Файл | Содержание |
|------|------------|
| `backend/ARCHITECTURE.md` | Архитектурные заметки по проекту |
| `backend/README.md` | Запуск и общая информация |
| `backend/FRONTEND_AUTH.md` | Контракт авторизации для фронтенда |
| `MWP/report/BACKEND_HTTP_ENDPOINTS.md` | Сводка эндпоинтов (может пересекаться с этим документом) |

---

## 13. Краткая схема потока запроса

```
HTTP → Echo Router → [Optional JWT Middleware] → Handler
    → bind/query → appdto + CurrentCaller
    → UseCase → (Postgres Repository | Storage adapter)
    → JSON ответ
```

Этот документ фиксирует **где** объявлены маршруты (`cmd/api/main.go`), **где** лежит логика (**usecase** + **postgres**), и **как** подключается безопасность (**middleware** + отдельные секреты для чата/1С).
