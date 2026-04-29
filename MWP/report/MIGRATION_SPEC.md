# Спецификация миграции `supabaseClient` → backend

> Этот документ — рабочая инструкция для подагентов и контрибьюторов.
> Цель: полностью убрать `import { supabase } from '@/lib/supabaseClient'`
> из проекта и удалить сам файл клиента.

## Что делать с каждым `supabase.*` вызовом

### 1. READ-вызовы (`.from(...).select(...)`, `.rpc(...)` для чтения)

Заменяем на функции из `@/shared/api/backendReads.ts`. Полный список ниже.

```ts
// БЫЛО:
const { data } = await supabase.from('organizations').select('*').eq('type', 'client')

// СТАЛО:
import { getOrganizations } from '@/shared/api/backendReads'
const items = await getOrganizations({ type: 'client' })
```

**ПРАВИЛА:**

- Никогда не выдумываем новые query-параметры — только из `CatalogParams`
  или специализированных аргументов соответствующей `getXxx`.
- Если бэкенд не принимает нужный фильтр — фильтруем на клиенте (`.filter`).
- Сортировку (`.order`) делаем на клиенте.
- Join'ы (`select('*, organizations(name)')`) реализуем как два запроса +
  `Map` на клиенте.
- Если соответствующего endpoint'а на бэкенде нет — оборачиваем в
  `notImplemented(...)` (см. WRITE-блок ниже) и фиксируем в
  `report/PENDING_BACKEND_ENDPOINTS.md`.

### 2. WRITE-вызовы (`.insert`, `.update`, `.delete`, `.upsert`, write-`.rpc`)

Заменяем на helper `notImplemented(endpoint, hint?)` с обработкой через
`handleApiError`.

```ts
// БЫЛО:
const { error } = await supabase.from('organizations').insert([data])
if (error) alert(error.message)

// СТАЛО:
import { notImplemented } from '@/lib/notImplemented'
import { handleApiError } from '@/lib/handleNotImplemented'

try {
  notImplemented('POST /functions/v1/organizations', 'create organization')
} catch (e) {
  handleApiError(e, 'Не удалось создать организацию')
}
```

**ПРАВИЛА:**

- В описании endpoint'а указываем HTTP-метод и предполагаемый путь.
- Никаких `alert()` — только `handleApiError(err, fallback)` или
  `notify.{success|error|warn|info}(message)` из `@/lib/notify`.
- Не оставляем «частично рабочих» обработчиков — функция должна либо
  работать целиком, либо возвращать ошибку через `handleApiError`.
- Каждое такое место добавляем в `report/PENDING_BACKEND_ENDPOINTS.md`.

### 3. Storage (`supabase.storage.*`)

Backend пока не предоставляет файлового хранилища. Все upload/download
заменяем на `notImplemented('POST /functions/v1/storage/upload', ...)`.

### 4. Auth (`supabase.auth.*`)

Уже не используется — есть `authService` (`@/lib/authService`). Если
встретится — заменить на:

- `supabase.auth.getUser()` → `authService.getCurrentUser()` (возвращает
  `{ id, email, role, organization_id }` или `null`).
- `supabase.auth.getSession()` → `authService.getToken()`.
- `supabase.auth.signOut()` → `authService.logout()`.

### 5. RPC

- Read-RPC → подходящая функция из `backendReads`.
- Write-RPC → `notImplemented('POST /functions/v1/<rpc-name>', ...)`.

## Helpers

```ts
import { apiClient } from '@/lib/apiClient'
import {
  notImplemented,
  isNotImplementedError,
  NotImplementedError,
} from '@/lib/notImplemented'
import { notify } from '@/lib/notify'
import { handleApiError } from '@/lib/handleNotImplemented'
```

## Полный список read-функций `backendReads.ts`

### Специализированные

- `getOrganizations({ type?, status?, search? })`
- `getCompanies({ type?, status?, search? })`
- `getUsers({ organization_id?, role?, search? })`
- `getAccessRequests({ status? })`
- `getJournalRequests({ status? })`
- `getCoursesList({ status?, search? })`
- `getTestsList({ course_id? })`
- `getMarketplaceItemsList({ status?, category?, is_published? })`
- `getMarketplaceOrdersList({ status?, organization_id?, vendor_org_id? })`
- `getBriefingEventsList({ employee_id?, organization_id?, status?, briefing_type? })`
- `getBriefingJournalEntriesList({ employee_id?, organization_id?, status?, briefing_type?, journal_domain? })`

