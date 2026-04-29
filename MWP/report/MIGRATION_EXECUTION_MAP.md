# MIGRATION EXECUTION MAP

**Проект:** `MWP/` (React + Vite + TypeScript).  
**База для карты:** предыдущий аудит + повторная проверка цепочек UI → hooks → `shared/api` → transport (`apiClient` / `authService` / `fetch`) и обязательных файлов из списка ниже.  
**Дата:** 2026-04-18.

---

## Критично в начале: compile / runtime риски

| Проблема | Файлы | Суть |
|----------|-------|------|
| **TS2304: Cannot find name 'supabase'** | `src/pages/org/components/DashboardCalendarSection.tsx`, `OrgAtzJournalView.tsx`, `OrgLaborJournalView.tsx` | Используется `supabase` без `import` — ломает `tsc -p tsconfig.app.json` и приведёт к **ReferenceError** при выполнении затронутых веток. |
| **Двойной источник сессии** | `supabaseClient.ts` (`persistSession`, `autoRefreshToken`) vs `authService` (JWT в `localStorage`) | Пользователь логинится через backend, но клиент Supabase Auth всё ещё может держать/обновлять **свою** сессию GoTrue — путаница при отладке и при постепенном отключении Supabase. |
| **Client-side admin** | `src/pages/sa/CompaniesEmployees.tsx` — `supabase.auth.admin.updateUserById` | **Admin API в браузере** с anon-клиентом обычно **не работает** (нет service role); если когда-то заработает из-за ключа — это **критичный security anti-pattern**. Правильная замена уже есть: `adminUpdateUser` в `usersApi.ts`. |
| **Хардкод ключей** | `src/lib/supabase.ts` → `supabaseConfig.anonKey` fallback | Ключ и URL зашиты в репозиторий — риск утечки и рассинхрона с `.env`. |

---

## 1. Реальный статус миграции

Легенда: **done** | **partial** | **not done** | **blocked** (упирается в отсутствие backend API).  
Сложность миграции оставшегося фронта: **easy** / **medium** / **hard**.

| Блок | Статус | Что уже есть | Что мешает | Сложность добить |
|------|--------|--------------|------------|------------------|
| **auth** | **done** (login/session) | `authService`: `POST /auth/login`, `GET /functions/v1/auth/me`; guards через `useAuthInfo` | Supabase-клиент всё ещё инициализируется; часть экранов вызывает `supabase.auth.getUser()` для данных, не для логина | easy (очистка дублирования) |
| **users/admin** | **partial** | `usersApi`: add/update/delete/import/org-create-employee и др.; `saCreateUser` / `saDeleteUser` в `users.ts` | `saFetchMyUsers` и почти все списки/редактирование в UI — **Supabase**; `CompaniesEmployees` — опасный `auth.admin` | medium |
| **organizations** | **partial** | JWT несёт `organization_id` | `OrganizationContext` полностью на **READ** Supabase (`org_admin_organizations`, `organizations`, `profiles`) | medium |
| **dashboard** | **partial** | — | `DashboardLayout`: уведомления SA + проверка org сотрудника через Supabase; `org/Dashboard.tsx` — очень большой объём Supabase | hard |
| **courses** | **not done** + **blocked** (API слой) | `coursesApi.ts` — типы и сигнатуры | Все функции — **stub** (`return []`/`null`, `console.warn`). Экраны используют **напрямую** `supabase` | hard + blocked |
| **tests** | **not done** | — | `user/Test.tsx`, `sa/TakeTest.tsx`, `learn/*` — Supabase | medium |
| **briefings** | **partial** + **blocked** | `briefingsApi`: POST-мутации на backend | Все **GET**/списки журналов и событий — **stub**; UI журналов опирается на пустые данные, параллельно org-views тянут имя org из сломанного `supabase` | hard + blocked |
| **marketplace** | **partial** + **blocked** | `generate-certificate`, approve-заявки через `requestsApi`/`marketplaceApi`; sync/chat — `fetch` | Страницы маркетплейса и заказы — **Supabase** + **realtime**; `marketplaceApi` GET/order CRUD — **stub/throw** | hard + blocked |
| **storage** | **not done** | — | `sa/CourseDetail.tsx` (`course-materials`), `org/Storage.tsx` и др. — `supabase.storage` | medium (нужен S3/MinIO + signed URL на backend) |
| **realtime** | **not done** | — | `channel` / `removeChannel` в learn/org/sa marketplace — Supabase Realtime | medium (WebSocket/SSE/polling на backend) |

---

## 2. Подробная таблица хвостов Supabase

