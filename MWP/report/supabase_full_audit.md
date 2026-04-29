# Supabase Project: SkillPassMVP — полный аудит

## Методология и ограничения (важно)

| Аспект | Статус |
|--------|--------|
| **Режим** | Только чтение: изменений в Supabase или репозитории не выполнялось. |
| **MCP Supabase** | Запрос `get_project` к проекту с ref из `.env` вернул *permission denied*. Список проектов MCP показывает **другой** доступный аккаунт/проект, не совпадающий с `VITE_SUPABASE_URL`. **Прямой снимок Dashboard и `execute_sql` для целевого SkillPass-проекта через текущую MCP-сессию недоступны.** |
| **Фактический источник этого отчёта** | Каталог `supabase/migrations/` (~120 файлов), `supabase/functions/`, фрагмент `supabase/config.toml`, использование клиента в `src/lib/supabaseClient.ts` и подписок Realtime в `src/`. |
| **Что нельзя восстановить без доступа к проекту** | Точное состояние после частичных миграций, фактические провайдеры Auth, redirect URLs, email templates, сохранённые запросы SQL Editor, список интеграций Dashboard, активные подписки Realtime в рантайме, наличие бакета `certificates` если создан вручную, `service_role` и настройки БД в UI. |

**Переменные окружения (только факт наличия, без значений):** в `.env` заданы `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY`; отдельного `SERVICE_ROLE` в показанном фрагменте нет.

---

## 1. Database

### Схемы

- В миграциях явно описана в основном схема **`public`**. Упоминаются **`auth.users`**, объекты **`storage.objects`**, расширение **`storage.foldername`**. Отдельных кастомных схем (кроме стандартных `auth`, `storage`) в миграциях не заведено.

### Таблицы

**Базовые сущности** (`profiles`, `organizations`, `courses`, `access_requests`, `rbac_user_roles` и т.п.) **в репозитории не создаются `CREATE TABLE`** — они предполагаются уже существующими или заведены вне текущего набора миграций. Ниже — таблицы, которые **создаются или изменяются** миграциями (после применения всех миграций, включая удаление facilities).

| Область | Таблицы (public, если не указано иное) |
|---------|----------------------------------------|
| Обучение | `course_videos`, `course_tests`, `course_sections`, `video_progress`, `assignments`, `test_results`, `training_events`, `training_event_attendees`, `course_section_materials` |
| Курсы / заявки | `course_purchase_requests`, `course_pricing`, `industrial_safety_pricing` |
| Профили / орг. (доп.) | `org_admin_organizations` (связь org_admin ↔ организации) |
| Маркетплейс | `marketplace_categories`, `marketplace_items`, `marketplace_requests`, `products`, `product_reviews`, `marketplace_orders` |
| Рекомендации | `category_recommendations`, `recommendation_items`, `recommendation_organizations`, `industry_required_categories` |
| Журналы / охрана труда | `journal_entries`, `briefing_journal_entries`, `briefing_events`, `fire_safety_briefings`, `labor_incident_journal_entries`, `journal_help_videos`, `journal_requests` |
| Пожар / ОГ / АПС / видео | `extinguisher_categories`, `extinguisher_passports`, `extinguisher_service_records`, `extinguisher_service_entries`, `aps_categories`, `aps_journals`, `aps_entries`, `video_surveillance_categories`, `video_surveillance_journals`, `video_surveillance_entries` |
| Сертификаты | `certificates`, `org_certificates` |
| Прочее | `check_ups`, `documents`, `integration_requests`, `sync_log` |
| **Удалены** миграцией `20260326143000_remove_facilities.sql` | `facilities`, `admin_facilities` (+ колонки `facility_id` с ряда таблиц) |

**Views:** динамически может создаваться представление `public.videos_public` в ходе миграции `20250201000000_fix_security_advisor_errors.sql` (обход экспозиции `course_videos` через view). Иных стабильных `CREATE VIEW` в миграциях почти нет.

