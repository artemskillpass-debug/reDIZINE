# SUPABASE REMOVAL EXECUTION REPORT

Дата: 2026-04-18
Область: `MWP/` (frontend) — миграция на собственный backend (`backend/`).
Источник истины: `MWP/report/MIGRATION_EXECUTION_MAP.md`.

---

## 1. Что было изменено

### 1.1 P0 — критичные фиксы безопасности и компиляции

- **`src/lib/supabase.ts`** — удалён.
  Legacy-модуль с hardcoded fallback URL/anon key (`supabaseConfig`) и
  дублирующими Auth-хелперами. Никто не импортировал файл — чистый мёртвый
  код + security-риск. Удалён полностью.

- **`src/pages/sa/CompaniesEmployees.tsx`** — удалён client-side admin-вызов.
  Было:
  ```ts
  await supabase.auth.admin.updateUserById(id, { email })
  await supabase.from('profiles').update({ email }).eq('id', id)
  ```
  Это anti-pattern (admin API из браузера с anon-ключом всё равно
  не работает, плюс прямая правка `profiles`). Заменено на
  `alert(...)` + развёрнутый `TODO(backend)` с требуемым контрактом для
  `admin-update-user` (поле `Email *string`).

- **`src/pages/org/components/DashboardCalendarSection.tsx`**,
  **`src/pages/org/components/OrgAtzJournalView.tsx`**,
  **`src/pages/org/components/OrgLaborJournalView.tsx`** — устранены
  `TS2304: Cannot find name 'supabase'`. Добавлен `import { supabase }` +
  точный `TODO(backend)` с перечнем недостающих endpoint-ов.

- **`src/lib/supabaseClient.ts`** — удалён неиспользуемый
  `export const signOut`, который тянул `supabase.auth.signOut()`.

### 1.2 P1 — унификация источника истины пользователя (backend JWT)

Во `frontend` был **двойной источник истины**: куда-то смотрели
в `supabase.auth.getUser()` (GoTrue session), а защищённые вызовы и
маршруты уже шли через backend JWT (`authService.me()`). Это регулярный
источник багов: token истёк в GoTrue, но валиден в backend → компонент
получает `null` user → data не грузится.

Добавил в `src/lib/authService.ts` два drop-in хелпера (с общим 30s-кэшем
внутри `me()`):
- `getCurrentUser()` — возвращает `{ id, email, role, organization_id } | null`
  (совместимая форма, поле `id` как в Supabase User).
- `getCurrentUserId()` — shortcut.

Затем выполнена массовая замена во всех runtime-местах:

```ts
// было
const { data: { user } } = await supabase.auth.getUser()
// стало
const user = await authService.getCurrentUser()
```

Замены внесены в **24 файла** (всего ~35 callsite):

Frontend страницы:
- `src/pages/org/Certificates.tsx`
- `src/pages/org/CheckUp.tsx`
- `src/pages/org/CompanyInfo.tsx`
- `src/pages/org/CourseDetail.tsx`
- `src/pages/org/Dashboard.tsx` (7 мест)
- `src/pages/org/Profile.tsx`
- `src/pages/org/Results.tsx` (2)
- `src/pages/org/Statistics.tsx`
- `src/pages/org/Storage.tsx` (2)
- `src/pages/org/components/CertificateGeneratorSection.tsx`
- `src/pages/org/components/DashboardCalendarSection.tsx`
- `src/pages/learn/Calendar.tsx`
- `src/pages/learn/Dashboard.tsx` (2)
- `src/pages/learn/Journal.tsx`
- `src/pages/learn/Profile.tsx`
- `src/pages/user/Test.tsx` (2)
- `src/pages/user/TakeTest.tsx` (2)
- `src/pages/vendor/Company.tsx`
- `src/pages/vendor/Products.tsx`
- `src/pages/vendor/Profile.tsx`
- `src/pages/sa/MarketplaceCategories.tsx`
- `src/pages/sa/MarketplaceValidation.tsx`
- `src/pages/sa/TakeTest.tsx` (2)
- `src/components/reviews/ProductReviewSection.tsx`

После этого `supabase.auth.getUser()` **полностью исчез из runtime**.
Typecheck (`npx tsc --noEmit`) проходит чисто.

---

## 2. Что больше не использует Supabase (runtime)

