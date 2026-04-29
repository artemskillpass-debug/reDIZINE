# Backend TODO — что осталось реализовать после миграции с Supabase

> **Кому:** разработчику Go-бэкенда (`backend/`).
> **Откуда:** реальный скан фронта по состоянию на 2026-04-19.
> **Цель:** закрыть все `notImplemented(...)` во фронте и переключить
> приложение на 100% самописный backend.
>
> Сопутствующие документы:
>
> - `report/BACKEND_HTTP_ENDPOINTS.md` — что уже реализовано (21 POST + auth).
> - `report/PENDING_BACKEND_ENDPOINTS.md` — реестр TODO (короткие формулировки).
> - `report/MIGRATION_SPEC.md` — правила миграции, helpers (`apiClient`,
>   `notImplemented`, `handleApiError`, `notify`).

---

## TL;DR — текущий статус

| Метрика | Значение |
|---|---|
| Транспорт `supabase-js` (импорты, вызовы `supabase.*`, storage) | **0 файлов** — выпилен полностью |
| READ-операции через `@/shared/api/backendReads.ts` | **готовы** |
| Файлов фронта, ожидающих backend write-эндпоинты | **31** |
| Точек вызова `notImplemented(...)` (без helper'а) | **104** |
| Уникальных endpoint'ов, которые надо написать | **~80** |
| Категорий | **11** |

Когда все `notImplemented(...)` уйдут — фронт станет полностью рабочим без
заглушек. Файл `MWP/src/lib/notImplemented.ts` после этого можно удалить.

---

## Конвенции для всех новых эндпоинтов

1. **Префикс:** `/functions/v1/...` (наследие совместимости с Supabase Edge Functions).
2. **Auth:** JWT через `Authorization: Bearer <access_token>` (см. `internal/transport/http/middleware/auth.go`).
   Регистрировать в JWT-группе `main.go` рядом с уже существующими.
3. **Контент:** `application/json` на вход и выход.
4. **Формат ошибок** — одинаковый JSON, чтобы фронт умел показывать через `handleApiError`:

   ```json
   { "error": "human-readable message", "code": "snake_case_code" }
   ```

   HTTP-коды: `400` (валидация), `401` (нет токена), `403` (нет прав), `404` (нет ресурса), `409` (конфликт), `500` (внутреннее).
5. **Ответ POST/PATCH:** возвращаем созданную/обновлённую сущность целиком (это нужно фронту, чтобы обновить локальный стейт без лишнего GET).
6. **DELETE:** `204 No Content` или `{ "ok": true }`.
7. **Bulk-операции:** на вход массив, на выход — `{ ok: true, affected: N }` или массив сущностей.
8. **Идентификаторы:** UUID v4 (как сейчас в БД).
9. **RBAC** — на каждом хендлере явно проверяем роль и `organization_id` пользователя.
   Роли: `super_admin`, `org_admin`, `vendor`, `employee`.
10. **Валидация:** обязательные поля бракуем с `400` и кодом `validation_failed`.

> Все endpoint'ы, описанные ниже, фронт уже умеет звать (метод + путь зашиты в
> `notImplemented(...)` строкой). Достаточно реализовать handler + use case +
> repository — фронт-код менять не придётся, только удалить `notImplemented`.

---

## Реестр по приоритетам

| Приоритет | Что значит | Кол-во endpoint'ов |
|---|---|---|
| **P1** | Блокирует основной user flow | ~40 |
| **P2** | Нужно для админки/настроек | ~30 |
| **P3** | Nice-to-have | ~10 |

Идти рекомендую сверху вниз: 1) Курсы/тесты/assignments, 2) Журналы/брифинги,
3) Организации/профили, 4) Маркетплейс, 5) Storage, 6) Прочее.

---

## 1. Курсы / разделы / видео / тесты / assignments  ⚑ P1