### Столбцы, типы, ограничения (выборочно)

- Много таблиц: `uuid` PK `gen_random_uuid()`, `timestamptz`, `text`, `jsonb` (черновики заявок/сертификатов), `numeric`, `bigint`, `boolean`, `integer`.
- Примеры `CHECK`: статусы заказов `marketplace_orders` (`pending`, `in_progress`, `completed`, `cancelled`); `organizations.org_kind` ∈ `state` \| `private` \| `ngo`; `employee_count >= 0`.
- FK типично на `public.organizations(id)`, `public.courses(id)`, `public.profiles(id)`, `auth.users(id)` где указано.

### Primary / Foreign keys

- Почти везде явный **PRIMARY KEY** на `id` или составной PK (`training_event_attendees`: `event_id`, `user_id`).
- FK заданы в `CREATE TABLE` и в `ALTER TABLE` (например `profiles.organization_id` → `organizations.id` в `20241228000001_fix_profiles_organizations_relationship.sql`).

### Индексы

- Индексы массово добавлены под `organization_id`, `user_id`, `course_id`, даты, GIN по `jsonb` (`course_purchase_requests`), частичные индексы (`WHERE ... IS NOT NULL`). Полный перечень — по `CREATE INDEX` в файлах из grep по `supabase/migrations`.

---

## 2. Authentication

| Тема | По коду репозитория | Через Dashboard (нужен доступ) |
|------|---------------------|----------------------------------|
| Провайдеры (Email, OAuth) | Клиент `createClient` с `persistSession`, `autoRefreshToken`, `detectSessionInUrl` — типичный email/ magic link / OAuth через настройки проекта; **конкретные провайдеры в коде не зашиты** | Не проверено |
| `auth.users` | Используется как FK (`requested_by`, `issued_by` и т.д.) | Не проверено |
| Политики Auth | Не в миграциях Postgres | Настраиваются в Dashboard |
| Email templates / Redirect URLs | Не в репозитории | Только Dashboard |

Роли в данных: в RLS и функциях фигурируют как минимум `super_admin`, `org_admin`, `vendor`, сотрудник (employee), плюс таблица `rbac_user_roles` для проверки super_admin в функциях.

---

## 3. Storage

### Buckets (из миграций)

| Bucket | public (флаг в INSERT) | Примечание |
|--------|------------------------|------------|
| `course-videos` | Политики в `20240101000001_setup_course_videos_storage_policies.sql` | Загрузка/изменение — super_admin; чтение — authenticated |
| `marketplace-images` | `true` в `20241222000002_setup_marketplace_storage.sql` | Публичный бакет по флагу |
| `course-materials` | `false` в `20241226000001_create_course_section_materials.sql` | Доступ детализирован политиками на `storage.objects` |
| `documents` | Политики в `create_storage_policies.sql` (путь `user_id/...`) | Ожидается существование бакета |
| `product-images` | Политики в `20260306000001_product_images_storage_policy.sql` | Публичное чтение; запись по папке `{userId}/` |

**Бакет `certificates`:** в миграциях **нет** `INSERT INTO storage.buckets` для него; Edge Function `generate-certificate` использует `srv.storage.from("certificates")` — бакет должен существовать в проекте (создан вручную или другим SQL), иначе загрузка PDF не сработает.

### Политики

- Задаются на **`storage.objects`** (`SELECT` / `INSERT` / `UPDATE` / `DELETE`) с фильтром `bucket_id = '...'` и проверками ролей через `profiles`, иногда `rbac_user_roles`.

### MIME types

- В миграциях **нет** явного whitelist MIME на уровне bucket; типы файлов контролируются приложением и колонкой `mime_type` у `course_section_materials`.

---

## 4. Edge Functions

**Базовый URL:** `https://<project-ref>.supabase.co/functions/v1/<slug>`  
**Список функций в репозитории** (`supabase/functions/*/index.ts`):

