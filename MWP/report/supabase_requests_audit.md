# Supabase Requests Audit

Аудит обращений к Supabase в коде под `src/` (поиск: `createClient`, `supabase.from` / `auth` / `storage` / `rpc` / `functions.invoke` / `channel`, хелперы в `lib/`). Дата: 2026-04-15.

**Условные обозначения в колонке «Нужно заменить на»:** в рамках аудита код не менялся; указано `—` — замена на REST/API по отдельному плану миграции.

---

## Инициализация клиента

### `src/lib/supabaseClient.ts`
- **[инициализация клиента]** `createClient()` из `@supabase/supabase-js`, единый экземпляр `supabase`, алиас `supabaseStorage`, хелпер `signOut()` → `supabase.auth.signOut()`.
- **Нужно заменить на:** —

### `src/lib/supabase.ts`
- **[инициализация / реэкспорт]** реэкспорт `supabase` из `./supabaseClient`, конфиг `supabaseConfig`.
- **Запросы:** `signUp`, `signIn` (`signInWithPassword`), `signOut`, `getCurrentUser`, `getSession`, `getProfile` → `from('profiles').select('*').eq('id', userId).maybeSingle()`.
- **Нужно заменить на:** —

---

## Модуль: Auth (вход, сессия, guards)

### `src/pages/Login.tsx`
- **Тип:** `supabase.auth.signInWithPassword()`; после входа — `from('profiles').select(...)` (проверка профиля).
- **Таблица / метод:** `auth.signInWithPassword`, `profiles`.
- **Нужно заменить на:** —

### `src/routes/PublicRouteGuard.tsx`
- **Тип:** `getSession()`, при необходимости `signOut()`.
- **Таблица / метод:** `auth.getSession`, `auth.signOut`.
- **Нужно заменить на:** —

### `src/routes/guards/RequireAuth.tsx`
- **Тип:** `getSession()`, `onAuthStateChange`.
- **Таблица / метод:** `auth.getSession`, `auth.onAuthStateChange`.
- **Нужно заменить на:** —

### `src/routes/guards/ProtectedRouteSuperAdmin.tsx`
- **Тип:** `supabase.rpc('is_super_admin')`.
- **Таблица / метод:** RPC `is_super_admin`.
- **Нужно заменить на:** —

### `src/hooks/useAuthInfo.ts`
- **Тип:** `getUser()`, `signOut()` (при ошибках JWT), `from('profiles').select/update`, `onAuthStateChange`.
- **Таблица / метод:** `profiles` (роль, RBAC-повышение super_admin по email).
- **Нужно заменить на:** —

### `src/hooks/useIsSuperAdmin.ts`
- **Тип:** `supabase.rpc('is_super_admin')`.
- **Таблица / метод:** RPC `is_super_admin`.
- **Нужно заменить на:** —

### `src/shared/components/Header.tsx`
- **Тип:** `supabase.auth.signOut()`.
- **Таблица / метод:** `auth.signOut`.
- **Нужно заменить на:** —

### `src/layouts/DashboardLayout.tsx`
- **Тип:** `auth.signOut()`; для SA — уведомления: `from('access_requests')`, `from('marketplace_orders')`, `from('course_purchase_requests')`; для employee — `getUser()` + `from('profiles').select('organization_id')`.
- **Таблица / метод:** `access_requests`, `marketplace_orders`, `course_purchase_requests`, `profiles`, auth.
- **Нужно заменить на:** —

---

## Модуль: Landing / публичные страницы

### `src/components/landing/CoursesSection.tsx`
- **Тип:** множественные `from(...)` — каталог курсов, цены (`course_pricing`, `industrial_safety_pricing`), заявки `course_purchase_requests`, `courses` и др. (длинная страница лендинга).
- **Таблица / метод:** `course_pricing`, `industrial_safety_pricing`, `courses`, `course_purchase_requests`, и связанные select/insert.
- **Нужно заменить на:** —

### `src/pages/AccessRequest.tsx`
- **Тип:** `from('access_requests').insert(...)`.
- **Таблица / метод:** `access_requests`.
- **Нужно заменить на:** —

### `src/components/landing/ChatAssistant.tsx`
- **Тип:** не клиент `supabase.*`; парсинг URL проекта и **прямой вызов** Edge Function по URL `https://<ref>.supabase.co/functions/v1/chat-proxy` (fetch).
- **Таблица / метод:** Edge `chat-proxy` (HTTP).
- **Нужно заменить на:** —

---

## Модуль: Личный кабинет — сотрудник (`/learn`, Employee)