**Связанные файлы фронта:**
`pages/sa/CourseDetail.tsx` (13), `pages/sa/Courses.tsx` (4),
`pages/user/TakeTest.tsx` (2), `pages/sa/TakeTest.tsx` (2),
`pages/org/CourseDetail.tsx` (4), `pages/org/dashboard/CoursesTab.tsx` (4),
`pages/org/components/DashboardEmployeesSection.tsx` (1),
`shared/api/coursesApi.ts`.

### 1.1 Courses

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/courses` | Создать курс | P1 |
| `PATCH /functions/v1/courses/:id` | Обновить курс (title, description, status, responsible_person_id и др.) | P1 |
| `DELETE /functions/v1/courses/:id` | Удалить курс | P2 |

**Body (POST):**
```json
{
  "title": "string",
  "description": "string|null",
  "status": "draft|published|archived",
  "duration_hours": 0,
  "category": "string|null",
  "cover_url": "string|null"
}
```

**Response:** объект `Course` (все поля + `id`, `created_at`).

### 1.2 Course sections / videos / materials

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/course-sections` | Создать раздел курса (`course_id`, `title`, `order`) | P1 |
| `PATCH /functions/v1/course-sections/:id` | Переименовать/перенести раздел | P2 |
| `DELETE /functions/v1/course-sections/:id` | Удалить раздел | P2 |
| `POST /functions/v1/course-videos` | Добавить видео (`section_id`, `title`, `url`, `duration_sec`) | P1 |
| `PATCH /functions/v1/course-videos/:id` | Редактировать видео | P2 |
| `DELETE /functions/v1/course-videos/:id` | Удалить видео | P2 |
| `POST /functions/v1/course-section-materials` | Загрузить файл (multipart/form-data → storage) | P2 |
| `DELETE /functions/v1/course-section-materials/:id` | Удалить (+ почистить файл) | P2 |
| `GET /functions/v1/course-section-materials/:id/download` | Получить signed URL для скачивания | P2 |

### 1.3 Tests

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/tests` | Создать тест с массивом вопросов | P1 |
| `PATCH /functions/v1/tests/:id` | Обновить тест (включая список вопросов) | P1 |
| `DELETE /functions/v1/tests/:id` | Удалить тест | P2 |

**Body (POST):**
```json
{
  "course_id": "uuid",
  "title": "string",
  "passing_score": 80,
  "questions": [
    { "id": "uuid?", "text": "string", "options": ["..."], "correct_index": 0 }
  ]
}
```

### 1.4 Test results / video progress  ⚑ P1 (юзер не может пройти курс без них)

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/test-results` | Сохранить результат прохождения теста | P1 |
| `POST /functions/v1/video-progress` | Записать прогресс видео | P1 |
| `POST /functions/v1/video-progress/upsert` | Upsert прогресса из плеера (`video_id`, `course_id`, `user_id`, `position_sec`, `is_completed`) | P1 |

**Body (test-results):**
```json
{
  "test_id": "uuid",
  "course_id": "uuid",
  "user_id": "uuid",
  "score": 0,
  "percentage": 0,
  "answers": [{ "question_id": "uuid", "answer_index": 0, "is_correct": true }],
  "passed": true,
  "completed_at": "ISO-8601"
}
```