| Slug | Назначение (кратко) |
|------|---------------------|
| `admin-add-user` | Админ: создание пользователя |
| `admin-create-user-with-courses` | Админ: пользователь + курсы |
| `admin-delete-user` | Админ: удаление пользователя |
| `admin-delete-organization` | Админ: удаление организации |
| `admin-update-user` | Админ: обновление пользователя |
| `approve-access-request` | Одобрение заявки на доступ |
| `approve-course-purchase` | Одобрение покупки курса |
| `chat-proxy` | Прокси чата (в `config.toml`: `verify_jwt = false`, секрет в заголовке) |
| `create_next_fire_briefing_event` | Следующее событие пожарного инструктажа |
| `generate-certificate` | Генерация PDF сертификатов, работа с bucket `certificates` |
| `generate-sync-token` | Токен для синхронизации (1С и т.д.) |
| `org-create-atz-briefing-event` | Событие АТЗ |
| `org-create-employee` | Создание сотрудника организации |
| `org-create-fire-briefing-event` | Пожарный инструктаж |
| `org-create-labor-briefing-event` | Охрана труда |
| `org-delete-briefing-event` | Удаление события инструктажа |
| `org-delete-briefing-journal-entry` | Удаление записи журнала |
| `org-import-employees` | Импорт сотрудников |
| `sign_briefing_event` | Подпись события |
| `sign_briefing_journal_instructor` | Подпись инструктора в журнале |
| `sign_intro_briefing` | Вводный инструктаж |
| `sync-from-1c` | Синхронизация из 1С |
| `update_briefing_event_schedule` | Расписание событий |

В **`supabase/config.toml`** явно перечислены только часть функций с `verify_jwt`; остальные при деплое опираются на настройки CLI/дефолты — **факт `verify_jwt` на хосте не подтверждён без Dashboard/CLI.**

---

## 5. Realtime

### Настройки таблиц (publication)

- В миграциях **нет** вызовов `ALTER PUBLICATION supabase_realtime ADD TABLE ...`. На hosted Supabase таблицы часто добавляются через Dashboard или дефолты; **текущий список таблиц в publication неизвестен без SQL к живой БД.**

### Использование в приложении (ожидаемые каналы)

| Файл | Таблицы |
|------|---------|
| `src/pages/learn/LegacyEmployeeJournal.tsx` | `journal_entries`, `assignments` |
| `src/pages/learn/Dashboard.tsx` | `training_event_attendees`, `training_events` |
| `src/pages/sa/MarketplaceValidation.tsx`, `PublishedMarketplace.tsx` | `products` (уточнить фильтр в файле) |
| `src/pages/org/Marketplace.tsx` | `products` |

Для работы подписок таблицы должны быть в publication и с включённым Realtime — это нужно сверить в Dashboard проекта.

---

## 6. Functions & Triggers (PostgreSQL)

### Функции (основные группы)

- **Роли / доступ:** `is_super_admin()`, `is_org_admin_same_org()`, `is_responsible_for_course()`, `is_org_admin_for_event()`, `is_course_assigned_to_org_admin()`, `auth_is_super_admin()`.
- **Заявки:** `approve_access_request`, `reject_access_request`, `delete_access_request` (в `004_access_requests_functions.sql`).
- **updated_at:** множество `update_*_updated_at`, `set_updated_at`, `training_events_set_updated_at`, `fire_safety_briefings_set_seq`, `sync_product_rating`, `get_next_test_attempt_number`, `get_org_instructor_for_fire`, `security_fix_prevent_role_change`, и др.
- **Вспомогательные:** `get_user_organization_id()`, `get_user_role()`, `is_assignment_active()`.

### Триггеры

- Автообновление `updated_at` на десятках таблиц.
- Специальные: нумерация `fire_safety_briefings`, `set_vendor_org_id_on_insert` на `products`, `labor_incident_journal_entries_updated_at`, защита от смены роли `security_fix_prevent_role_change` на `profiles` (в контексте security-fix миграции).

---

## 7. RLS Policies