### `src/pages/learn/Dashboard.tsx`
- **Тип:** `getUser()`, `from('assignments')`, `from('training_event_attendees')`; Realtime `channel` / `removeChannel` на изменения назначений.
- **Таблица / метод:** `assignments`, `training_event_attendees`, Realtime.
- **Нужно заменить на:** —

### `src/pages/learn/Courses.tsx`
- **Тип:** `getUser()`, `from('assignments')`.
- **Таблица / метод:** `assignments`.
- **Нужно заменить на:** —

### `src/pages/learn/CourseDetail.tsx`
- **Тип:** `getUser()`; запросы к `assignments`, `courses`, `course_videos`, `course_sections`, `course_tests`, `video_progress`, `test_results`, `journal_entries`; `storage.from('course-materials')`.
- **Таблица / метод:** перечисленные таблицы + bucket `course-materials`.
- **Нужно заменить на:** —

### `src/pages/learn/Calendar.tsx`
- **Тип:** `getUser()`.
- **Таблица / метод:** `auth.getUser`.
- **Нужно заменить на:** —

### `src/pages/learn/Profile.tsx`
- **Тип:** `getUser()`.
- **Таблица / метод:** `auth.getUser`.
- **Нужно заменить на:** —

### `src/pages/learn/Journal.tsx`
- **Тип:** `getUser()`.
- **Таблица / метод:** `auth.getUser`.
- **Нужно заменить на:** —

### `src/pages/learn/LegacyEmployeeJournal.tsx`
- **Тип:** `getUser()`, `from('assignments').update`, Realtime `channel` / `removeChannel`.
- **Таблица / метод:** `assignments`, Realtime.
- **Нужно заменить на:** —

### `src/pages/learn/BriefingJournalPage.tsx`
- **Тип:** `functions.invoke('sign_briefing_event', ...)`.
- **Таблица / метод:** Edge `sign_briefing_event`.
- **Нужно заменить на:** —

### `src/pages/learn/EmployeeJournalPage.tsx`
- **Тип:** `functions.invoke('sign_briefing_event', ...)`.
- **Таблица / метод:** Edge `sign_briefing_event`.
- **Нужно заменить на:** —

### `src/pages/learn/EmployeeFireJournalPage.tsx`
- **Тип:** `functions.invoke('sign_briefing_event', ...)`.
- **Таблица / метод:** Edge `sign_briefing_event`.
- **Нужно заменить на:** —

### `src/pages/learn/EmployeeAtzJournalPage.tsx`
- **Тип:** `functions.invoke('sign_briefing_event', ...)`.
- **Таблица / метод:** Edge `sign_briefing_event`.
- **Нужно заменить на:** —

### `src/pages/learn/EmployeeLaborJournalPage.tsx`
- **Тип:** `functions.invoke('sign_briefing_event', ...)`.
- **Таблица / метод:** Edge `sign_briefing_event`.
- **Нужно заменить на:** —

---

## Модуль: Личный кабинет — организация (`/org`)

### `src/contexts/OrganizationContext.tsx`
- **Тип:** `getUser()`, `from('org_admin_organizations')`, `from('profiles')`.
- **Таблица / метод:** `org_admin_organizations`, `profiles`.
- **Нужно заменить на:** —

### `src/pages/org/Dashboard.tsx`
- **Тип:** многократно `getUser()`; `from('briefing_journal_entries')` (агрегаты); прочие запросы к данным орг-дашборда (файл большой).
- **Таблица / метод:** `briefing_journal_entries`, `profiles`, др. по коду страницы.
- **Нужно заменить на:** —

### `src/pages/org/Profile.tsx`
- **Тип:** `getUser()`, `from('profiles')`.
- **Таблица / метод:** `profiles`.
- **Нужно заменить на:** —

### `src/pages/org/Storage.tsx`
- **Тип:** `getUser()`, `from('documents')` CRUD; `storage.from('documents')` — upload, `getPublicUrl`, `createSignedUrl`, `remove`.
- **Таблица / метод:** `documents`, Storage bucket `documents`.
- **Нужно заменить на:** —

### `src/pages/org/Statistics.tsx`
- **Тип:** `getUser()`, `from('profiles')`, `from('test_results')`.
- **Таблица / метод:** `profiles`, `test_results`.
- **Нужно заменить на:** —

### `src/pages/org/Results.tsx`
- **Тип:** `getUser()`, `from('profiles')`, `from('assignments')`, `from('test_results')`, `from('video_progress')`.
- **Таблица / метод:** `profiles`, `assignments`, `test_results`, `video_progress`.
- **Нужно заменить на:** —