### 1.5 Assignments

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/assignments` | Назначить курс одному сотруднику (`user_id`, `course_id`, `expires_at?`) | P1 |
| `POST /functions/v1/assignments/bulk` | Массовое назначение `{ assignments: [{user_id, course_id, expires_at?}] }` | P1 |
| `PATCH /functions/v1/assignments/:id` | Обновить прогресс/статус (`progress`, `status`, `completed_at`) | P1 |
| `PATCH /functions/v1/assignments/bulk-reset` | Сбросить группу: `{ user_ids: [], progress: 0, status: "assigned" }` | P2 |
| `DELETE /functions/v1/assignments/:id` | Снять назначение | P2 |

**Важно:** при `PATCH /assignments/:id` со `status=completed` — backend должен сам выставить `completed_at`, `progress=100` и (если есть test_result) пересчитать сертификат.

---

## 2. Брифинги / журналы / training events  ⚑ P1/P2

**Связанные файлы:** `shared/api/briefingsApi.ts`,
`pages/org/Dashboard.tsx` (3), `pages/sa/TakeTest.tsx` (2),
`pages/org/components/DashboardCalendarSection.tsx` (4),
`pages/org/components/OrgJournalsTab.tsx`,
`pages/org/CourseDetail.tsx`, `pages/org/CompanyInfo.tsx`.

> NB: часть брифингов (создание событий 3 типов, подпись, удаление) уже есть в
> `BACKEND_HTTP_ENDPOINTS.md` — `org-create-fire-briefing-event` и т.п.
> Здесь перечислены только те, которых **ещё нет**.

### 2.1 Briefing events

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/briefing-events` | Универсальный POST (`briefingsApi.createBriefingEvent`) — нужен, если фронт не использует 3 разделённых эндпоинта | P2 |
| `PATCH /functions/v1/briefing-events/:id` | Обновить расписание/закрыть событие (`scheduled_at`) | P2 |

### 2.2 Briefing journal entries

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/briefing-journal-entries` | Создать запись журнала | P1 |
| `PATCH /functions/v1/briefing-journal-entries/:id` | Редактирование/смена статуса | P1 |
| `DELETE /functions/v1/briefing-journal-entries/:id` | Удаление записи | P2 |

### 2.3 Journal entries (по курсам)

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/journal-entries` | Создать запись после теста (`employee_id`, `course_id`, `test_result_id`, `assignment_id`) — фронт сразу же делает PATCH assignment status=completed | P1 |
| `PATCH /functions/v1/journal-entries/:id` | Approve записи + `assignment.status=completed` (org admin) | P1 |
| `DELETE /functions/v1/journal-entries/:id` | Reject записи + сброс assignment + удаление test_results | P2 |
| `POST /functions/v1/journal-entries/bulk-approve` | Массовое утверждение `{ ids: [] }` или `{ assignment_ids: [] }` | P2 |

### 2.4 Training events (план обучения)

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/training-events` | Создать событие с `attendees: [{ employee_id, scheduled_date }]` | P2 |
| `PATCH /functions/v1/training-events/:id` | Редактировать + пересоздать `attendees` | P2 |
| `DELETE /functions/v1/training-events/:id` | Удалить (каскадно `attendees`) | P2 |

### 2.5 Journal requests (заявки на новый журнал)

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/journal-requests` | Org admin создаёт заявку | P3 |
| `PATCH /functions/v1/journal-requests/:id/approve` | SA одобряет | P2 |
| `PATCH /functions/v1/journal-requests/:id/reject` | SA отклоняет | P2 |
| `DELETE /functions/v1/journal-requests/:id` | Удалить заявку | P2 |

### 2.6 Labor incident journal (отдельная сущность)

`shared/api/briefingsApi.ts` помечает их как TODO:

| Метод + путь | Приоритет |
|---|---|
| `GET /functions/v1/labor-incident-journal-entries?org_id=` | P2 |
| `POST /functions/v1/labor-incident-journal-entries` | P2 |
| `PATCH /functions/v1/labor-incident-journal-entries/:id` | P2 |
| `DELETE /functions/v1/labor-incident-journal-entries/:id` | P2 |

---

## 3. Организации / компании  ⚑ P1

