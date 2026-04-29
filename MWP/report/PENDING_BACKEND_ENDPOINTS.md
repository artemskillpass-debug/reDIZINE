# Pending backend endpoints

> Сводный реестр мест, где фронт пока бросает `notImplemented(...)` вместо
> реального вызова backend. Появился после полного отказа от `supabaseClient`.
>
> Каждая строка — это место, которое нужно заменить, как только соответствующий
> endpoint будет реализован в `@backend`.
>
> Формат записи:
>
> | Endpoint (предполагаемый) | Где используется (frontend) | Что должно делать | Приоритет |
> |---|---|---|---|

## Легенда

- **P1** — блокирует основной user flow в продакшене.
- **P2** — нужна для полноценной админки/настроек.
- **P3** — nice-to-have, можно временно показывать заглушку.

## Реестр

### Marketplace items / orders (write)

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/marketplace-items` | `MWP/src/shared/api/marketplaceApi.ts` → `createMarketplaceItem` | Создание товара/услуги для маркетплейса | P1 |
| `PATCH /functions/v1/marketplace-items/:id` | `MWP/src/shared/api/marketplaceApi.ts` → `updateMarketplaceItem` | Обновление товара | P1 |
| `DELETE /functions/v1/marketplace-items/:id` | `MWP/src/shared/api/marketplaceApi.ts` → `deleteMarketplaceItem` | Удаление товара | P2 |
| `POST /functions/v1/marketplace-orders` | `MWP/src/shared/api/marketplaceApi.ts` → `createMarketplaceOrder` | Оформление заказа | P1 |
| `PATCH /functions/v1/marketplace-orders/:id/status` | `MWP/src/shared/api/marketplaceApi.ts` → `updateOrderStatus` | Обновление статуса заказа vendor'ом | P1 |
| `PATCH /functions/v1/marketplace-orders/:id/cancel` | `MWP/src/shared/api/marketplaceApi.ts` → `cancelOrder` | Отмена заказа покупателем | P2 |
| `PATCH /functions/v1/marketplace-orders/:id/confirm` | `MWP/src/shared/api/marketplaceApi.ts` → `confirmOrder` | Подтверждение заказа | P2 |

### Vendor products (read + write)

> Vendor-кабинет ходит в legacy-таблицу `products` (а не в `marketplace-items`).
> Нужны отдельные ручки до тех пор, пока обе сущности не объединят.

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `GET /functions/v1/products?vendor_org_id=me` | `MWP/src/pages/vendor/Products.tsx`, `MWP/src/pages/vendor/Dashboard.tsx` | Список товаров текущего vendor'а (с фильтром по своей организации) | P1 |
| `POST /functions/v1/products` | `MWP/src/pages/vendor/Products.tsx` → `handleSave` (create) | Создание товара vendor'ом + последующий PATCH для прикрепления изображений | P1 |
| `PATCH /functions/v1/products/:id` | `MWP/src/pages/vendor/Products.tsx` → `handleSave` (edit) | Редактирование товара (resubmit на модерацию, статус → pending) | P1 |
| `DELETE /functions/v1/products/:id` | `MWP/src/pages/vendor/Products.tsx` → `handleDelete` | Удаление товара vendor'ом | P2 |
| `PATCH /functions/v1/products/:id` (approve) | `MWP/src/pages/sa/MarketplaceValidation.tsx` → `handleApprove` | SA: одобрение товара (status=approved, approved_at, approved_by) | P1 |
| `PATCH /functions/v1/products/:id` (reject) | `MWP/src/pages/sa/MarketplaceValidation.tsx` → `handleReject` | SA: отклонение товара (status=rejected, rejection_reason) | P1 |

### Marketplace categories

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `GET /functions/v1/marketplace-categories` | `MWP/src/pages/vendor/Products.tsx` → `loadCategories` | Получение списка категорий маркетплейса для формы товара (сейчас fallback-список) | P2 |
| `POST /functions/v1/marketplace-categories` | `MWP/src/pages/sa/MarketplaceCategories.tsx` | SA: создание категории | P2 |
| `PATCH /functions/v1/marketplace-categories/:id` | `MWP/src/pages/sa/MarketplaceCategories.tsx` | SA: переименование/смена иконки | P2 |
| `DELETE /functions/v1/marketplace-categories/:id` | `MWP/src/pages/sa/MarketplaceCategories.tsx` | SA: удаление | P3 |

### Category recommendations (read + write)

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `GET /functions/v1/category-recommendations?category_id=:id` (+ recommendation_organizations, recommendation_items) | `MWP/src/pages/sa/MarketplaceCategories.tsx` → `loadRecommendations` | SA: список рекомендаций для категории с привязанными организациями и товарами | P3 |
| `POST /functions/v1/category-recommendations` (+ recommendation_items, recommendation_organizations) | `MWP/src/pages/sa/MarketplaceCategories.tsx` → `handleCreateRecommendation` | SA: создать рекомендацию (с выбранными товарами и организациями или для всех) | P3 |
| `DELETE /functions/v1/category-recommendations/:id` | `MWP/src/pages/sa/MarketplaceCategories.tsx` → `handleDeleteRecommendation` | SA: удалить рекомендацию | P3 |

### Organizations / Companies (write)

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/organizations` | `MWP/src/pages/sa/Organizations.tsx`, `MWP/src/pages/sa/CompaniesClients.tsx`, `MWP/src/pages/sa/CompaniesVendors.tsx` | SA: создание организации (client/vendor) | P1 |
| `PATCH /functions/v1/organizations/:id` | `MWP/src/pages/sa/CompaniesClients.tsx`, `MWP/src/pages/sa/CompaniesVendors.tsx`, `MWP/src/pages/org/CompanyInfo.tsx`, `MWP/src/pages/vendor/Company.tsx`, `MWP/src/pages/vendor/Profile.tsx` | Редактирование организации (включая контакты по отделам) | P1 |
| `POST /functions/v1/org-admin-organizations` | `MWP/src/pages/sa/CompaniesClients.tsx` → `saveOrgAdminLinks` | Привязка org-admin'ов к организации | P2 |
| `DELETE /functions/v1/org-admin-organizations` | `MWP/src/pages/sa/CompaniesClients.tsx` → `saveOrgAdminLinks` | Снятие привязки org-admin | P2 |