Ниже — **инженерная карта**: не дублируем все сотни строк, а группируем по зонам и указываем типичные операции. Полный перечень файлов с `import ... supabaseClient` — **48 файлов** (см. `MIGRATION_AUDIT_SUPABASE_TO_BACKEND.md`, приложение A).

### 2.1 Ядро и контекст

| Файл | Где / что | Тип | Вызовы | Замена на backend сейчас | Что сделать | Приоритет |
|------|-----------|-----|--------|---------------------------|-------------|-----------|
| `src/contexts/OrganizationContext.tsx` | `load` | READ | `from('org_admin_organizations')`, `from('profiles')`, `from('organizations')` | Нет | `GET /functions/v1/me/organizations` или `GET /organizations?scope=admin` + согласовать с JWT | **critical** |
| `src/layouts/DashboardLayout.tsx` | `loadPendingRequests` | READ | `access_requests`, `marketplace_orders`, `course_purchase_requests` | Нет (stub в `marketplaceApi.get*` не подключён) | Единый `GET /functions/v1/sa/notifications/pending` или три GET | **critical** |
| `src/layouts/DashboardLayout.tsx` | employee org check | READ | `profiles.organization_id` | Можно частично из JWT `authService.me()` если бэкенд отдаёт флаг/орг | Расширить `/auth/me` или отдельный лёгкий GET | **medium** |
| `src/shared/api/users.ts` | `saFetchMyUsers` | READ | `from('profiles').or(...)` | Нет | `GET /functions/v1/sa/users?created_by=me` | **critical** |

### 2.2 Admin / companies / SA dashboard

| Файл | Тип | Примеры | Замена | Действие | Приоритет |
|------|-----|---------|--------|----------|-----------|
| `pages/sa/Companies*.tsx`, `Organizations.tsx`, `Users.tsx`, `Dashboard.tsx`, `CoursePricing.tsx`, `IntegrationRequests.tsx` | READ/WRITE | `supabase.from` по компаниям, заявкам, счётчикам | Частично нет | По доменным таблицам — REST под RLS на backend | **critical** |
| `pages/sa/CourseDetail.tsx` | READ/WRITE + **STORAGE** | курсы, секции, видео, тесты, загрузка в bucket | POST мутации частично помечены TODO | Backend для CRUD + presigned upload | **critical** |
| `pages/sa/CompaniesEmployees.tsx` | CREATE backend + **опасный UPDATE** | `adminAddUser` OK; **edit email** — `supabase.auth.admin` + `profiles.update` | `adminUpdateUser` уже в `usersApi` | Заменить edit на backend | **critical** (и quick win) |

### 2.3 Org dashboard и обучение

| Файл | Тип | Замена | Приоритет |
|------|-----|--------|-----------|
| `pages/org/Dashboard.tsx` | READ массовый + auth.getUser | Много REST агрегатов | **critical** |
| `pages/org/dashboard/CoursesTab.tsx`, `DashboardChecklistSection.tsx`, `CompanyInfo.tsx`, `CheckUp.tsx`, `Results.tsx`, `Statistics.tsx` | READ/WRITE | По сущностям | **medium**–**critical** |
| `pages/learn/*`, `pages/user/*`, `pages/org/CourseDetail.tsx` | READ/WRITE | `coursesApi` пока stub | **blocked** + **critical** |
| `pages/learn/Dashboard.tsx` | READ + **REALTIME** | Заменить канал на polling/WS | **medium** |

### 2.4 Маркетплейс и отзывы

| Файл | Тип | Замена | Приоритет |
|------|-----|--------|-----------|
| `pages/org/Marketplace.tsx`, `vendor/*`, `sa/Marketplace*.tsx`, `PublishedMarketplace.tsx`, `Storage.tsx` | READ/WRITE + realtime + **storage** | REST + события | **critical** |
| `components/reviews/ProductReviewSection.tsx` | READ/WRITE | REST | **medium** |

### 2.5 Журналы и специализированные API-файлы (ещё Supabase в UI или не используются)

Файлы `shared/api/videoSurveillanceJournal.ts`, `apsJournal.ts`, `extinguisherJournal.ts`, `marketplace.ts` — по коду содержат **TODO/stub** (аналогично `coursesApi`); фактические данные идут из **страниц org**, пока они на Supabase. При миграции — подключить реальные GET к тем же эндпоинтам, что появятся на backend.

### 2.6 Сломанные импорты (не хвост, а дефект)

