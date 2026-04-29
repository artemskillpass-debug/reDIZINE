# АУДИТ МИГРАЦИИ SUPABASE → BACKEND

**Область:** фронтенд-приложение `MWP/` (Vite + React + TypeScript).  
**Метод:** обход импортов, `grep` по репозиторию, чтение transport-слоя (`apiClient`, `authService`, `shared/api/*`), проверка цепочек UI → hooks → API, прогон `npx tsc -p tsconfig.app.json --noEmit` для выявления ошибок компиляции.  
**Дата:** 2026-04-18.

---

## 1. Краткий итог

| Метрика | Оценка |
|--------|--------|
| Файлов с **прямым** импортом `@/lib/supabaseClient` (реальный Supabase-клиент) | **48** файлов в `src/` (см. приложение A) |
| Отдельно: **локальный shim** `const supabase = { ... }` без реального клиента | `src/pages/sa/AccessRequests.tsx` (имитация API под миграцию) |
| Точек вызова **custom backend** (единый паттерн) | **Ядро:** `src/lib/apiClient.ts`, `src/lib/authService.ts`; **обёртки:** `src/shared/api/usersApi.ts`, `requestsApi.ts`, `marketplaceApi.ts`, частично `briefingsApi.ts`; точечно `fetch` в `marketplaceApi` (публичные эндпоинты без JWT) |
| Смешанные сценарии (JWT/backend + Supabase в одном флоу) | **Да**, см. §4 |
| Критичные остатки | Зависимость от **PostgREST** (`supabase.from`) и **Supabase Auth session** (`getUser`/`getSession`) в десятках экранов; **Storage** и **Realtime** на стороне Supabase; **хардкод URL/anon key** в `src/lib/supabase.ts` (риск утечки и рассинхрона с env) |
| Общий статус | **Вход и профиль JWT** переведены на backend (`authService`). **Большая часть чтения/записи данных** всё ещё идёт в Supabase. Часть «edge»-сценариев продублирована на Go backend через `apiClient` (`/functions/v1/...`). Много **TODO/stub** в `shared/api` для READ и CRUD — данные фактически пустые, пока backend не реализует эндпоинты. |

---

## 2. Таблица всех мест, где есть обращения к Supabase

Ниже — **файлы с `import { supabase } from '@/lib/supabaseClient'`** (или `supabaseStorage`). Для каждого указан характерный тип и статус. Полный перечень вызовов в одном файле не дублируется построчно (в крупных файлах сотни строк), но отражает реальное использование.