### Profiles / employees (write)

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `PATCH /functions/v1/profiles/:id` | `MWP/src/pages/sa/CompaniesClients.tsx`, `MWP/src/pages/sa/CompaniesEmployees.tsx`, `MWP/src/pages/learn/Profile.tsx`, `MWP/src/pages/org/Profile.tsx`, `MWP/src/pages/vendor/Profile.tsx`, `MWP/src/pages/sa/Profile.tsx` | Обновление профиля (full_name, position, hire_date, ...) | P1 |
| `POST /functions/v1/profiles` | `MWP/src/pages/sa/CompaniesEmployees.tsx`, `MWP/src/pages/sa/AccessRequests.tsx` | Ручное создание сотрудника | P2 |
| `DELETE /functions/v1/profiles/:id` | `MWP/src/pages/sa/CompaniesEmployees.tsx` | Удаление сотрудника | P2 |
| `POST /functions/v1/avatar-upload` | `MWP/src/pages/learn/Profile.tsx`, `MWP/src/pages/org/Profile.tsx`, `MWP/src/pages/vendor/Profile.tsx` | Загрузка аватара (Supabase Storage заменить) | P2 |

### Courses / sections / videos / tests / assignments (write)

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/courses` | `MWP/src/pages/sa/Courses.tsx`, `MWP/src/pages/sa/CourseDetail.tsx` | Создание курса | P1 |
| `PATCH /functions/v1/courses/:id` | `MWP/src/pages/sa/CourseDetail.tsx` | Редактирование курса | P1 |
| `DELETE /functions/v1/courses/:id` | `MWP/src/pages/sa/Courses.tsx` | Удаление курса | P2 |
| `POST /functions/v1/course-sections` | `MWP/src/pages/sa/CourseDetail.tsx` | Создание раздела | P1 |
| `PATCH /functions/v1/course-sections/:id` | `MWP/src/pages/sa/CourseDetail.tsx` | Переименование/перенос раздела | P2 |
| `DELETE /functions/v1/course-sections/:id` | `MWP/src/pages/sa/CourseDetail.tsx` | Удаление раздела | P2 |
| `POST /functions/v1/course-videos` | `MWP/src/pages/sa/CourseDetail.tsx` | Добавление видео | P1 |
| `PATCH/DELETE /functions/v1/course-videos/:id` | `MWP/src/pages/sa/CourseDetail.tsx` | Редактирование/удаление | P2 |
| `POST /functions/v1/course-section-materials` | `MWP/src/pages/sa/CourseDetail.tsx` | Загрузка материалов | P2 |
| `POST /functions/v1/tests` + `PATCH /functions/v1/tests/:id` | `MWP/src/pages/sa/CourseDetail.tsx`, `MWP/src/pages/sa/TakeTest.tsx`, `MWP/src/pages/user/Test.tsx` | CRUD тестов | P1 |
| `POST /functions/v1/test-results` | `MWP/src/pages/sa/TakeTest.tsx`, `MWP/src/pages/user/TakeTest.tsx`, `MWP/src/shared/api/coursesApi.ts` → `submitTestResult` | Отправка результата теста | P1 |
| `POST /functions/v1/video-progress` | `MWP/src/shared/api/coursesApi.ts` → `upsertVideoProgress` | Прогресс просмотра видео | P1 |
| `POST /functions/v1/assignments` | `MWP/src/pages/sa/CourseDetail.tsx`, `MWP/src/pages/sa/Users.tsx` | Назначение курсов сотрудникам | P1 |
| `PATCH /functions/v1/assignments/:id` | `MWP/src/pages/user/TakeTest.tsx` → `handleSubmit` | Обновление прогресса/статуса assignment'а после прохождения теста | P1 |
| `DELETE /functions/v1/assignments/:id` | `MWP/src/pages/org/Results.tsx` | Снятие назначения | P2 |

### Briefings / journals (write)

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/briefing-events` | `MWP/src/shared/api/briefingsApi.ts` → `createBriefingEvent` | Создание планируемого инструктажа | P2 |
| `PATCH /functions/v1/briefing-events/:id` | `MWP/src/shared/api/briefingsApi.ts` → `updateBriefingEvent` | Подпись/закрытие события | P2 |
| `POST /functions/v1/briefing-journal-entries` | `MWP/src/shared/api/briefingsApi.ts` → `createBriefingJournalEntry` | Создание записи журнала | P1 |
| `PATCH /functions/v1/briefing-journal-entries/:id` | `MWP/src/shared/api/briefingsApi.ts` → `updateBriefingJournalEntry` | Редактирование/смена статуса | P1 |
| `DELETE /functions/v1/briefing-journal-entries/:id` | `MWP/src/shared/api/briefingsApi.ts` → `deleteBriefingJournalEntry` | Удаление записи | P2 |
| `POST /functions/v1/journal-requests` | `MWP/src/pages/org/components/OrgJournalsTab.tsx` | Создание заявки на новый журнал | P3 |
| `PATCH /functions/v1/journal-requests/:id/reject` | `MWP/src/pages/sa/AccessRequests.tsx` → `handleReject` | Отклонение журнальной заявки | P2 |
| `POST /functions/v1/journal-entries` (+ PATCH `/functions/v1/assignments/:id` status=completed, progress=100) | `MWP/src/pages/sa/TakeTest.tsx` → `handleMarkInJournal` | Сотрудник отмечается в журнале после теста (assignment → completed) | P1 |
| `POST /functions/v1/training-events` | `MWP/src/pages/org/components/DashboardCalendarSection.tsx` → `handleCreateEvent` | Создание training_event с массивом attendees (employee_id, scheduled_date) | P2 |
| `PATCH /functions/v1/training-events/:id` | `MWP/src/pages/org/components/DashboardCalendarSection.tsx` → `handleCreateEvent` (edit) | Редактирование training_event и пересоздание attendees | P2 |
| `DELETE /functions/v1/training-events/:id` | `MWP/src/pages/org/components/DashboardCalendarSection.tsx` → `performDeleteEvent` | Удаление training_event (каскадно attendees) | P2 |
| `POST /functions/v1/assignments/bulk` | `MWP/src/pages/org/dashboard/CoursesTab.tsx` → `handleBulkAssignCourses` | Массовая выдача курсов выбранным сотрудникам | P1 |
| `POST /functions/v1/journal-entries` | `MWP/src/pages/org/CourseDetail.tsx` → flow прохождения теста | Создание записи журнала после успешной сдачи теста | P1 |
| `PATCH /functions/v1/journal-entries/:id` | `MWP/src/pages/org/Dashboard.tsx` → approve flow | Утвердить запись журнала + assignment.status=completed | P1 |
| `DELETE /functions/v1/journal-entries/:id` | `MWP/src/pages/org/Dashboard.tsx` → reject flow | Отклонение записи журнала, сброс assignment, удаление test_results | P2 |
| `POST /functions/v1/journal-entries/bulk-approve` | `MWP/src/pages/org/Dashboard.tsx` → bulk approve | Массовое утверждение записей журнала по результатам тестов | P2 |
| `POST /functions/v1/video-progress/upsert` | `MWP/src/pages/org/CourseDetail.tsx` | Обновление прогресса видео из плеера | P1 |
| `PATCH /functions/v1/profiles/bulk-update` | `MWP/src/pages/org/CompanyInfo.tsx` | Массовое обновление профилей (например `responsibility_area` для нескольких сотрудников) | P2 |
| `PATCH /functions/v1/assignments/bulk-reset` | `MWP/src/pages/org/CompanyInfo.tsx` | Массовый сброс progress/status назначений по группе сотрудников | P2 |