RLS включён для большого числа таблиц (см. `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` в миграциях). Политики покрывают:

- **Курсы и контент:** `courses`, `course_videos`, `course_tests`, `course_sections`, `video_progress`, `assignments`, `test_results`, `course_section_materials`.
- **Маркетплейс:** категории, товары, заявки, заказы, отзывы, модерация vendor/super_admin/org_admin.
- **Организации и профили:** `organizations`, `profiles`, `org_admin_organizations`, super_admin select через `profiles_super_admin_select`.
- **Журналы и инструктажи:** журналы, события, пожар/ОТ/АПС/видеонаблюдение, тушители.
- **Сервисные:** `integration_requests`, `sync_log`, `check_ups`, `documents`, `journal_help_videos`, `journal_requests`.
- **Storage:** см. раздел 3.

Имена политик и точные выражения — в соответствующих файлах `supabase/migrations` (поиск `CREATE POLICY`). Устаревшие политики часто снимаются через `DROP POLICY IF EXISTS` перед пересозданием.

---

## 8. Integrations

- В репозитории: интеграция с **1С** (`sync-from-1c`, `generate-sync-token`, поля в `organizations`/`profiles`, `sync_log`, `integration_requests`).
- **Подключённые интеграции в Dashboard Supabase** (webhooks, Logflare, и т.д.) без доступа к проекту **не видны**.

---

## 9. Project Settings

| Параметр | Значение / комментарий |
|----------|-------------------------|
| API URL | Задан в `.env` как `VITE_SUPABASE_URL` (не дублируется здесь) |
| Anon key | Задан в `.env` (`VITE_SUPABASE_ANON_KEY`) — в отчёт не включён |
| Service role | В показанном `.env` не указан (нормально для фронтенда) |
| Версия Postgres (ожидание) | Только из Dashboard; MCP к целевому проекту недоступен |
| Database settings (pooler, extensions) | Не читались |

---

## 10. Схема связей (текстовая диаграмма)

```
auth.users
    ↑ (FK в части таблиц, напр. marketplace_orders.requested_by)
public.profiles ─────┬── organization_id ──→ public.organizations
                     │
public.courses ←─────┼── assignments (user_id → profiles, course_id → courses)
    ↑                │     course_sections, course_videos, course_tests, video_progress
    │                │
    └────────────────┼── training_events (organization_id, course_id, created_by)
                     │       training_event_attendees (event_id, user_id)
                     │
                     ├── briefing_events, briefing_journal_entries, fire_safety_briefings
                     ├── labor_incident_journal_entries
                     ├── extinguisher_* / aps_* / video_surveillance_*
                     ├── certificates, org_certificates (organization_id, employee_id → profiles)
                     ├── check_ups, journal_entries, journal_requests
                     │
public.organizations ←┼── products (vendor org), marketplace_orders (buyer/vendor org)
                     │
                     └── org_admin_organizations (связь админов с несколькими организациями)

Маркетплейс: marketplace_categories → marketplace_items / products; marketplace_orders → products, organizations.

Рекомендации: category_recommendations → recommendation_items, recommendation_organizations.
```

---

## SQL Editor: сохранённые запросы

- Через MCP/API **не извлекались**. В репозитории есть вспомогательные SQL (`create_storage_policies.sql` с комментарием про ручной запуск) — это **не** то же самое, что сохранённые запросы в Dashboard.

---

## Рекомендации после получения доступа к проекту

1. Выполнить в SQL (read-only) выборки из `information_schema` / `pg_catalog` для точного списка таблиц, индексов, представлений и политик на **боевом** инстансе.
2. В Dashboard: Authentication → Providers, URL configuration; Database → Replication для Realtime; Storage → все buckets; Edge Functions → deployed slugs и секреты.
3. Сверить наличие бакета **`certificates`** и политик на нём с логикой `generate-certificate`.
4. При необходимости подключить MCP/CLI к организации, где лежит проект с ref из `VITE_SUPABASE_URL`, и повторить аудит как «live».