### `src/pages/org/Certificates.tsx`
- **Тип:** `getUser()`, выборки `profiles`, `courses`, `certificates`, `org_certificates`; несколько `functions.invoke('generate-certificate', ...)`.
- **Таблица / метод:** `profiles`, `courses`, `certificates`, `org_certificates`; Edge `generate-certificate`.
- **Нужно заменить на:** —

### `src/pages/org/CourseDetail.tsx`
- **Тип:** `getUser()`, `storage` (материалы курса), запросы к курсам/назначениям (см. файл).
- **Таблица / метод:** курсовые таблицы + Storage (аналогично learn-версии по смыслу).
- **Нужно заменить на:** —

### `src/pages/org/CompanyInfo.tsx`
- **Тип:** `getUser()`; массовые запросы к `profiles`, `assignments`, `organizations`, `courses`, событиям/обучению и обновлениям (очень большой файл).
- **Таблица / метод:** `profiles`, `assignments`, `organizations`, `courses`, `training_events` / связанные — по сценариям в коде.
- **Нужно заменить на:** —

### `src/pages/org/CheckUp.tsx`
- **Тип:** запросы к `organizations`, `profiles`, `courses`, `assignments`, `industry_required_categories`, `check_ups`.
- **Таблица / метод:** перечисленные.
- **Нужно заменить на:** —

### `src/pages/org/Marketplace.tsx`
- **Тип:** Realtime `channel` на `products`; `from('marketplace_categories')`, `from('products')` с join на `organizations`.
- **Таблица / метод:** `marketplace_categories`, `products`, Realtime `products`.
- **Нужно заменить на:** —

### `src/pages/org/dashboard/CoursesTab.tsx`
- **Тип:** `from('assignments').insert(...)`.
- **Таблица / метод:** `assignments`.
- **Нужно заменить на:** —

### `src/pages/org/components/DashboardChecklistSection.tsx`
- **Тип:** `from('organizations').update` (тип объекта и карточка реквизитов).
- **Таблица / метод:** `organizations`.
- **Нужно заменить на:** —

### `src/pages/org/components/DashboardCalendarSection.tsx`
- **Тип:** `from('profiles')`, `from('courses')`, `from('training_event_attendees')`, `from('briefing_events')`, `from('training_events')`; Edge: `org-create-fire-briefing-event`, `org-create-atz-briefing-event`, `org-create-labor-briefing-event`, `update_briefing_event_schedule`, `org-delete-briefing-event`; `from('training_events').delete`.
- **Таблица / метод:** перечисленные таблицы + перечисленные Edge Functions.
- **Нужно заменить на:** —

### `src/pages/org/components/DashboardEmployeesSection.tsx`
- **Тип:** `from('sync_log')`, `from('assignments').insert`; Edge: `org-create-employee`, `org-import-employees`, `admin-delete-user`.
- **Таблица / метод:** `sync_log`, `assignments`; Edge `org-create-employee`, `org-import-employees`, `admin-delete-user`.
- **Нужно заменить на:** —

### `src/pages/org/components/CertificateGeneratorSection.tsx`
- **Тип:** `getUser()`, `from('profiles')`, `from('courses')`, `from('certificates')`, `from('org_certificates')`; Edge `generate-certificate` (несколько вызовов).
- **Таблица / метод:** таблицы + Edge `generate-certificate`.
- **Нужно заменить на:** —

### `src/pages/org/components/OrgJournalsTab.tsx`
- **Тип:** `getUser()`, `from('profiles')`, `from('organizations')`, `from('journal_requests').insert`.
- **Таблица / метод:** `profiles`, `organizations`, `journal_requests`.
- **Нужно заменить на:** —

### `src/pages/org/components/OrgFireJournalView.tsx` / `OrgAtzJournalView.tsx` / `OrgLaborJournalView.tsx` / `OrgLaborUnifiedView.tsx`
- **Тип:** Edge `sign_briefing_journal_instructor`, `org-delete-briefing-journal-entry`; выборки организаций и журналов (см. соответствующий файл).
- **Таблица / метод:** Edge функции + `organizations` (где указано в файле).
- **Нужно заменить на:** —

### `src/pages/org/components/Connect1CModal.tsx`
- **Тип:** `from('organizations')`, `functions.invoke('generate-sync-token')`, `from('integration_requests').insert`.
- **Таблица / метод:** `organizations`, `integration_requests`; Edge `generate-sync-token`.
- **Нужно заменить на:** —

### `src/pages/org/BuildingSafetyCalculator.tsx`
- **Тип:** `from('organizations').select/update` (`building_area_m2`).
- **Таблица / метод:** `organizations`.
- **Нужно заменить на:** —