### Access requests (write)

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/reject-access-request` | `MWP/src/pages/sa/AccessRequests.tsx` → `handleReject` | Отклонение заявки на доступ | P2 |
| `DELETE /functions/v1/access-requests/:id` | `MWP/src/pages/sa/AccessRequests.tsx` → `handleBulkDelete` | Массовое удаление | P2 |
| `PATCH /functions/v1/course-purchase-requests/:id/status` | `MWP/src/pages/sa/AccessRequests.tsx` → `handleUpdateCoursePurchaseStatus` | Смена статуса заявки на покупку курса | P2 |

### Integrations / 1C

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/integration-requests` | `MWP/src/pages/org/components/Connect1CModal.tsx` | Заявка на подключение 1C | P2 |
| `PATCH /functions/v1/integration-requests/:id` | `MWP/src/pages/sa/IntegrationRequests.tsx` | Смена статуса (в работе/готово) | P3 |

### Storage / files

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/storage/upload` | `MWP/src/pages/org/Storage.tsx`, `MWP/src/pages/learn/Profile.tsx`, `MWP/src/pages/org/CourseDetail.tsx` | Загрузка пользовательских файлов / материалов курса | P2 |
| `POST /functions/v1/storage/signed-url` | `MWP/src/pages/org/Storage.tsx`, `MWP/src/pages/org/CourseDetail.tsx` | Получение signed url для скачивания файла из бакета | P2 |
| `DELETE /functions/v1/storage/:path` | `MWP/src/pages/org/Storage.tsx` | Удаление файла | P3 |
| `DELETE /functions/v1/storage/object` | `MWP/src/pages/org/Storage.tsx` | Удаление произвольного объекта из storage по bucket+path | P3 |
| `POST /functions/v1/documents` | `MWP/src/pages/org/Storage.tsx` | Создание записи документа после загрузки в storage | P2 |
| `DELETE /functions/v1/documents/:id` | `MWP/src/pages/org/Storage.tsx` | Удаление документа из таблицы documents | P3 |

### Misc

| Endpoint | Файл | Действие | Приоритет |
|---|---|---|---|
| `POST /functions/v1/product-reviews` | `MWP/src/components/reviews/ProductReviewSection.tsx` | Оставить/обновить отзыв (org_admin) | P3 |
| `POST /functions/v1/course-purchase-requests` | `MWP/src/components/landing/CoursesSection.tsx` | Создание заявки на покупку курса с лендинга (форма со счётом) | P2 |
| `POST /functions/v1/check-ups` | `MWP/src/pages/org/CheckUp.tsx` | Сохранение чек-апа | P2 |
| `POST /functions/v1/course-pricing` (upsert) | `MWP/src/pages/sa/CoursePricing.tsx` → `handleSave` | SA: массовое сохранение прайса по 12 курсам | P2 |
| `POST /functions/v1/industrial-safety-pricing` (upsert) | `MWP/src/pages/sa/CoursePricing.tsx` → `handleSave`, `MWP/src/pages/org/BuildingSafetyCalculator.tsx` | SA: сохранение цен промышленной безопасности (общая + 5 категорий электробезопасности) | P3 |
| `PATCH /functions/v1/sync-log/:id` | `MWP/src/pages/sa/IntegrationRequests.tsx` | Маркировка результата синхронизации | P3 |

---

## Как починить запись

1. Реализовать соответствующий endpoint в `backend/internal/transport/http`.
2. Добавить wrapper в `MWP/src/shared/api/backendReads.ts` либо в профильный модуль.
3. В файле фронта удалить `notImplemented(...)`, поставить вызов wrapper'а.
4. Удалить запись из этой таблицы и закрыть тикет.

Если фронту нужны дополнительные query-параметры или поля в ответе — указать
это явно в PR на бэкенд.