| Файл | Тип | Вызов | Замена | Действие | Приоритет |
|------|-----|-------|--------|----------|-----------|
| `DashboardCalendarSection.tsx` | READ + auth | `supabase.from('profiles'/'courses'/...)` `auth.getUser` | REST + JWT | **Добавить import** или заменить на `apiClient` | **critical** |
| `OrgAtzJournalView.tsx` | READ | `from('organizations').select('name')` | `GET /organizations/:id` или контекст | Импорт или API | **critical** |
| `OrgLaborJournalView.tsx` | READ | то же | то же | то же | **critical** |

---

## 3. Таблица backend-ready мест (transport уже на наш сервер)

| Модуль / файл | Что уже ходит на backend | Можно считать «готово»? | Остаток / cleanup |
|---------------|---------------------------|-------------------------|-------------------|
| `src/lib/authService.ts` | `fetch` → `/auth/login`, `/functions/v1/auth/me` | **Да** для login/session | Убрать дублирование с Supabase Auth при полном отрезании |
| `src/lib/apiClient.ts` | Все пути с Bearer | **Да** | — |
| `src/shared/api/usersApi.ts` | POST admin/org employee | **Да** для перечисленных мутаций | Список пользователей всё ещё через Supabase в `users.ts` |
| `src/shared/api/requestsApi.ts` | approve access / course purchase | **Да** | Нужны GET списков заявок для UI без Supabase |
| `src/shared/api/briefingsApi.ts` | POST sign/create/delete/update schedule | **Частично** | Все READ — заглушки |
| `src/shared/api/marketplaceApi.ts` | certificate generate/download/delete; sync; chat | **Частично** | GET/marketplace CRUD — заглушки |
| `src/pages/AccessRequest.tsx` | `POST .../access-requests` | **Частично** | Зависит от реализации публичного POST на backend |
| `src/pages/sa/AccessRequests.tsx` | `approveAccessRequest`, `approveCoursePurchase`, `generateCertificate`, `adminAddUser` через shim → `apiClient` | **Нет** | `loadRequests()` **намеренно пустой**; отклонения заявок — TODO |
| `src/components/landing/ChatAssistant.tsx` | `chatProxy` | **Да** (если backend и `VITE_CHAT_SECRET` настроены) | — |
| `src/pages/org/components/Connect1CModal.tsx` | `generate-sync-token`, PDF | **Частично** | Имя организации ещё из Supabase |

---

## 4. Заглушки и «migration-ready» слои, которые ещё не работают

### 4.1 `src/shared/api/briefingsApi.ts`

| Функция | Поведение сейчас | Что не работает по-настоящему | Нужный backend |
|---------|------------------|-------------------------------|----------------|
| `getBriefingEvents` | `console.warn`, `return []` | Календарь/цепочки инструктажей без событий | `GET /functions/v1/briefing-events?employee_id=` |
| `getBriefingJournalEntries` | то же | Журналы сотрудника пустые | `GET .../briefing-journal-entries` |
| `getBriefingJournalEntriesForOrg` | то же | Org-журналы пустые (критично для UX) | `GET ...` с фильтрами org |
| `getLaborIncidentJournalEntries` / create / update / delete | warn + пусто/ошибка | Журнал НС не работает через API | CRUD `.../labor-incident-journal-entries` |

**Реальные POST** в том же файле уже идут через `apiClient` — миграция «наполовину».

### 4.2 `src/shared/api/marketplaceApi.ts`

| Функции | Поведение | Что сломано для пользователя |
|---------|-----------|-------------------------------|
| `getMarketplaceItems`, `getAllMarketplaceItems`, `getMarketplaceItemById` | `[]` / `null` | Любой UI, который вызвал бы эти функции, пустой |
| `create/update/deleteMarketplaceItem` | `throw` | Нельзя завершить CRUD только через API-слой |
| `get*Orders`, `createOrder`, `updateOrderStatus`, cancel, confirm | `[]` / `throw` | Заказы не через этот слой |
| `getAccessRequests`, `getIntegrationRequests`, `getCertificates` | `[]` | Списки не подтягиваются (дублирует проблему AccessRequests страницы) |

Параллельно **реальные** вызовы: `generateCertificate`, `downloadCertificate`, `deleteCertificate`, `syncFrom1C`, `chatProxy`.

### 4.3 `src/shared/api/coursesApi.ts`

Все экспортируемые `get*` / `upsert*` — **stub** (`console.warn`, `return []`/`null`/no-op). Пока экраны не переведены на эти функции и не подключён backend, **обучение остаётся на Supabase**.

### 4.4 `src/pages/sa/AccessRequests.tsx`