---

## Модуль: Кабинет вендора (`/vendor`)

### `src/pages/vendor/Dashboard.tsx`
- **Тип:** `from('products')`.
- **Таблица / метод:** `products`.
- **Нужно заменить на:** —

### `src/pages/vendor/Products.tsx`
- **Тип:** `getUser()` (и логика товаров через API/страницу).
- **Таблица / метод:** `auth.getUser` + связанные запросы в файле.
- **Нужно заменить на:** —

### `src/pages/vendor/Profile.tsx`
- **Тип:** `getUser()`, `from('profiles')`, `from('organizations').select/update`.
- **Таблица / метод:** `profiles`, `organizations`.
- **Нужно заменить на:** —

### `src/pages/vendor/Company.tsx`
- **Тип:** `getUser()`.
- **Таблица / метод:** `auth.getUser`.
- **Нужно заменить на:** —

---

## Модуль: Super Admin (`/sa`)

### `src/pages/sa/Dashboard.tsx`
- **Тип:** агрегаты по `organizations`, `access_requests` и др.
- **Таблица / метод:** `organizations`, `access_requests`.
- **Нужно заменить на:** —

### `src/pages/sa/Organizations.tsx`
- **Тип:** `from('organizations')` select/insert; `getSession()`; `functions.invoke('admin-delete-organization')`.
- **Таблица / метод:** `organizations`; Edge `admin-delete-organization`.
- **Нужно заменить на:** —

### `src/pages/sa/Companies.tsx`
- **Тип:** `from('organizations')`; `getSession()`; `functions.invoke('admin-delete-organization')`.
- **Таблица / метод:** `organizations`; Edge `admin-delete-organization`.
- **Нужно заменить на:** —

### `src/pages/sa/CompaniesVendors.tsx`
- **Тип:** CRUD/выборки по `organizations`, `profiles`; `getSession()`; Edge `admin-delete-organization`, `admin-add-user`; подсчёты по `profiles`.
- **Таблица / метод:** `organizations`, `profiles`; Edge `admin-delete-organization`, `admin-add-user`.
- **Нужно заменить на:** —

### `src/pages/sa/CompaniesClients.tsx`
- **Тип:** обширные запросы к `profiles`, `organizations`, `org_admin_organizations`, рекомендациям маркетплейса; `getSession()`; Edge `admin-delete-user`, `admin-update-user`, `admin-add-user`, `admin-delete-organization`.
- **Таблица / метод:** множество таблиц (см. grep в репозитории); перечисленные Edge.
- **Нужно заменить на:** —

### `src/pages/sa/CompaniesEmployees.tsx`
- **Тип:** `auth.admin.createUser`, `auth.admin.updateUserById`, `getSession()`, `functions.invoke('admin-delete-user')`.
- **Таблица / метод:** Admin Auth API + Edge `admin-delete-user`.
- **Нужно заменить на:** —

### `src/pages/sa/Users.tsx`
- **Тип:** `from('companies').select`; `functions.invoke('admin-create-user-with-courses')`.
- **Таблица / метод:** `companies`; Edge `admin-create-user-with-courses`.
- **Нужно заменить на:** —

### `src/pages/sa/Courses.tsx`
- **Тип:** `from('organizations')`, `profiles`, `courses`, `assignments` (массовые операции с назначениями).
- **Таблица / метод:** `organizations`, `profiles`, `courses`, `assignments`.
- **Нужно заменить на:** —

### `src/pages/sa/CourseDetail.tsx`
- **Тип:** CRUD по структуре курса: `courses`, `course_section_materials`, `course_sections`, `course_videos`, `course_tests`; Storage `course-materials` (upload/list/remove); insert в `course_videos`.
- **Таблица / метод:** курсовые таблицы + bucket `course-materials`.
- **Нужно заменить на:** —

### `src/pages/sa/CoursePricing.tsx`
- **Тип:** `from('course_pricing')`, `from('industrial_safety_pricing')` (load + upsert).
- **Таблица / метод:** `course_pricing`, `industrial_safety_pricing`.
- **Нужно заменить на:** —

### `src/pages/sa/TakeTest.tsx`
- **Тип:** `getUser()`, `from('course_tests')`, `test_results`, `assignments`, `journal_entries`.
- **Таблица / метод:** перечисленные.
- **Нужно заменить на:** —