| Файл | Область / функции | Тип | Примеры вызовов | Runtime / legacy | Статус | Комментарий |
|------|-------------------|-----|-----------------|------------------|--------|-------------|
| `src/lib/supabaseClient.ts` | модуль | client init | `createClient`, `signOut` helper | runtime | осталось мигрировать | Единая точка создания клиента; требует `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| `src/lib/supabase.ts` | helpers + config | auth + db | `signUp`, `signIn`, `getProfile` → `from('profiles')`, **хардкод** url/anon в `supabaseConfig` | неясно, кто импортирует | требует проверки / мёртвый код | Прямой импорт из других файлов **не найден** (`grep` по `from '@/lib/supabase'`); **fallback URL и anon key в коде** — технический долг и риск |
| `src/contexts/OrganizationContext.tsx` | `load` | db + auth context | `supabase.from('org_admin_organizations')`, `profiles`, `organizations` + `authService.me()` | runtime | осталось мигрировать | Список организаций org_admin через Supabase; JWT только для user id |
| `src/layouts/DashboardLayout.tsx` | `loadPendingRequests`, employee check | db | `access_requests`, `marketplace_orders`, `course_purchase_requests`, `profiles` | runtime | осталось мигрировать | Уведомления SA и проверка `organization_id` сотрудника через Supabase |
| `src/shared/api/users.ts` | `saFetchMyUsers` | db | `from('profiles').select...` | runtime | осталось мигрировать | Создание/удаление пользователей уже через `usersApi`; **список** — ещё Supabase |
| `src/pages/sa/Companies*.tsx`, `Organizations.tsx`, `Users.tsx`, `CompaniesEmployees.tsx` | разные обработчики | db / auth.admin | `from(...)`, `auth.admin.updateUserById` | runtime | осталось мигрировать | Админка компаний/организаций/пользователей на PostgREST |
| `src/pages/org/Dashboard.tsx` | множество загрузок | db + auth | `auth.getUser`, массовые `from`: сотрудники, курсы, тесты, видео, инструктажи, чек-листы и т.д. | runtime | осталось мигрировать | Центральный org dashboard — тяжёлая зависимость от Supabase |
| `src/pages/org/CheckUp.tsx`, `Results.tsx`, `Statistics.tsx`, `CompanyInfo.tsx`, `Profile.tsx`, `BuildingSafetyCalculator.tsx` | load / save | db + auth | `auth.getUser`, `from(...)` | runtime | осталось мигрировать | Org-разделы |
| `src/pages/org/Certificates.tsx`, `CertificateGeneratorSection.tsx` | загрузка сертификатов / профиля | db + auth | `auth.getUser`, `from('certificates')` / `profiles` | runtime | осталось мигрировать | Частично помечено TODO под backend GET в комментариях |
| `src/pages/org/components/DashboardEmployeesSection.tsx` | назначения | db | `from('assignments').insert` | runtime | осталось мигрировать | |
| `src/pages/org/dashboard/CoursesTab.tsx` | обновление профиля / курсы | db | `supabase.from` (частично с TODO backend) | runtime | смешанно | Комментарии про backend для assign/update — см. §4 |
| `src/pages/sa/CourseDetail.tsx` | CRUD курса, материалы | db + **storage** | `from(...)`, `supabase.storage.from('course-materials')` | runtime | осталось мигрировать | Загрузка файлов в Supabase Storage |
| `src/pages/org/CourseDetail.tsx`, `src/pages/learn/CourseDetail.tsx`, `Courses.tsx`, `Calendar.tsx`, `Journal.tsx`, `Dashboard.tsx` | обучение | db + **realtime** (learn Dashboard) | `from`, на `learn/Dashboard.tsx`: `channel` + `removeChannel` | runtime | осталось мигрировать | Learn Dashboard — realtime подписка на канал |
| `src/pages/user/Test.tsx`, `TakeTest.tsx` (user/sa) | тесты | db + auth | `auth.getUser`, `from` для результатов/назначений | runtime | осталось мигрировать | |
| `src/pages/vendor/*.tsx`, `src/pages/org/Marketplace.tsx`, `src/pages/sa/Marketplace*.tsx`, `PublishedMarketplace.tsx`, `MarketplaceValidation.tsx` | маркетплейс | db + **realtime** | `from('products'...)`, подписки `channel('products_changes*')` | runtime | осталось мигрировать | Realtime на изменения продуктов |
| `src/pages/org/Storage.tsx` | файлы | **storage** | `supabaseStorage` / bucket операции | runtime | осталось мигрировать | |
| `src/components/reviews/ProductReviewSection.tsx` | отзывы | db | `from` | runtime | осталось мигрировать | |
| `src/pages/sa/IntegrationRequests.tsx` | заявки | db | `from` | runtime | осталось мигрировать | |
| `src/hooks/useJournalHelpVideo.ts` | хелп-видео | db | `from` | runtime | осталось мигрировать | |
| `src/components/landing/CoursesSection.tsx` | лендинг | db | `from('courses')` и т.п. | runtime | осталось мигрировать | Публичный контент из БД |
| `src/pages/org/components/Connect1CModal.tsx` | имя организации | db | `from('organizations')` | runtime | смешанно | Токен синхронизации — `apiClient`; имя — Supabase |
| `src/pages/sa/AccessRequests.tsx` | весь файл | **shim** | Локальный объект `supabase` (не клиент): `functions.invoke` → `apiClient.post`; `from`/`rpc` — заглушки с TODO | runtime | частично мигрировано | **Не настоящий Supabase**; смешение реального backend и stub для таблиц |
| `src/pages/org/components/DashboardCalendarSection.tsx` | loadEmployees и др. | db + auth | `supabase.from`, `auth.getUser` | **ошибка компиляции** | **баг** | В коде используется `supabase`, **импорт отсутствует** (`TS2304 Cannot find name 'supabase'`) |
| `src/pages/org/components/OrgAtzJournalView.tsx` | useEffect имя org | db | `supabase.from('organizations')` | **ошибка компиляции** | **баг** | **Нет импорта `supabase`** |
| `src/pages/org/components/OrgLaborJournalView.tsx` | useEffect имя org | db | то же | **ошибка компиляции** | **баг** | **Нет импорта `supabase`** |

**Дополнительно (не TS/React, но связано с Supabase в репозитории MWP):**

- `MWP/supabase/functions/**` — Deno edge functions (исторически); не входят в «frontend bundle», но показывают параллельный мир деплоя.
- `MWP/data_only_dump.sql` — дамп с URL `*.supabase.co` в данных (не runtime-код фронта).

---

## 3. Таблица всех мест, где уже используется наш backend

### 3.1. Транспорт и авторизация

| Файл | Механизм | Endpoint / метод | Назначение |
|------|----------|-------------------|------------|
| `src/lib/authService.ts` | `fetch` | `POST /auth/login`, `GET /functions/v1/auth/me` | Логин, JWT в `localStorage`, восстановление сессии |
| `src/lib/apiClient.ts` | `fetch` + Bearer | `GET/POST/PATCH/DELETE ${VITE_BACKEND_URL || '/api'}${path}` | Универсальный JSON-клиент для backend |
| `src/hooks/useAuthInfo.ts` | вызовы `authService` | — | Роль/email/userId из JWT для guards и UI |

### 3.2. `shared/api` и страницы

| Файл | Способ | Endpoints (по коду) | Назначение |
|------|--------|---------------------|------------|
| `src/shared/api/usersApi.ts` | `apiClient.post` | `admin-add-user`, `admin-create-user-with-courses`, `admin-update-user`, `admin-delete-user`, `org-create-employee`, `org-import-employees`, `admin-delete-organization` | Админские сценарии пользователей/организаций |
| `src/shared/api/requestsApi.ts` | `apiClient.post` | `approve-access-request`, `approve-course-purchase` | Одобрение заявок |
| `src/shared/api/marketplaceApi.ts` | `apiClient` + **прямой `fetch`** | `generate-certificate`, `sync-from-1c`, `chat-proxy`; много **заглушек** `get*` с TODO | Сертификаты, синхронизация 1С, чат; чтение списков — часто stub |
| `src/shared/api/briefingsApi.ts` | `apiClient.post` | `sign_briefing_event`, `sign_briefing_journal_instructor`, `org-create-*-briefing-event`, `org-delete-briefing-event`, `org-delete-briefing-journal-entry`, `update_briefing_event_schedule` | Мутации инструктажей/журналов на backend |
| `src/shared/api/briefingsApi.ts` | заглушки | `getBriefingEvents`, `getBriefingJournalEntries*`, labor incident CRUD | Возвращают `[]` / предупреждение в консоль — **READ не на backend** |
| `src/pages/AccessRequest.tsx` | `apiClient.post` | `POST /functions/v1/access-requests` | Публичная заявка (в коде есть TODO согласования контракта) |
| `src/pages/sa/AccessRequests.tsx` | `apiClient` через shim | `invoke('...')` → `POST /functions/v1/...` | Одобрение/сертификаты/админ-действия; списки заявок — stub |
| `src/components/landing/ChatAssistant.tsx` | `chatProxy` из `marketplaceApi` | `chat-proxy` | Публичный чат |
| `src/pages/org/components/Connect1CModal.tsx` | `apiClient.post` | `generate-sync-token` | Токен для инструкции 1С (часть флоу на backend) |

### 3.3. Hooks, завязанные на backend JWT + API-заглушки

| Файл | Backend | Поведение |
|------|---------|-----------|
| `useBriefingEvents.ts`, `useBriefingJournalEntries.ts`, `useEmployee*Journal*.ts`, `useLaborIncidentJournalEntries.ts`, `useBriefingJournalEntriesForOrg.ts` | `authService.me()` + функции из `briefingsApi` | JWT актуален; **данные журналов/событий** часто из **stub** (пустые массивы), пока нет GET API |

---

## 4. Смешанные или подозрительные места

| Место | В чём смешение | Риск |
|-------|----------------|------|
| `OrganizationContext` | `authService.me()` + все запросы списка организаций через `supabase.from` | Org-контекст для org_admin зависит от Supabase RLS/таблиц |
| `DashboardLayout` | JWT в шапке + уведомления SA из `access_requests` / `marketplace_orders` / `course_purchase_requests` через Supabase | Несогласованность: авторизация не Supabase, данные — да |
| `shared/api/users.ts` | `saCreateUser` / `saDeleteUser` → backend; `saFetchMyUsers` → Supabase `profiles` | Админка пользователей «на двух рельсах» |
| `Connect1CModal` | `generate-sync-token` (backend) + имя организации из Supabase | Частичная миграция одного модального окна |
| `CompaniesEmployees.tsx` | комментарий про создание через API + `supabase.auth.admin.updateUserById` и `profiles` | Admin API Supabase на клиенте — **требует service role** в bundle или прокси; иначе хрупко/небезопасно (нужна проверка, как настроен клиент) |
| `AccessRequests.tsx` | shim: реальные POST на backend + **пустые** `from`/`rpc` для списков и удалений | UI может «работать» без данных или с частичной функциональностью до реализации backend READ/DELETE |
| `DashboardCalendarSection.tsx` | `briefingsApi` для части событий + **отсутствующий импорт `supabase`** для профилей/курсов | Прямой **баг сборки** и поломка загрузки сотрудников/курсов |
| `OrgAtzJournalView` / `OrgLaborJournalView` | данные журнала через `briefingsApi` (stub GET) + имя организации — **битый** `supabase` без импорта | Заголовок организации не подтянется; TS error |
| `src/lib/supabase.ts` | дублирование конфигурации с хардкодом ключей при отсутствии импортов из других модулей | Утечка anon key в репозитории; путаница с `supabaseClient` |

---

## 5. Что уже полностью мигрировано

Подтверждается кодом **только узкий слой** (без утверждения, что «вся фича» завершена end-to-end):

- **Аутентификация входа и сессии:** `Login.tsx` → `authService.login`; восстановление пользователя → `authService.me`; `useAuthInfo` для RBAC.
- **Маршрутизация по ролям:** guards используют JWT (`RequireAuth`, `ProtectedRouteSuperAdmin` и т.д. — по коду завязаны на `useAuthInfo` / `authService`).
- **Часть сценариев бывших Edge Functions:** реализованы как `POST` на Go backend через `usersApi`, `requestsApi`, мутации в `briefingsApi`, часть `marketplaceApi` (сертификаты, sync/chat — смотреть реализацию бэкенда).
- **Публичная заявка на доступ:** `AccessRequest.tsx` шлёт JSON на backend (при наличии реализации `POST /functions/v1/access-requests` на сервере).

Журналы/курсы/маркетплейс **не** считать «полностью мигрированными»: повсеместно либо Supabase, либо **stub** в `shared/api`.

---

## 6. Что осталось добить

### Critical

| Модуль / файл | Что осталось | Почему важно | Тип миграции |
|---------------|--------------|--------------|--------------|
| `OrganizationContext`, `DashboardLayout`, крупные `Dashboard.tsx` | Перенос чтения организаций, уведомлений, метрик на REST backend | Без этого JWT и данные живут в разных системах | Заменить transport + единая модель org |
| `pages/sa/*Companies*`, `Organizations`, `Users`, `CourseDetail` (sa) | Все `supabase.from` / storage | Админка и материалы курсов | REST + storage на S3/Minio или backend |
| `DashboardCalendarSection.tsx`, `OrgAtzJournalView.tsx`, `OrgLaborJournalView.tsx` | Исправить **отсутствующий импорт `supabase`** или заменить на API организации | Сейчас **TS-ошибки** и сломанный runtime | Срочно: импорт либо `GET /organizations/:id` |
| `lib/supabase.ts` | Убрать хардкод ключей; удалить или подключить явно | Безопасность | Удалить legacy / env-only |

### Medium

| Модуль | Что осталось | Почему | Тип |
|--------|--------------|--------|-----|
| `shared/api/users.ts` — `saFetchMyUsers` | Заменить на `GET` backend | Список пользователей без Supabase | REST |
| `pages/learn/*`, `pages/user/*`, org learn | Назначения, тесты, прогресс | Обучение целиком на Supabase | REST + замена realtime |
| Маркетплейс (`vendor`, `org`, `sa`) | Продукты, заказы, realtime | Данные + live-обновления | REST/WebSocket + убрать `channel` |
| `briefingsApi` GET-функции | Реализовать backend READ | Сейчас пустые списки в UI | REST |
| `coursesApi.ts` | В файле заявлены TODO — stubs | Курсы не на backend | REST |

### Low

| Модуль | Что осталось | Тип |
|--------|--------------|-----|
| `useJournalHelpVideo.ts`, лендинг `CoursesSection` | Справочный контент из Supabase | REST или статика |
| `lib/supabase.ts` mockAuth | Помечен deprecated | Удалить после миграции |
| Документация/деплой `MWP/supabase/functions`, `deploy-function.*` | Решить, нужны ли параллельно Go | Организационная зачистка |

---

## 7. Мёртвый код и технический долг

- **`src/lib/supabase.ts`:** хардкод `VITE_SUPABASE_URL` / anon key; **нет внешних импортов** — кандидат на удаление или слияние с `supabaseClient` после аудита использования.
- **`mockAuth` в том же файле** — legacy.
- **AccessRequests.tsx:** большой shim `supabase` — временный слой; после полного backend для READ удалить обёртку и вызывать typed API.
- **`shared/api/coursesApi.ts`, часть `marketplaceApi.ts`, GET в `briefingsApi`:** заглушки с `console.warn` — долг до появления REST.
- **Env:** `VITE_SUPABASE_*` в `env.d.ts`, `Dockerfile`, `supabaseClient.ts` — нужны, пока есть любой прямой клиент.
- **Типы ответов PostgREST** — разбросаны по компонентам; после миграции — сменить на DTO с backend.

---

## 8. Финальный вывод

Миграция находится на этапе **«гибрид»**: **аутентификация и часть админских/edge POST-сценариев** переведены на **собственный backend с JWT** (`authService` + `apiClient`). **Основная доменная работа с данными** (дашборды, курсы, тесты, маркетплейс, журналы, storage, realtime) **по-прежнему выполняется через Supabase JS-клиент** к облачному проекту. Параллельно введены **API-слой и заглушки** (`coursesApi`, GET в `briefingsApi` и др.), которые готовят контракты под backend, но **часто возвращают пустые данные**.

**Следующий шаг (инженерно):** (1) починить **отсутствующие импорты `supabase`** или заменить три вызова на backend в `DashboardCalendarSection`, `OrgAtzJournalView`, `OrgLaborJournalView`; (2) составить **приоритетный список REST-эндпоинтов** по модулям (org dashboard → companies admin → learn → marketplace); (3) убрать **хардкод ключей** из `lib/supabase.ts`; (4) после переноса READ — отключить **Realtime** и **Storage** в Supabase на фронте.

---

## Обнаруженные проблемы / возможные баги

1. **`TS2304: Cannot find name 'supabase'`** в `DashboardCalendarSection.tsx`, `OrgAtzJournalView.tsx`, `OrgLaborJournalView.tsx` (подтверждено `tsc -p tsconfig.app.json`).
2. **`CompaniesEmployees.tsx` + `supabase.auth.admin`:** на клиенте обычно **недопустим service role**; нужно убедиться, что это либо безопасный прокси через backend, либо иначе ключ не утекает (требует проверки конфигурации — пометить «требует проверки»).
3. **Разные источники истины:** JWT говорит об одной организации, `profiles`/`org_admin_organizations` в Supabase — о другой при расхождении миграций.

---

## Чек-лист

- [ ] **Закрыто:** вход по email/password через backend; хранение JWT; `GET /functions/v1/auth/me`; часть `POST /functions/v1/*` через `apiClient`; публичный `chat-proxy` / sync (по факту деплоя backend).
- [ ] **Осталось:** все `supabase.from` / `auth.getUser` для бизнес-данных; Storage; Realtime channels; GET-стабы в `shared/api`; уведомления SA в `DashboardLayout`; список пользователей в `users.ts`; материалы курсов в SA `CourseDetail`.
- [ ] **Удалить после завершения миграции:** зависимость `@supabase/supabase-js`; `src/lib/supabase.ts` (или сократить); shim в `AccessRequests.tsx`; `VITE_SUPABASE_*` из фронтенд-сборки; прямые вызовы `supabase` в компонентах; заглушки TODO в `coursesApi` / `briefingsApi` GET.

---

## Приложение A — полный список файлов с `import { supabase } from '@/lib/supabaseClient'`

**48 файлов** (поиск по `src/`, апрель 2026):

1. `src/pages/sa/CompaniesClients.tsx`  
2. `src/pages/sa/CompaniesVendors.tsx`  
3. `src/pages/sa/Companies.tsx`  
4. `src/pages/sa/Organizations.tsx`  
5. `src/pages/org/Certificates.tsx`  
6. `src/pages/org/components/CertificateGeneratorSection.tsx`  
7. `src/pages/org/components/Connect1CModal.tsx`  
8. `src/pages/sa/Users.tsx`  
9. `src/pages/org/components/DashboardEmployeesSection.tsx`  
10. `src/pages/sa/CompaniesEmployees.tsx`  
11. `src/shared/api/users.ts`  
12. `src/layouts/DashboardLayout.tsx`  
13. `src/pages/org/Dashboard.tsx`  
14. `src/pages/org/dashboard/CoursesTab.tsx`  
15. `src/pages/sa/CourseDetail.tsx`  
16. `src/pages/learn/Courses.tsx`  
17. `src/contexts/OrganizationContext.tsx`  
18. `src/pages/vendor/Products.tsx`  
19. `src/pages/org/Statistics.tsx`  
20. `src/pages/org/CheckUp.tsx`  
21. `src/pages/org/Results.tsx`  
22. `src/pages/org/CompanyInfo.tsx`  
23. `src/pages/org/Profile.tsx`  
24. `src/pages/org/Marketplace.tsx`  
25. `src/pages/sa/Courses.tsx`  
26. `src/pages/sa/MarketplaceCategories.tsx`  
27. `src/pages/org/Storage.tsx` (также `supabaseStorage`)  
28. `src/pages/vendor/Profile.tsx`  
29. `src/pages/vendor/Company.tsx`  
30. `src/pages/sa/PublishedMarketplace.tsx`  
31. `src/components/reviews/ProductReviewSection.tsx`  
32. `src/pages/sa/MarketplaceValidation.tsx`  
33. `src/pages/sa/IntegrationRequests.tsx`  
34. `src/pages/learn/Calendar.tsx`  
35. `src/pages/user/TakeTest.tsx`  
36. `src/hooks/useJournalHelpVideo.ts`  
37. `src/pages/org/CourseDetail.tsx`  
38. `src/pages/learn/Profile.tsx`  
39. `src/pages/org/components/DashboardChecklistSection.tsx`  
40. `src/pages/learn/Journal.tsx`  
41. `src/components/landing/CoursesSection.tsx`  
42. `src/pages/user/Test.tsx`  
43. `src/pages/sa/CoursePricing.tsx`  
44. `src/pages/sa/Dashboard.tsx`  
45. `src/pages/vendor/Dashboard.tsx`  
46. `src/pages/sa/TakeTest.tsx`  
47. `src/pages/learn/Dashboard.tsx`  
48. `src/pages/org/BuildingSafetyCalculator.tsx`  

**Дополнительно:**

- `src/lib/supabaseClient.ts` — определение клиента.  
- `src/lib/supabase.ts` — реэкспорт и хелперы (импортирует тот же клиент).  
- `src/pages/sa/AccessRequests.tsx` — **не импортирует** клиент; локальный объект `supabase` (shim).  
- `src/pages/sa/Marketplace.tsx` — встречается только **комментарий** про отказ от прямого supabase для части товаров.  
- `src/pages/org/components/DashboardCalendarSection.tsx`, `OrgAtzJournalView.tsx`, `OrgLaborJournalView.tsx` — использование `supabase` **без импорта** (ошибки `TS2304`).

---

*Конец отчёта.*