| Элемент | Суть |
|---------|------|
| Локальный **`const supabase = { ... }`** | Shim: `functions.invoke` → `apiClient.post`; `from` / `rpc` — заглушки с `TODO` |
| `loadRequests()` | **Явно** выставляет пустые массивы — список заявок **не загружается** ни откуда |
| Reject / часть PATCH | `alert` + TODO backend |

**Итог:** страница «готова» к backend по approve-потокам, **не готова** по спискам и отклонениям.

### 4.5 `src/lib/supabase.ts`

| Часть | Проблема |
|-------|----------|
| `supabaseConfig` fallback | Хардкод URL и **anon JWT** |
| `signUp` / `signIn` / `getSession` | Дублирование legacy Supabase Auth; **импорты из приложения не найдены** — мёртвый/опасный слой |
| `mockAuth` | Мёртвый fallback |

---

## 5. Список критичных проблем (расширенный)

1. **Compile:** три файла без импорта `supabase` (см. начало документа).
2. **Inconsistent source of truth:** JWT (`organization_id` в токене) vs `profiles` / `org_admin_organizations` в Supabase в `OrganizationContext`.
3. **Client-side admin:** `CompaniesEmployees` — `supabase.auth.admin.updateUserById` (см. выше).
4. **Hardcoded keys:** `src/lib/supabase.ts`.
5. **Пустой SA Inbox:** `AccessRequests` + уведомления в `DashboardLayout` завязаны на Supabase или на пустой `loadRequests` — риск «тихого» пустого UI после отключения Supabase.
6. **Stub слой:** `briefingsApi`/`coursesApi` создают впечатление готовности, но **READ не работает** — вводит в заблуждение при планировании.
7. **Прямая зависимость от Supabase Cloud:** 48 файлов с `supabaseClient` — любой cutover без backend для этих таблиц сломает продукт.

---

## 6. Пошаговый план добивки миграции

### Этап 0 — Стабилизация (1–2 дня)

**Что переводим / чиним:** compile-баги; самый опасный патч в `CompaniesEmployees`.  
**Почему первым:** без этого нельзя доверять сборке и безопасности.  
**Файлы:** `DashboardCalendarSection.tsx`, `OrgAtzJournalView.tsx`, `OrgLaborJournalView.tsx`, `CompaniesEmployees.tsx`.  
**Backend:** опционально мелкий `GET /organizations/:id` для имён (или только `import { supabase }` как временная мера — **хуже**).  
**Результат:** проект компилируется; редактирование email не требует `auth.admin` в браузере.

### Этап 1 — Организации и super-admin inbox

**Что:** `OrganizationContext`, уведомления в `DashboardLayout`, `saFetchMyUsers`, `GET` списков для `AccessRequests`.  
**Почему:** убирает смешение JWT + Supabase в **каждом** заходе org_admin и SA.  
**Файлы:** `OrganizationContext.tsx`, `DashboardLayout.tsx`, `shared/api/users.ts`, `pages/sa/AccessRequests.tsx`, новый модуль `shared/api/saNotifications.ts` (по желанию).  
**Endpoints (примерный контракт):**  
`GET /me/organizations`, `GET /sa/pending-requests` (агрегат), `GET /sa/users`, `GET /access-requests`, `GET /course-purchase-requests`, `GET /journal-requests`, `GET /integration-requests`.  
**Результат:** контекст организаций и заявки SA читаются только с backend.

### Этап 2 — Курсы и обучение (данные)

**Что:** заменить прямые `supabase` в learn/org/user course flows на вызовы **реализованных** методов `coursesApi` + backend.  
**Почему:** самый большой объём бизнес-логики и зависимость от Storage для материалов.  
**Файлы:** `pages/learn/*`, `pages/org/CourseDetail.tsx`, `pages/sa/CourseDetail.tsx`, `user/Test.tsx`, и т.д.  
**Endpoints:** пакет из комментариев в `coursesApi.ts` (courses, sections, videos, tests, assignments, progress, materials).  
**Результат:** обучение не трогает PostgREST; остаётся вынести файлы из Supabase Storage.

### Этап 3 — Маркетплейс и заказы

**Что:** REST для продуктов/заказов; отключить Realtime; загрузка изображений через backend.  
**Файлы:** `pages/sa/Marketplace*.tsx`, `vendor/*`, `org/Marketplace.tsx`, `Storage.tsx`.  
**Endpoints:** из комментариев `marketplaceApi.ts`.  
**Результат:** нет `channel()` и прямых insert в `products` с фронта.

### Этап 4 — Журналы и инструктажи