### `src/pages/sa/AccessRequests.tsx`
- **Тип:** чтение/обновление заявок (`access_requests`, `course_purchase_requests`, `journal_requests`, `integration_requests`, `organizations`, `profiles`); Edge `approve-course-purchase`, `approve-access-request`, `generate-certificate`, `admin-add-user`.
- **Таблица / метод:** см. файл; перечисленные Edge.
- **Нужно заменить на:** —

### `src/pages/sa/IntegrationRequests.tsx`
- **Тип:** `from('integration_requests')`.
- **Таблица / метод:** `integration_requests`.
- **Нужно заменить на:** —

### `src/pages/sa/Marketplace.tsx` / `PublishedMarketplace.tsx` / `MarketplaceValidation.tsx`
- **Тип:** категории/вендоры/`products`, Realtime на `products`; удаление `from('products')` (SA marketplace).
- **Таблица / метод:** `marketplace_categories`, `organizations`, `products`, Realtime.
- **Нужно заменить на:** —

### `src/pages/sa/MarketplaceCategories.tsx`
- **Тип:** `getUser()`, работа с `organizations`, `category_recommendations`, `recommendation_organizations`, `recommendation_items`, `marketplace_categories`, `marketplace_items`.
- **Таблица / метод:** перечисленные.
- **Нужно заменить на:** —

---

## Модуль: Пользовательские страницы (`/user`)

### `src/pages/user/Test.tsx`
- **Тип:** `getUser()`, запросы к `courses`, `assignments`, `course_tests`, `test_results`.
- **Таблица / метод:** `courses`, `assignments`, `course_tests`, `test_results`.
- **Нужно заменить на:** —

### `src/pages/user/TakeTest.tsx`
- **Тип:** `getUser()`, `assignments`, `course_tests`, `journal_entries`, `test_results`, `course_videos`, `video_progress`.
- **Таблица / метод:** перечисленные.
- **Нужно заменить на:** —

---

## Модуль: Shared API (`src/shared/api/`)

### `src/shared/api/users.ts`
- **Тип:** `getUser()`, `from('profiles')`, `functions.invoke('admin-add-user')`, `getSession()`.
- **Таблица / метод:** `profiles`; Edge `admin-add-user`.
- **Нужно заменить на:** —

### `src/shared/api/marketplace.ts`
- **Тип:** CRUD/запросы к `marketplace_items`; Storage `marketplace-images`, `product-images` (upload, `getPublicUrl`, `remove`); `getUser()`.
- **Таблица / метод:** `marketplace_items`, buckets `marketplace-images`, `product-images`.
- **Нужно заменить на:** —

### `src/shared/api/marketplaceOrders.ts`
- **Тип:** `getUser()`, `from('profiles')`, `from('marketplace_orders')` insert/select/update (заказы buyer/vendor/superadmin).
- **Таблица / метод:** `profiles`, `marketplace_orders`.
- **Нужно заменить на:** —

### `src/shared/api/extinguisherJournal.ts`
- **Тип:** операции с `extinguisher_categories`, `extinguisher_passports`, `extinguisher_service_records`, `extinguisher_service_entries`.
- **Таблица / метод:** перечисленные.
- **Нужно заменить на:** —

### `src/shared/api/apsJournal.ts`
- **Тип:** `aps_categories`, `aps_journals`, `aps_entries` (в т.ч. delete).
- **Таблица / метод:** перечисленные.
- **Нужно заменить на:** —

### `src/shared/api/videoSurveillanceJournal.ts`
- **Тип:** `video_surveillance_categories`, `video_surveillance_journals`, `video_surveillance_entries`.
- **Таблица / метод:** перечисленные.
- **Нужно заменить на:** —

---

## Модуль: Hooks (кроме перечисленных в Auth)

### `src/hooks/useBriefingJournalEntries.ts`
- **Тип:** `getUser()`, `from('briefing_journal_entries')`.
- **Таблица / метод:** `briefing_journal_entries`.
- **Нужно заменить на:** —

### `src/hooks/useBriefingJournalEntriesForOrg.ts`
- **Тип:** `from('briefing_journal_entries')` с фильтрами по org/domain.
- **Таблица / метод:** `briefing_journal_entries`.
- **Нужно заменить на:** —

### `src/hooks/useBriefingJournalStats.ts`
- **Тип:** `from('profiles')`, `briefing_journal_entries`, `labor_incident_journal_entries`.
- **Таблица / метод:** `profiles`, `briefing_journal_entries`, `labor_incident_journal_entries`.
- **Нужно заменить на:** —

### `src/hooks/useBriefingEvents.ts`
- **Тип:** `getUser()`, `from('briefing_events')`, `from('briefing_journal_entries')` (несколько доменов).
- **Таблица / метод:** `briefing_events`, `briefing_journal_entries`.
- **Нужно заменить на:** —