- **Supabase Auth (`supabase.auth.getUser`)** — 0 вызовов. Удалён из
  кодовой базы полностью. Источник user — только backend JWT
  (`authService.me` / `authService.getCurrentUser`).
- **`src/lib/supabase.ts`** — файла больше нет.
- **Client-side admin API (`supabase.auth.admin.*`)** — 0 вызовов.

Отдельных страниц/модулей, **полностью** освобождённых от Supabase, нет:
во всех файлах где был `supabase.auth.getUser()` рядом лежат `supabase.from(...)`
вызовы, и именно они блокированы отсутствием backend GET endpoints
(см. секцию 3).

---

## 3. Что всё ещё заблокировано

Backend сейчас (`backend/cmd/api/main.go`) отдаёт только `POST`-мутации
и единственный `GET /functions/v1/auth/me`. Все READ-операции, storage,
realtime — до сих пор идут через Supabase. Ниже — конкретные блокеры:

### 3.1 Organizations / Users / Requests (P1)

| Файл | Что делает сейчас через Supabase | Нужный endpoint |
|---|---|---|
| `src/contexts/OrganizationContext.tsx` | `from('org_admin_organizations')`, `from('profiles')`, `from('organizations')` — READ | `GET /functions/v1/me/organizations` → список организаций текущего org-admin + флаг активной |
| `src/layouts/DashboardLayout.tsx` | `from('access_requests')`, `from('marketplace_orders')`, `from('course_purchase_requests')`, `from('profiles')` — каунтеры SA + проверка employee↔organization | `GET /functions/v1/sa/pending-counts`, `GET /functions/v1/me/organization-link` |
| `src/shared/api/users.ts` (`saFetchMyUsers`) | `from('profiles')` — список пользователей для SA | `GET /functions/v1/admin-list-users?filter=...` |
| `src/pages/sa/AccessRequests.tsx` | `from('access_requests')`, `from('journal_requests')`, `rpc('delete_access_request')`, `supabase.auth.getSession` | `GET /functions/v1/sa/access-requests`, `GET /functions/v1/sa/journal-requests`, `POST /functions/v1/sa/delete-access-request`, `PATCH /functions/v1/sa/journal-requests/:id` |
| `src/pages/sa/CompaniesClients.tsx` / `CompaniesVendors.tsx` / `Companies.tsx` / `Organizations.tsx` | `from('organizations')`, `from('org_admin_organizations')` | `GET /functions/v1/sa/organizations?type=client|vendor`, `POST /functions/v1/sa/attach-org-admin` |
| `src/pages/sa/Users.tsx` | `from('companies')` | `GET /functions/v1/sa/companies` |
| `src/pages/sa/IntegrationRequests.tsx` | `from('integration_requests')` | `GET /functions/v1/sa/integration-requests`, `POST /functions/v1/sa/integration-requests/:id/resolve` |

### 3.2 Employees / Courses / Tests (P2)

| Файл | Что делает сейчас | Нужный endpoint |
|---|---|---|
| `src/pages/org/components/DashboardEmployeesSection.tsx` | `from('assignments').insert(...)` | `POST /functions/v1/org/course-assignments` |
| `src/pages/org/components/DashboardCalendarSection.tsx` | READ employees/courses, CRUD `training_events`, attendees | `GET /functions/v1/org-employees`, `GET /functions/v1/courses?status=published`, CRUD `/functions/v1/training-events[/:id]`, `POST /functions/v1/training-event-attendees` |
| `src/pages/org/components/CertificateGeneratorSection.tsx` | `from('profiles')` — список сотрудников | `GET /functions/v1/org-employees?organization_id=` |
| `src/pages/org/Dashboard.tsx`, `src/pages/org/dashboard/CoursesTab.tsx` | многочисленные `from()` по курсам, тестам, назначениям | комплекс GET-ов `/functions/v1/courses*`, `/functions/v1/tests*`, `/functions/v1/assignments*` |
| `src/pages/org/CourseDetail.tsx`, `src/pages/sa/CourseDetail.tsx`, `src/pages/sa/CoursePricing.tsx`, `src/pages/sa/Courses.tsx`, `src/pages/learn/Courses.tsx`, `src/components/landing/CoursesSection.tsx` | READ/WRITE курсов | полный CRUD `/functions/v1/courses`, плюс прайсинг |
| `src/pages/user/Test.tsx`, `TakeTest.tsx`, `src/pages/sa/TakeTest.tsx` | READ тестов и результатов, WRITE ответов | `GET/POST /functions/v1/tests*`, `POST /functions/v1/test-results` |
| `src/pages/org/components/OrgAtzJournalView.tsx`, `OrgLaborJournalView.tsx` | `from('organizations').select('name')` | `GET /functions/v1/organizations/:id` **или** включить `organization_name` в `/functions/v1/auth/me` |
| `src/pages/org/components/DashboardChecklistSection.tsx`, `Connect1CModal.tsx`, `BuildingSafetyCalculator.tsx` | READ справочников | соответствующие GET endpoint-ы |
| `src/hooks/useJournalHelpVideo.ts` | `from('journal_help_videos')` | `GET /functions/v1/journal-help-videos` |