**Что:** реализовать GET в `briefingsApi`; убрать остаточные прямые запросы в org learn journal pages.  
**Файлы:** hooks `useBriefing*`, `use*Journal*`, org journal views.  
**Результат:** списки журналов с backend, мутации уже есть.

### Этап 5 — Storage и Realtime cleanup

**Что:** presigned URLs, замена Realtime на polling/WebSocket от backend.  
**Результат:** можно удалить `supabase.storage` и `channel` с фронта.

### Этап 6 — Полное удаление `@supabase/supabase-js`

**Что:** удалить `supabaseClient.ts`, env, shim, legacy `supabase.ts`.  
**Результат:** фронт только JWT + REST.

---

## 7. Быстрые победы (easy)

| Задача | Файл | Эффект |
|--------|------|--------|
| Добавить `import { supabase } from '@/lib/supabaseClient'` **или** заменить 1 запрос на `apiClient` | `DashboardCalendarSection.tsx`, `OrgAtzJournalView.tsx`, `OrgLaborJournalView.tsx` | Убирает **TS2304** и runtime crash |
| Заменить `supabase.auth.admin.updateUserById` + `profiles.update` на **`adminUpdateUser`** (расширить payload email, если API позволяет) | `CompaniesEmployees.tsx` | Убирает client-side admin anti-pattern |
| Удалить или изолировать **`src/lib/supabase.ts`** хардкод + `mockAuth` | `lib/supabase.ts` | Безопасность и ясность |
| Подключить **`loadRequests`** в `AccessRequests.tsx` к первому готовому **GET** endpoint (даже один тип заявок) | `AccessRequests.tsx` | SA снова видит очередь без Supabase |
| В **`DashboardLayout`** заменить проверку `profiles.organization_id` на поле из **`authService.me()`**, если backend добавит `has_organization` / `organization_id` в ответ | `DashboardLayout.tsx` | Меньше смешения |

---

## 8. Что нельзя добить без backend

- Все **GET** из `coursesApi.ts`.
- Все **GET**/листы из `briefingsApi.ts` (журналы, события, НС).
- Все **GET**/CRUD заказов и товаров из `marketplaceApi.ts` (кроме уже работающих certificate/sync/chat).
- Списки заявок для **AccessRequests** и **уведомлений SA**.
- Любая замена **Storage** и **Realtime** без серверных аналогов.

**Фронт уже «подготовил» сигнатуры** — блокер почти всегда **реализация REST** на Go (или прокси к той же БД).

---

## 9. Cleanup после завершения миграции

**Удалить / упростить:**

- Зависимость **`@supabase/supabase-js`**, **`src/lib/supabaseClient.ts`**, **`src/lib/supabase.ts`**.
- Переменные **`VITE_SUPABASE_URL`**, **`VITE_SUPABASE_ANON_KEY`** из фронта и Docker build args.
- **Shim** `const supabase = { ... }` в `AccessRequests.tsx`.
- **Stub-функции** в `coursesApi`/`marketplaceApi`/`briefingsApi` — заменить телами с `apiClient` или удалить файл, если типы переедут в `shared/types`.
- **`console.warn`** в stub-слое.
- Дублирующие **GoTrue** настройки в `supabaseClient` (persist session).
- Старые **edge** деплой-скрипты в `MWP/supabase/functions` — по политике команды (фронт cleanup отдельно от инфры).

---

## Executive summary

Мы **уже прошли** разделение: **вход и идентификация** живут на **backend JWT**; **часть бывших Edge POST** реализована через **`apiClient`** (`usersApi`, `requestsApi`, мутации `briefingsApi`, сертификаты/sync/chat в `marketplaceApi`). При этом **основная доменная модель** (организации, дашборды, курсы, тесты, маркетплейс, журналы, файлы) всё ещё читается и пишется через **Supabase PostgREST и Storage**, плюс **Realtime** на маркетплейсе и learn dashboard.

Параллельно добавлен **API-слой-«фасад»** (`coursesApi`, GET-часть `marketplaceApi`/`briefingsApi`), но он в основном **заглушки** — **не путать с готовностью**.

**Осталось по объёму:** реализовать на backend **READ и списки** для тех же сущностей, затем **поэтапно вырезать** 48 файлов с `supabaseClient`, перенести **файлы** и **live-обновления**, убрать **двойную auth-сессию**.

**Следующий шаг на практике:** **Этап 0 + Этап 1** — починить три compile-файла, убрать `auth.admin` из браузера, договорить **GET организаций и заявок** с backend; это снимает больше всего «смешанного» трафика и делает SA-инбокс предсказуемым без Supabase.

---

*Конец документа.*