### `src/hooks/useEmployeeLaborJournalEntries.ts` / `useEmployeeFireJournalEntries.ts` / `useEmployeeAtzJournalEntries.ts`
- **Тип:** `getUser()`, `from('briefing_journal_entries')`.
- **Таблица / метод:** `briefing_journal_entries`.
- **Нужно заменить на:** —

### `src/hooks/useEmployeeJournalCounts.ts`
- **Тип:** `getUser()`, `from('briefing_journal_entries')` (по доменам).
- **Таблица / метод:** `briefing_journal_entries`.
- **Нужно заменить на:** —

### `src/hooks/useLaborIncidentJournalEntries.ts`
- **Тип:** `getUser()`, запросы к журналу происшествий (см. файл).
- **Таблица / метод:** `labor_incident_journal_entries` (и связанные).
- **Нужно заменить на:** —

### `src/hooks/useJournalHelpVideo.ts`
- **Тип:** `from('journal_help_videos').select(...).eq('domain').eq('is_enabled')`.
- **Таблица / метод:** `journal_help_videos`.
- **Нужно заменить на:** —

---

## Модуль: Компоненты (прочие)

### `src/components/reviews/ProductReviewSection.tsx`
- **Тип:** `getUser()`, `from('product_reviews')`, `from('profiles')`, `from('organizations')`.
- **Таблица / метод:** `product_reviews`, `profiles`, `organizations`.
- **Нужно заменить на:** —

---

## Модуль: `src/features/`

В `src/features/` только вспомогательная логика (например `checklist/calcSafetyNeeds.ts`) — **прямых вызовов Supabase нет** (расчёт на клиенте; БД вызывается из `BuildingSafetyCalculator`, см. раздел орг-ЛК).

---

## 📊 Сводная таблица