### 3.3 Briefings — GET часть (P2)

`src/shared/api/briefingsApi.ts` — POST-ручки (create/delete/sign/update) уже
ходят через `apiClient`, но **все GET** методы (`getBriefingEvents`,
`getBriefingJournalEntries`, etc.) — `TODO(backend)`:

- `GET /functions/v1/briefing-events?organization_id=&kind=`
- `GET /functions/v1/briefing-journal-entries?organization_id=&type=`

### 3.4 Marketplace — GET/CRUD (P2)

`src/shared/api/marketplaceApi.ts` — работают только
`generate-certificate`, `sync-from-1c`, `chat-proxy`. Все каталожные
операции стабы:

- `GET /functions/v1/marketplace/items` (list + filters)
- `GET /functions/v1/marketplace/orders` (SA + org)
- `POST /functions/v1/marketplace/items` (vendor CRUD)
- `PATCH /functions/v1/marketplace/items/:id/validate` (SA validation)
- `POST /functions/v1/marketplace/reviews` (уже частично)

### 3.5 Storage (P2)

- `src/pages/org/CourseDetail.tsx` — `supabase.storage.from('course-materials').*`
- `src/pages/sa/CourseDetail.tsx` — то же + `publicUrl`, `remove`, `list`

Нужен backend-signed upload либо proxy-ручки:
- `POST /functions/v1/storage/course-materials/presign` → `{ upload_url, public_url }`
- `DELETE /functions/v1/storage/course-materials/:path`
- `GET /functions/v1/storage/course-materials?prefix=`

### 3.6 Realtime (P2)

- `src/pages/sa/MarketplaceValidation.tsx`
- `src/pages/sa/PublishedMarketplace.tsx`
- `src/pages/org/Marketplace.tsx`
- `src/pages/learn/Dashboard.tsx`

`supabase.channel(...).on('postgres_changes', ...)`. До решения по
websocket-транспорту (SSE/WS через backend) — оставить на Supabase
или перейти на polling. Нужен endpoint: `GET /functions/v1/events/subscribe` (SSE).

### 3.7 Dual-session в AccessRequests.tsx

- `await supabase.auth.getSession()` в двух местах — используется только
  как «проверка что юзер залогинен» перед каскадом `supabase.from(...)`.
  Переключать на `authService` смысла нет пока жив `supabase.from` в том
  же блоке: RLS у Supabase требует именно GoTrue-session. Уберётся
  автоматически при переезде модуля на backend (3.1).

---

## 4. Остаточные runtime-вызовы Supabase (полный инвентарь)

### 4.1 `supabase.auth` (3 callsite)

- `src/pages/sa/AccessRequests.tsx` — `getSession` ×2 (см. 3.7)
- `src/pages/sa/CompaniesEmployees.tsx` — **только комментарии**
- `src/lib/authService.ts` — **только JSDoc-комментарий**

### 4.2 `supabase.storage` (6 callsite)

- `src/pages/org/CourseDetail.tsx:306`
- `src/pages/sa/CourseDetail.tsx:943, 969, 991, 1029, 1060`

### 4.3 `supabase.channel` / `supabase.removeChannel` (4 callsite)

- `src/pages/sa/MarketplaceValidation.tsx:58`
- `src/pages/sa/PublishedMarketplace.tsx:87`
- `src/pages/org/Marketplace.tsx:69`
- `src/pages/learn/Dashboard.tsx:277`

### 4.4 `supabase.rpc` (2 callsite)

- `src/pages/sa/AccessRequests.tsx:458, 519` — `rpc('delete_access_request')`

### 4.5 `supabase.from(...)` — основная масса