**Связанные файлы:** `pages/sa/Organizations.tsx` (1),
`pages/sa/CompaniesClients.tsx` (5), `pages/sa/CompaniesVendors.tsx` (4),
`pages/org/CompanyInfo.tsx` (4), `pages/vendor/Company.tsx` (1),
`pages/vendor/Profile.tsx` (1), `pages/org/CheckUp.tsx` (1),
`pages/org/BuildingSafetyCalculator.tsx` (1),
`pages/org/components/DashboardChecklistSection.tsx` (2).

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/organizations` | Создать организацию (`type: client|vendor`, `name`, `inn`, `kpp`, ...) | P1 |
| `PATCH /functions/v1/organizations/:id` | Универсальный апдейт всех полей (включая `building_area_m2`, `object_type`, контакты по отделам) | P1 |
| `POST /functions/v1/org-admin-organizations` | Привязать org_admin к организации `{ user_id, organization_id }` | P2 |
| `DELETE /functions/v1/org-admin-organizations` | Отвязать `{ user_id, organization_id }` | P2 |

> Удаление организации уже есть: `POST /functions/v1/admin-delete-organization`.

---

## 4. Профили / сотрудники  ⚑ P1

**Файлы:** `pages/learn/Profile.tsx`, `pages/org/Profile.tsx`,
`pages/sa/Profile.tsx`, `pages/vendor/Profile.tsx`,
`pages/sa/CompaniesEmployees.tsx`, `pages/sa/CompaniesClients.tsx`,
`pages/org/CompanyInfo.tsx` (для bulk).

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `PATCH /functions/v1/profiles/:id` | Универсальное редактирование (`full_name`, `position`, `hire_date`, `responsibility_area`, ...) | P1 |
| `PATCH /functions/v1/profiles/bulk-update` | Массовое обновление `{ ids: [], <fields> }` (например сброс `responsibility_area`) | P2 |
| `POST /functions/v1/profiles` | Ручное создание сотрудника (без приглашения) | P2 |
| `DELETE /functions/v1/profiles/:id` | Удалить сотрудника | P2 |
| `POST /functions/v1/avatar-upload` | Аватар → storage + апдейт `profiles.avatar_url` (multipart) | P2 |

> Создание/редактирование/удаление пользователей уже частично закрыто
> через `admin-add-user`, `admin-update-user`, `admin-delete-user`,
> `org-create-employee`, `org-import-employees` — их использовать в первую
> очередь. `profiles/*` — для случаев, когда нужно править только профиль
> без перетряхивания учётки.

---

## 5. Маркетплейс — items / orders  ⚑ P1

**Файлы:** `shared/api/marketplaceApi.ts` (7).

### 5.1 Items

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/marketplace-items` | Создать товар/услугу | P1 |
| `PATCH /functions/v1/marketplace-items/:id` | Обновить | P1 |
| `DELETE /functions/v1/marketplace-items/:id` | Удалить | P2 |

### 5.2 Orders

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/marketplace-orders` | Оформить заказ | P1 |
| `PATCH /functions/v1/marketplace-orders/:id/status` | Vendor меняет статус (`in_progress|completed`) | P1 |
| `PATCH /functions/v1/marketplace-orders/:id/cancel` | Покупатель отменяет | P2 |
| `PATCH /functions/v1/marketplace-orders/:id/confirm` | Подтверждение получения | P2 |

> Сигнатуры функций фронта уже зафиксированы в `marketplaceApi.ts` — backend
> должен принимать ровно те поля, что описаны в типах
> `CreateMarketplaceItemData`, `UpdateMarketplaceItemData`, `CreateOrderData`.

---

## 6. Vendor products (legacy таблица `products`)  ⚑ P1

> Vendor-кабинет ходит в `products`, а не в `marketplace-items`.
> Нужны отдельные ручки до объединения сущностей.

**Файлы:** `pages/vendor/Products.tsx` (5), `pages/vendor/Dashboard.tsx` (1),
`pages/sa/MarketplaceValidation.tsx` (2).

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `GET /functions/v1/products?vendor_org_id=me` | Список своих товаров vendor'а (для дашборда и страницы товаров) | P1 |
| `POST /functions/v1/products` | Vendor создаёт товар (последующий PATCH прикрепляет картинки) | P1 |
| `PATCH /functions/v1/products/:id` | Vendor редактирует (статус → `pending` на ремодерацию) | P1 |
| `DELETE /functions/v1/products/:id` | Vendor удаляет | P2 |
| `PATCH /functions/v1/products/:id` (approve) | SA одобряет (`status=approved`, `approved_at`, `approved_by`) | P1 |
| `PATCH /functions/v1/products/:id` (reject) | SA отклоняет (`status=rejected`, `rejection_reason`) | P1 |

> Approve/reject — это варианты обычного PATCH. Опционально можно сделать
> отдельные `PATCH /products/:id/approve` и `/reject` для чистоты RBAC.

---

## 7. Marketplace categories / recommendations  ⚑ P2/P3

**Файлы:** `pages/sa/MarketplaceCategories.tsx` (6),
`pages/sa/CompaniesClients.tsx` (рекомендации для организации),
`pages/vendor/Products.tsx` (читает категории).

### 7.1 Категории

| Метод + путь | Приоритет |
|---|---|
| `GET /functions/v1/marketplace-categories` | P2 |
| `POST /functions/v1/marketplace-categories` | P2 |
| `PATCH /functions/v1/marketplace-categories/:id` | P2 |
| `DELETE /functions/v1/marketplace-categories/:id` (+ обнуление `marketplace_items.category`) | P3 |

### 7.2 Рекомендации категорий

| Метод + путь | Приоритет |
|---|---|
| `GET /functions/v1/category-recommendations?category_id=:id` (с `recommendation_organizations`, `recommendation_items`) | P3 |
| `GET /functions/v1/category-recommendations?organization_id=:id` | P3 |
| `POST /functions/v1/category-recommendations` (с `item_ids`, `organization_ids` либо `is_for_all_organizations`) | P3 |
| `DELETE /functions/v1/category-recommendations/:id` | P3 |

---

## 8. Access requests / course purchase requests  ⚑ P2

**Файл:** `pages/sa/AccessRequests.tsx` (15 заглушек — самый «жирный» по числу TODO).

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/reject-access-request` | Отклонение заявки на доступ | P2 |
| `DELETE /functions/v1/access-requests/:id` | Удалить заявку (одну) | P2 |
| `DELETE /functions/v1/access-requests/:id` (batch) | Массовое удаление (фронт шлёт несколько по одному; либо сделать `POST /access-requests/bulk-delete { ids: [] }`) | P2 |
| `PATCH /functions/v1/course-purchase-requests/:id/status` | Сменить статус заявки на покупку курса | P2 |
| `DELETE /functions/v1/course-purchase-requests/:id` | Удалить заявку на покупку | P2 |

> NB: одобрение и approve уже есть — `POST /functions/v1/approve-access-request`,
> `POST /functions/v1/approve-course-purchase`.

---

## 9. Интеграции (1С)  ⚑ P2/P3

**Файлы:** `pages/org/components/Connect1CModal.tsx` (1),
`pages/sa/IntegrationRequests.tsx` (1),
`pages/sa/AccessRequests.tsx` (несколько мест).

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/integration-requests` | Org admin подаёт заявку на 1С | P2 |
| `PATCH /functions/v1/integration-requests/:id` | SA меняет статус (`in_progress|done`) | P3 |
| `DELETE /functions/v1/integration-requests/:id` | SA удаляет | P3 |
| `PATCH /functions/v1/sync-log/:id` | Проставить результат синка | P3 |

> Сам приём данных от 1С (`/sync-from-1c`) и выпуск токенов
> (`/generate-sync-token`) уже реализованы.

---

## 10. Storage / files  ⚑ P2

**Файлы:** `pages/org/Storage.tsx` (5), `pages/org/CourseDetail.tsx` (signed-url),
`pages/learn/Profile.tsx` (avatar), `pages/sa/CourseDetail.tsx`
(course-section-materials).

> На бэкенде сейчас файлового хранилища нет. Нужно решить: S3 (MinIO/Yandex
> Object Storage) или локальная FS (как `CERTIFICATES_DIR`). Фронт ждёт
> stateless API:

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/storage/upload` (multipart) → `{ bucket, path, public_url? }` | Загрузка любого файла. Поле `bucket` — `documents | course-materials | avatars | products` | P2 |
| `POST /functions/v1/storage/signed-url` `{ bucket, path, expires_in? }` → `{ url }` | Подписанная ссылка на скачивание | P2 |
| `DELETE /functions/v1/storage/object` `{ bucket, path }` | Удалить произвольный объект | P3 |
| `DELETE /functions/v1/storage/:path` | То же, но через path-параметр (опционально) | P3 |
| `POST /functions/v1/documents` | Создать запись в таблице `documents` после успешной загрузки (`user_id`, `category`, `name`, `file_path`) | P2 |
| `DELETE /functions/v1/documents/:id` | Удалить запись из `documents` | P3 |

---

## 11. Misc — отзывы, лендинг, чек-апы, прайс  ⚑ P2/P3

**Файлы:** `components/reviews/ProductReviewSection.tsx`,
`components/landing/CoursesSection.tsx`, `pages/org/CheckUp.tsx`,
`pages/sa/CoursePricing.tsx`, `pages/org/BuildingSafetyCalculator.tsx`.

| Метод + путь | Назначение | Приоритет |
|---|---|---|
| `POST /functions/v1/product-reviews` | Org admin оставляет/обновляет отзыв на товар (upsert по `user_id+product_id`) | P3 |
| `POST /functions/v1/course-purchase-requests` | Создание заявки с лендинга (контакты + список курсов + счёт) | P2 |
| `POST /functions/v1/check-ups` | Сохранить чек-ап организации | P2 |
| `POST /functions/v1/course-pricing` (upsert) | Массовая запись прайса по 12 курсам | P2 |
| `POST /functions/v1/industrial-safety-pricing` (upsert) | Цены промбезопасности (общая + 5 категорий электробезопасности) | P3 |

---

## Чеклист по реализации одной ручки

1. **Handler** в `backend/internal/transport/http/handler/<domain>.go`:
   - Парсинг тела через `c.Bind(&req)`.
   - Валидация (вернуть `400` + `code`).
   - Достать `userID`, `role`, `organizationID` из контекста (см. middleware `RequireAuth`).
   - Вызвать use case.
   - Вернуть JSON с сущностью.
2. **Use case** в `backend/internal/usecase/<domain>/`:
   - Бизнес-правила, RBAC.
   - Транзакции при необходимости.
3. **Repository** в `backend/internal/repo/<domain>/`:
   - SQL/sqlc запросы.
4. **Регистрация маршрута** в `backend/cmd/api/main.go` внутри JWT-группы
   (или вне, если public).
5. **Тест:** хотя бы happy-path + 1 негативный (валидация/RBAC).
6. **Обновить документы:**
   - Добавить ручку в `report/BACKEND_HTTP_ENDPOINTS.md`.
   - Удалить запись из `report/PENDING_BACKEND_ENDPOINTS.md`.
   - Удалить запись из этого файла (`BACKEND_TODO.md`).
7. **Сообщить фронту**, чтобы убрали `notImplemented(...)` и поставили
   реальный вызов через `apiClient.post/patch/delete`.

---

## Финальная проверка

После того как все эндпоинты реализованы, на стороне фронта должен пройти:

```bash
# В корне MWP/
rg "notImplemented\(" src   # должно вернуть только src/lib/notImplemented.ts (helper)
rg "from '@/lib/supabaseClient'" src   # должно быть пусто
```

Если оба запроса чистые — миграция официально завершена.
Можно удалять `MWP/src/lib/notImplemented.ts` и саму папку `MWP/report/`
(или оставить как исторический артефакт).