| Файл | Модуль | Тип запроса (кратко) | Таблица / метод |
|------|--------|----------------------|-----------------|
| `src/lib/supabaseClient.ts` | Инициализация | `createClient`, `auth.signOut` | singleton, `auth` |
| `src/lib/supabase.ts` | Инициализация + auth helper | `auth.*`, `from('profiles')` | `profiles` |
| `src/pages/Login.tsx` | Auth | `signInWithPassword`, `profiles` | `auth`, `profiles` |
| `src/routes/PublicRouteGuard.tsx` | Auth | `getSession`, `signOut` | `auth` |
| `src/routes/guards/RequireAuth.tsx` | Auth | `getSession`, `onAuthStateChange` | `auth` |
| `src/routes/guards/ProtectedRouteSuperAdmin.tsx` | Auth | `rpc` | `is_super_admin` |
| `src/hooks/useAuthInfo.ts` | Auth | `getUser`, `profiles` update/select, `onAuthStateChange` | `profiles`, `auth` |
| `src/hooks/useIsSuperAdmin.ts` | Auth | `rpc` | `is_super_admin` |
| `src/shared/components/Header.tsx` | Auth | `signOut` | `auth` |
| `src/layouts/DashboardLayout.tsx` | Auth + SA уведомления | `signOut`, `select` заявок, `getUser`+`profiles` | `access_requests`, `marketplace_orders`, `course_purchase_requests`, `profiles` |
| `src/components/landing/CoursesSection.tsx` | Landing | select/insert pricing, courses, заявки | `course_pricing`, `industrial_safety_pricing`, `courses`, `course_purchase_requests`, … |
| `src/pages/AccessRequest.tsx` | Landing | `insert` | `access_requests` |
| `src/components/landing/ChatAssistant.tsx` | Landing | HTTP к Edge | `chat-proxy` |
| `src/pages/learn/Dashboard.tsx` | ЛК сотрудник | `assignments`, `training_event_attendees`, Realtime | +Realtime |
| `src/pages/learn/Courses.tsx` | ЛК сотрудник | `assignments` | `assignments` |
| `src/pages/learn/CourseDetail.tsx` | ЛК сотрудник | курс/тесты/прогресс/Storage | множ. таблиц, `course-materials` |
| `src/pages/learn/Calendar.tsx` | ЛК сотрудник | `getUser` | `auth` |
| `src/pages/learn/Profile.tsx` | ЛК сотрудник | `getUser` | `auth` |
| `src/pages/learn/Journal.tsx` | ЛК сотрудник | `getUser` | `auth` |
| `src/pages/learn/LegacyEmployeeJournal.tsx` | ЛК сотрудник | `assignments` update, Realtime | `assignments` |
| `src/pages/learn/BriefingJournalPage.tsx` | ЛК сотрудник | Edge | `sign_briefing_event` |
| `src/pages/learn/EmployeeJournalPage.tsx` | ЛК сотрудник | Edge | `sign_briefing_event` |
| `src/pages/learn/EmployeeFireJournalPage.tsx` | ЛК сотрудник | Edge | `sign_briefing_event` |
| `src/pages/learn/EmployeeAtzJournalPage.tsx` | ЛК сотрудник | Edge | `sign_briefing_event` |
| `src/pages/learn/EmployeeLaborJournalPage.tsx` | ЛК сотрудник | Edge | `sign_briefing_event` |
| `src/contexts/OrganizationContext.tsx` | ЛК орг | `profiles`, `org_admin_organizations` | обе таблицы |
| `src/pages/org/Dashboard.tsx` | ЛК орг | `getUser`, `briefing_journal_entries`, … | `briefing_journal_entries`, … |
| `src/pages/org/Profile.tsx` | ЛК орг | `profiles` | `profiles` |
| `src/pages/org/Storage.tsx` | ЛК орг | `documents` + Storage | `documents`, bucket `documents` |
| `src/pages/org/Statistics.tsx` | ЛК орг | `profiles`, `test_results` | обе |
| `src/pages/org/Results.tsx` | ЛК орг | `profiles`, `assignments`, `test_results`, `video_progress` | перечисленные |
| `src/pages/org/Certificates.tsx` | ЛК орг | справочники + Edge | курсы/сертификаты, `generate-certificate` |
| `src/pages/org/CourseDetail.tsx` | ЛК орг | курс, Storage | курсовые таблицы, Storage |
| `src/pages/org/CompanyInfo.tsx` | ЛК орг | массовые запросы орг-данных | `profiles`, `assignments`, `organizations`, … |
| `src/pages/org/CheckUp.tsx` | ЛК орг | check-up сценарий | `check_ups`, `organizations`, … |
| `src/pages/org/Marketplace.tsx` | ЛК орг | `products`, категории, Realtime | `products`, `marketplace_categories` |
| `src/pages/org/dashboard/CoursesTab.tsx` | ЛК орг | `insert` | `assignments` |
| `src/pages/org/components/DashboardChecklistSection.tsx` | ЛК орг | `update` | `organizations` |
| `src/pages/org/components/DashboardCalendarSection.tsx` | ЛК орг | события/участники + Edge | `training_events`, `briefing_events`, Edge `org-create-*`, … |
| `src/pages/org/components/DashboardEmployeesSection.tsx` | ЛК орг | Edge + `assignments` | `sync_log`, `assignments`, Edge HR |
| `src/pages/org/components/CertificateGeneratorSection.tsx` | ЛК орг | select + Edge | `profiles`, `courses`, `certificates`, `generate-certificate` |
| `src/pages/org/components/OrgJournalsTab.tsx` | ЛК орг | `journal_requests` | `profiles`, `organizations`, `journal_requests` |
| `src/pages/org/components/OrgFireJournalView.tsx` | ЛК орг | Edge | `sign_briefing_journal_instructor`, `org-delete-briefing-journal-entry` |
| `src/pages/org/components/OrgAtzJournalView.tsx` | ЛК орг | Edge | те же Edge |
| `src/pages/org/components/OrgLaborJournalView.tsx` | ЛК орг | Edge + `organizations` | Edge + `organizations` |
| `src/pages/org/components/OrgLaborUnifiedView.tsx` | ЛК орг | Edge | те же Edge |
| `src/pages/org/components/Connect1CModal.tsx` | ЛК орг | Edge + insert | `integration_requests`, `generate-sync-token` |
| `src/pages/org/BuildingSafetyCalculator.tsx` | ЛК орг | `organizations` | `organizations` |
| `src/pages/vendor/Dashboard.tsx` | Vendor | `products` | `products` |
| `src/pages/vendor/Products.tsx` | Vendor | `getUser` + товары | `auth`, … |
| `src/pages/vendor/Profile.tsx` | Vendor | `profiles`, `organizations` | обе |
| `src/pages/vendor/Company.tsx` | Vendor | `getUser` | `auth` |
| `src/pages/sa/Dashboard.tsx` | Super Admin | агрегаты | `organizations`, `access_requests` |
| `src/pages/sa/Organizations.tsx` | Super Admin | CRUD org + Edge | `organizations`, `admin-delete-organization` |
| `src/pages/sa/Companies.tsx` | Super Admin | как выше | `organizations`, Edge |
| `src/pages/sa/CompaniesVendors.tsx` | Super Admin | org/profiles + Edge | `organizations`, `profiles`, Edge |
| `src/pages/sa/CompaniesClients.tsx` | Super Admin | широкий CRUD + Edge | множ. таблиц, Edge admin-* |
| `src/pages/sa/CompaniesEmployees.tsx` | Super Admin | Auth Admin API + Edge | `auth.admin`, `admin-delete-user` |
| `src/pages/sa/Users.tsx` | Super Admin | `companies`, Edge | `companies`, `admin-create-user-with-courses` |
| `src/pages/sa/Courses.tsx` | Super Admin | org/profiles/courses/assignments | множ. таблиц |
| `src/pages/sa/CourseDetail.tsx` | Super Admin | структура курса + Storage | курсовые таблицы, `course-materials` |
| `src/pages/sa/CoursePricing.tsx` | Super Admin | upsert pricing | `course_pricing`, `industrial_safety_pricing` |
| `src/pages/sa/TakeTest.tsx` | Super Admin | тесты/результаты | `course_tests`, `test_results`, `assignments`, `journal_entries` |
| `src/pages/sa/AccessRequests.tsx` | Super Admin | заявки + Edge | множ. таблиц, `approve-*`, `generate-certificate`, … |
| `src/pages/sa/IntegrationRequests.tsx` | Super Admin | `integration_requests` | `integration_requests` |
| `src/pages/sa/Marketplace.tsx` | Super Admin | marketplace + delete products | `marketplace_categories`, `organizations`, `products` |
| `src/pages/sa/PublishedMarketplace.tsx` | Super Admin | read + Realtime | `marketplace_categories`, `products`, … |
| `src/pages/sa/MarketplaceValidation.tsx` | Super Admin | read + Realtime | `products`, … |
| `src/pages/sa/MarketplaceCategories.tsx` | Super Admin | категории/рекомендации | `marketplace_categories`, `marketplace_items`, … |
| `src/pages/user/Test.tsx` | User | курс/назначения/тесты | `courses`, `assignments`, `course_tests`, `test_results` |
| `src/pages/user/TakeTest.tsx` | User | прохождение теста | `assignments`, `course_tests`, `test_results`, … |
| `src/shared/api/users.ts` | Shared API | `profiles`, Edge | `profiles`, `admin-add-user` |
| `src/shared/api/marketplace.ts` | Shared API | `marketplace_items`, Storage | таблица + buckets изображений |
| `src/shared/api/marketplaceOrders.ts` | Shared API | заказы | `marketplace_orders`, `profiles` |
| `src/shared/api/extinguisherJournal.ts` | Shared API | журнал огнетушителей | `extinguisher_*` таблицы |
| `src/shared/api/apsJournal.ts` | Shared API | АПС журнал | `aps_*` таблицы |
| `src/shared/api/videoSurveillanceJournal.ts` | Shared API | видеонаблюдение | `video_surveillance_*` таблицы |
| `src/hooks/useBriefingJournalEntries.ts` | Hooks | `briefing_journal_entries` | `briefing_journal_entries` |
| `src/hooks/useBriefingJournalEntriesForOrg.ts` | Hooks | `briefing_journal_entries` | `briefing_journal_entries` |
| `src/hooks/useBriefingJournalStats.ts` | Hooks | метрики журналов | `profiles`, `briefing_journal_entries`, `labor_incident_journal_entries` |
| `src/hooks/useBriefingEvents.ts` | Hooks | события + журналы | `briefing_events`, `briefing_journal_entries` |
| `src/hooks/useEmployeeLaborJournalEntries.ts` | Hooks | `briefing_journal_entries` | `briefing_journal_entries` |
| `src/hooks/useEmployeeFireJournalEntries.ts` | Hooks | `briefing_journal_entries` | `briefing_journal_entries` |
| `src/hooks/useEmployeeAtzJournalEntries.ts` | Hooks | `briefing_journal_entries` | `briefing_journal_entries` |
| `src/hooks/useEmployeeJournalCounts.ts` | Hooks | счётчики | `briefing_journal_entries` |
| `src/hooks/useLaborIncidentJournalEntries.ts` | Hooks | происшествия | `labor_incident_journal_entries` |
| `src/hooks/useJournalHelpVideo.ts` | Hooks | справочные видео | `journal_help_videos` |
| `src/components/reviews/ProductReviewSection.tsx` | UI | отзывы | `product_reviews`, `profiles`, `organizations` |

**Итого файлов с упоминанием/вызовом Supabase (по поиску по `src/`): 88** (совпадает с числом строк в сводной таблице выше).