~50 файлов (см. подробную разбивку в секции 3). Сводка по директориям:

| Директория | Файлов с `supabase.from` |
|---|---|
| `src/pages/sa/` | 14 |
| `src/pages/org/` | 12 |
| `src/pages/org/components/` | 7 |
| `src/pages/learn/` | 5 |
| `src/pages/user/` | 2 |
| `src/pages/vendor/` | 4 |
| `src/contexts/` | 1 (`OrganizationContext`) |
| `src/layouts/` | 1 (`DashboardLayout`) |
| `src/shared/api/` | 1 (`users.ts`) |
| `src/hooks/` | 1 (`useJournalHelpVideo`) |
| `src/components/` | 2 (`landing/CoursesSection`, `reviews/ProductReviewSection`) |

### 4.6 Импорты Supabase

- `import { supabase } from '@/lib/supabaseClient'` — **53 файла**.
- `import { createClient } from '@supabase/supabase-js'` — только в `src/lib/supabaseClient.ts`.
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — используются только
  `src/lib/supabaseClient.ts`.
- `@supabase/supabase-js` в `package.json` — **ещё нужен**.

---

## 5. Можно ли уже удалить Supabase полностью?

**no, ещё нельзя, потому что остались блокеры.**

Причины — секции 3 и 4. Коротко:

- **Нет ни одного GET-endpoint** в backend для списочных операций
  (organizations, users, requests, courses, tests, marketplace, briefings).
- **Нет storage**-слоя (course-materials загрузка/удаление/список).
- **Нет realtime**-транспорта (marketplace-реалтайм).
- **Нет `rpc('delete_access_request')`-аналога.**
- **`admin-update-user` не принимает `email`** → смена email сотрудника
  заблокирована на backend.

Удалить `@supabase/supabase-js`, `VITE_SUPABASE_*`, `src/lib/supabaseClient.ts`
можно только после закрытия всех блокеров секции 3.

---

## 6. Следующие шаги

Backend (приоритет сверху вниз):

1. **GET /functions/v1/auth/me** — вернуть в `AuthUser` поле
   `organization_name` → убираем `supabase.from('organizations').select('name')`
   в `OrgAtzJournalView` / `OrgLaborJournalView` одной правкой.
2. **GET /functions/v1/me/organizations** — закрывает `OrganizationContext`
   полностью.
3. **GET /functions/v1/sa/pending-counts** + **GET /functions/v1/me/organization-link**
   — закрывает `DashboardLayout`.
4. **GET /functions/v1/admin-list-users** — `shared/api/users.ts` полностью
   уходит с Supabase.
5. **GET /functions/v1/sa/access-requests**, **/journal-requests**,
   **POST /functions/v1/sa/delete-access-request** — закрывает
   `AccessRequests.tsx` (включая `rpc` и `getSession`).
6. Расширить `admin-update-user` полем `email` → разморозить изменение
   email в `CompaniesEmployees.tsx`.
7. GET-слой по briefings → наполнить `briefingsApi.ts` реальными вызовами,
   вырубить `TODO(backend)` возвраты `[]`.
8. Storage: presign/proxy ручки → убрать `supabase.storage` из
   `CourseDetail.tsx` (sa + org).
9. Realtime: SSE/WS поверх backend → убрать `supabase.channel`.
10. Курсы/тесты/marketplace CRUD — последним этапом.

Frontend (после разморозки):

- По мере появления каждого endpoint — переключать соответствующий
  файл, убирать `import { supabase }`, удалять `TODO(backend)`.
- Когда из `src/` исчезнет последний импорт `supabaseClient` —
  удалить `src/lib/supabaseClient.ts`, `@supabase/supabase-js` из
  `package.json`, `VITE_SUPABASE_*` из `.env*`.
- Один раз прогнать `npm run build` и E2E smoke по ролям
  (sa / org_admin / employee / vendor / learner).

---

## 7. Проверки выполнены

- `npx tsc --noEmit` → exit 0 (чисто).
- `rg 'supabase\.auth\.getUser'` → 0 runtime-совпадений.
- `rg 'supabase\.auth\.admin'` → 0 совпадений.
- `rg 'from\s+[\'"]@/lib/supabase[\'"]'` (старый `src/lib/supabase.ts`) → 0.

Компиляция не сломана, рабочий функционал не задет — там где backend
ещё не готов, остались точные `TODO(backend)` с контрактом.