### Catalog (принимают `CatalogParams`)

`CatalogParams` содержит: `id`, `organization_id`, `user_id`, `course_id`,
`section_id`, `product_id`, `assignment_id`, `event_id`, `recommendation_id`,
`status`, `role`, `type`, `category`, `domain`, `search`.

- `getMyProfile(params?)`
- `getProfiles(params?)`
- `getDocuments(params?)`
- `getAssignments(params?)`
- `getTestResults(params?)`
- `getVideoProgress(params?)`
- `getTrainingEvents(params?)`
- `getTrainingEventAttendees(params?)`
- `getCourseSections(params?)`
- `getCourseVideos(params?)`
- `getCourseSectionMaterials(params?)`
- `getJournal(params?)`
- `getJournalEntries(params?)`
- `getCheckUps(params?)`
- `getIndustryRequiredCategories(params?)`
- `getCategoryRecommendations(params?)`
- `getRecommendationItems(params?)`
- `getRecommendationOrganizations(params?)`
- `getMarketplaceCategories(params?)`
- `getProducts(params?)`
- `getProductReviews(params?)`
- `getCertificates(params?)`
- `getOrgCertificates(params?)`
- `getIntegrationRequests(params?)`
- `getSyncLog(params?)`
- `getJournalHelpVideos(params?)`
- `getOrgAdminOrganizations(params?)`
- `getCoursePricing(params?)`
- `getIndustrialSafetyPricing(params?)`
- `getCoursePurchaseRequests(params?)`

## Готовые мутации (POST /functions/v1/...)

Эти эндпоинты УЖЕ реализованы и доступны через `apiClient.post`:

- `POST /auth/login` — `authService.login(...)`
- `POST /functions/v1/admin-add-user` — `adminAddUser(...)` из
  `@/shared/api/usersApi`
- `POST /functions/v1/admin-delete-user` — `adminDeleteUser(...)`
- `POST /functions/v1/admin-create-user-with-courses` —
  `adminCreateUserWithCourses(...)`
- `POST /functions/v1/admin-delete-organization` — `adminDeleteOrganization(...)`
- `POST /functions/v1/approve-access-request` — `approveAccessRequest(...)`
- `POST /functions/v1/approve-course-purchase` — `approveCoursePurchase(...)`
- `POST /functions/v1/generate-certificate` — `generateCertificate(...)` из
  `@/shared/api/marketplaceApi`
- `POST /functions/v1/sync-from-1c`
- `POST /functions/v1/chat-proxy`

Если в коде встречается `supabase.functions.invoke('xxx', ...)` —
это нужно заменить на соответствующий wrapper или прямой вызов
`apiClient.post('/functions/v1/xxx', body)`.

## Чек-лист по каждому файлу

1. Найти все `supabase.*` (включая комментарии — комментарии тоже
   обновить, чтобы не вводить в заблуждение).
2. Заменить read → `backendReads`.
3. Заменить write → `notImplemented` + `handleApiError`.
4. Удалить `import { supabase } from '@/lib/supabaseClient'`.
5. Если используется `supabaseStorage` — то же самое.
6. Прогнать lint (`npx eslint <file>` или ReadLints в Cursor).
7. Дописать новые TODO-эндпоинты в
   `report/PENDING_BACKEND_ENDPOINTS.md`.

## Что нельзя ломать

- Логику бизнес-валидации форм (только подмена транспорта).
- Сигнатуры экспортируемых функций — внешние компоненты должны продолжать
  работать (бросаем те же типы исключений).
- Состояния loading/error/empty в UI должны сохраняться.

## Финальная проверка

После прохода по всем файлам:

```bash
# Не должно остаться вхождений:
rg "from '@/lib/supabaseClient'" MWP/src
rg "supabase\." MWP/src --type ts --type tsx
```

И тогда можно удалять `MWP/src/lib/supabaseClient.ts`.
