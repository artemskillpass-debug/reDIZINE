# SkillPass — техническое описание репозитория (MWP + backend)

Документ для дипломной/проектной документации: стек, архитектура, назначение каталогов и файлов. Исходный код фронтенда: `MWP/`. Исходный код API: `backend/`. Сгенерированные зависимости (`node_modules/`, артефакты сборки) в перечислении не участвуют.

---

## 1. Общая картина

| Слой | Технологии | Роль |
|------|------------|------|
| Клиент (SPA) | React 18, TypeScript, Vite 5, React Router 6, TailwindCSS, shadcn-паттерн (см. `components.json`), i18next | Лендинг, кабинеты супер-админа, орг-админа, сотрудника, вендора; обучение, журналы, маркетплейс |
| API | Go 1.25, Echo v4, PostgreSQL (pgx), JWT, миграции goose | REST-подобные маршруты с префиксом `/functions/v1` (совместимость с прежним контрактом), раздача статики файлов, health check |
| Данные (наследие) | SQL-миграции в `MWP/supabase/migrations/`, Deno edge functions в `MWP/supabase/functions/` | Историческая схема БД и serverless-логика; при полном переезде на `backend` актуален `backend/migrations/` |

Связь фронт → бэкенд: HTTP к базовому URL API (см. `MWP/src/lib/backendBaseUrl.ts`, `MWP/src/lib/apiClient.ts`) с путями вида `/functions/v1/...` и `/auth/login`, `/healthz`.

---

## 2. Фронтенд — `MWP/`

### 2.1. Корень `MWP/` (конфигурация и окружение)

| Файл / каталог | Назначение |
|----------------|------------|
| `package.json` | Имя пакета `skillpass`, скрипты `dev`/`build`/`lint`, зависимости: React, Router, i18n, forms (react-hook-form + zod), docx/PDF/Excel, recharts, framer-motion и др. |
| `package-lock.json` | Блокировка версий npm. |
| `vite.config.ts` | Сборщик Vite: React plugin, алиас `@/`, `base`, прокси на бэкенд (если настроен). |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | Правила TypeScript для приложения и Node-скриптов. |
| `tailwind.config.ts` | Тема, content paths, плагин `tailwindcss-animate`. |
| `postcss.config.js` | PostCSS: tailwind, autoprefixer. |
| `index.html` | Точка входа HTML, корневой `div#root`, подключение `src/main.tsx`. |
| `components.json` | Конфиг генератора shadcn/ui (стиль, алиасы; фактические UI-обёртки частично в `src/shared/ui/`). |
| `.eslintrc.cjs` | Правила ESLint для TS/TSX. |
| `.gitignore` | Исключения для git. |
| `.env`, `.env.example`, `.env.local` | Переменные окружения (URL API, ключи; **секреты не коммитить**). |
| `Dockerfile` | Образ production-сборки фронта (static + nginx). |
| `docker-compose.yml` | Оркестрация контейнера фронта (вместе с бэкендом при локальной схеме). |
| `nginx.conf` | Маршрутизация и раздача статики в контейнере. |
| `.dockerignore` | Исключения при сборке Docker-образа. |
| `.cursor/`, `.vscode/` | Настройки IDE (локально; не обязательны для документации). |
| `assets/` | Шрифты и шаблоны изображений для сертификатов (не путать с `public/`). |
| `public/` | Статика, копируемая в корень сайта: логотип, pitch-иллюстрации, xlsx-шаблоны и т.д. |
| `dist/` | Результат `vite build` (генерируется; в описании схемы обычно не включают). |
| `report/` | Внутренняя техдокументация/аудиты (миграция с Supabase, эндпоинты, GTS). См. п. 2.7. |
| `scripts/crop-pitch-map.mjs` | Утилита обрезки изображения карты для pitch (sharp). |
| `supabase/` | Миграции и Edge Functions (наследие). См. п. 2.8. |

### 2.2. Точка входа и оболочка приложения — `MWP/src/`

| Файл | Назначение |
|------|------------|
| `main.tsx` | `createRoot`, провайдеры, монтирование `App`. |
| `Index.tsx` | Главная публичная страница (лендинг). |
| `App.tsx` | `BrowserRouter`, все маршруты, защищённые зоны по ролям, редиректы `/admin`, `/learn` → `/Employee/calendar`, fallback `*`. |
| `index.css` | Глобальные стили, CSS-переменные (Tailwind/shadcn). |

**Карта маршрутов (кратко):**

- Публично (`PublicLayout`): `/`, `/auth/login`, `/access-request`, `/access-request/success`, `/pitch`.
- `super_admin` — префикс `/sa/*`: дашборд, маркетплейс (включая published/categories/validation/requests), компании (clients/vendors/users), организации, курсы, ценообразование курсов, пользователи, заявки на доступ, профиль.
- `org_admin` — `/org/*` (с `OrganizationProvider`): компания, дашборд, чек-ап, маркетплейс, мои товары, тесты/результаты, хранилище документов, курсы, ветвь журналов (пожар, труд, антитеррор, огнетушители, видеонаблюдение, АПС и т.д.), профиль.
- `employee` — `/Employee/*`: дашборд, календарь, курсы, тесты, вложенные экраны журнала, профиль.
- `vendor` — `/vendor/*`: дашборд, товары, заказы, профиль, компания.

**Замечание для документа:** часть файлов в `src/pages/` (например, отдельные отчёты/статистика) может существовать как модуль, но **не** быть подключена в `App.tsx` — при описании маршрутизации уточните по актуальному коду.

### 2.3. Маршрутизация и доступ — `MWP/src/routes/`

| Файл | Назначение |
|------|------------|
| `ProtectedRoute.tsx` | Ограничение маршрутов по ролям (JWT/профиль). |
| `PublicRouteGuard.tsx` | Редирект уже авторизованных пользователей с публичных страниц. |
| `guards/RequireAuth.tsx` | Проверка аутентификации. |
| `ProtectedRouteSuperAdmin.tsx`, `guards/ProtectedRouteSuperAdmin.tsx` | Варианты защиты для сценариев super admin (дублирование имён — исторически; при рефакторе объединяют). |

### 2.4. Слой данных и инфраструктуры — `MWP/src/lib/`

| Файл | Назначение |
|------|------------|
| `apiClient.ts` | Общий HTTP-клиент: `fetch`, заголовки, JWT, обработка ответов. |
| `backendBaseUrl.ts` | Базовый URL API из env. |
| `authService.ts` | Логин, `me`, хранение сессии/токена, выход. |
| `storageClient.ts` | Загрузки/документы/подписанные URL к бэкенд-storage. |
| `recaptcha.ts` | Клиентская подгрузка/вызов reCAPTCHA v3 для логина. |
| `notify.ts` | Тосты/уведомления UI. |
| `emailDeliveryStatus.ts` | Разбор флагов доставки письма с бэкенда. |
| `handleNotImplemented.ts`, `notImplemented.ts` | Заглушки для нереализованных API (диагностика, UX). |
| `utils.ts` | `cn()` и мелкие хелперы (часто classnames + tailwind-merge). |

### 2.5. Контекст и конфиг — `MWP/src/config/`, `contexts/`

| Файл | Назначение |
|------|------------|
| `config/env.d.ts` | Типы переменных `import.meta.env` (Vite). |
| `config/certificateCourses.ts`, `config/courseCertificateConfig.ts` | Сопоставление курсов и шаблонов/правил сертификатов. |
| `contexts/OrganizationContext.tsx` | Текущая организация для org_admin (выбор, синхронизация с бэкендом). |

### 2.6. i18n — `MWP/src/i18n/`

| Файл | Назначение |
|------|------------|
| `index.ts` | Инициализация i18next, lazy‑загрузка JSON, детектор языка. |
| `ru.json`, `en.json`, `kz.json` | Словари переводов. |

### 2.7. API-слой фронта — `MWP/src/shared/api/`

Модули оборачивают эндпоинты `backend` (чтения списков, RPC-стиль `POST` для действий). Имена файлов отражают предметку:

| Файл | Назначение |
|------|------------|
| `backendReads.ts` | Крупный модуль: выборки организаций, пользователей, курсов, заявок, каталога, журалов и т.д. (GET/обёртки). |
| `users.ts`, `usersApi.ts` | Пользователи, админ-операции. |
| `coursesApi.ts` | Курсы, секции, видео, тесты, назначения, прогресс. |
| `marketplace.ts`, `marketplaceApi.ts`, `marketplaceOrders.ts` | Витрина, товары, заказы, заявки. |
| `briefingsApi.ts`, `briefingJournal.ts` | События и записи инструктажей. |
| `requestsApi.ts` | Заявки на доступ, интеграции, покупка курсов. |
| `videoSurveillanceJournal.ts`, `apsJournal.ts`, `extinguisherJournal.ts` | Специализированные журналы (видео, АПС, огнетушители). |
| `laborIncidentJournal.ts` | Несчастные случаи / трудовой журнал. |
| `journalRequests.ts` | Запросы к журналам (орг. workflow). |

### 2.8. RBAC и навигация — `MWP/src/shared/lib/`, `utils/`

| Файл | Назначение |
|------|------------|
| `shared/lib/rbac.ts` | Роли, проверки прав на UI. |
| `shared/lib/navigation.ts` | Вспомогательные пути/хелперы навигации. |

### 2.9. UI kit и общие компоненты — `MWP/src/shared/`

- `shared/ui/*` — примитивы: `Button`, `Input`, `Card`, `Modal`, `Badge`, `Loading`, графики, подтверждения, тур (`EmployeeTour`).
- `shared/components/*` — шапка, футер, тосты, сетки журналов, переключатели темы/языка.
- `shared/types/index.ts` — общие TS-типы.
- `shared/config/journals.ts`, `journalCategories.tsx`, `journalIcons.tsx`, `journalVariants.ts`, `journalHelpVideos.ts`, `objectType.ts` — конфигурация разделов журналов, иконок, обучающих видео.
- `shared/styles/journalTable.css` — стили таблиц журналов.
- `shared/utils/tourUtils.ts`, `youtube.ts` — хелперы для тура и YouTube-ссылок.
- `shared/legal/*` — тексты публичной оферты и политики (для лендинга/модалок).

### 2.10. Хуки — `MWP/src/hooks/`

Реакт-хуки для данных и UX: `useAuthInfo`, `useIsSuperAdmin`, `useBriefing*`, `useEmployee*Journal*`, `useJournalHelpVideo`, `useLaborIncidentJournalEntries`, `useIntersectionObserver`, `useReveal` и др. — инкапсулируют загрузку и состояние списков/счётчиков.

### 2.11. Лэйауты — `MWP/src/layouts/`

| Файл | Назначение |
|------|------------|
| `PublicLayout.tsx` | Оболочка публичных страниц. |
| `DashboardLayout.tsx` | Боковое меню, роль, адаптив, подсветка активного раздела, обработка уведомлений. |
| `SidebarTourContext.tsx` | Контекст для тура по сайдбару. |

### 2.12. Лендинг — `MWP/src/components/landing/`

Секции главной: герой, курсы, CTA, футер, навигация, чат-ассистент, анимации (`TextScroll`, `LogoLoop`, Lenis-скролл), `courseTabsContent.ts` — данные для вкладок курсов.

### 2.13. Маркетплейс и отзывы — `MWP/src/components/marketplace/`, `components/reviews/`

Фильтры, карточки, таблицы, бейджи статусов; рейтинги и отзывы товаров.

### 2.14. Фичи — `MWP/src/features/`

| Файл | Назначение |
|------|------------|
| `checklist/calcSafetyNeeds.ts` | Расчёты/логика чек-листа безопасности (для org dashboard). |

### 2.15. Сущности — `MWP/src/entities/invoice/`

Генерация счёта в DOCX, превью, типы и утилиты (закрытый контур маркетплейса/документооборота).

### 2.16. Загрузка файлов — `MWP/src/components/`

`ImageUpload.tsx`, `MultiImageUpload.tsx` — загрузка изображений (маркетплейс, профили).

### 2.17. Страницы — `MWP/src/pages/`

| Каталог / файл | Назначение |
|----------------|------------|
| `Login.tsx` | Вход, интеграция с reCAPTCHA и `authService`. |
| `AccessRequest.tsx`, `AccessRequestSuccess.tsx` | Заявка на доступ к платформе. |
| `NotFound.tsx` | (если подключён в роуте; сейчас в `App` глобальный редирект на `/`). |
| `sa/*` | Кабинет super admin: дашборд, компании, организации, курсы, тест, пользователи, заявки, маркетплейс, валидация, категории, ценообразование, профиль. |
| `org/*` | Кабинет организации: дашборд, компания, чек-ап, маркетплейс, хранилище, курсы, результаты тестов, **журналы** (крупный набор страниц и `components/`: пожар, труд, АТЗ, АПС, видео, инциденты, сертификаты-генератор, интеграция 1С, календарь на дашборде). |
| `org/BuildingSafetyCalculator.tsx` | Виджет расчёта (используется внутри дашборда, не обязательно отдельный URL). |
| `org/Statistics.tsx` | Страница статистики (проверьте наличие маршрута в `App.tsx`). |
| `learn/*` | Сотрудник: курсы, детали курса, календарь, дашборд, профиль, **журнал** (выбор категории, инструктажи, legacy-журнал). |
| `user/Test.tsx`, `user/TakeTest.tsx` | Список тестов курса и прохождение теста. |
| `vendor/*` | Вендор: дашборд, товары, заказы, профиль, карточка компании. |
| `pitch/*` | Презентация для инвесторов/питча: `PitchDeckPage`, секции 01–14, навигация, стили `pitch.css`. |

### 2.18. Тесты — `MWP/src/__tests__/`

`routing.spec.tsx` — тесты маршрутизации (среда не указана в `package.json` как `vitest`/`jest`; при описании диплома уточните, чем гоняются тесты, если подключите раннер).

### 2.19. Технические отчёты — `MWP/report/`

| Файл | Содержание (тема) |
|------|-------------------|
| `BACKEND_HTTP_ENDPOINTS.md` | Список HTTP-эндпоинтов. |
| `BACKEND_SERVER_OVERVIEW.md` | Обзор сервера. |
| `BACKEND_EMAIL_DELIVERY_SPEC.md` | Почта/доставка. |
| `BACKEND_TODO.md` | Задел по бэкенду. |
| `PENDING_BACKEND_ENDPOINTS.md` | Нереализованные эндпоинты. |
| `GTS_COMPLIANCE_*.md` | Соответствие требованиям GTS. |
| `MIGRATION_*.md`, `SUPABASE_REMOVAL_*.md` | Миграция с Supabase на собственный backend. |
| `supabase_*.md`, `edge_functions.md`, `edge_functionV2.md` | Аудит Supabase/Edge. |
| `migration_plan.md`, `MIGRATION_SPEC.md` | Планы миграции. |
| `test-fire-safety-events.md` | Тестовые сценарии пожарной безопасности. |

### 2.20. Наследие Supabase — `MWP/supabase/`

- **`migrations/`** — хронологические SQL-миграции схемы: профили, организации, курсы, тесты, назначения, маркетплейс, журналы инструктажей, пожарная/труд/антитеррор, интеграция 1С, отзывы, заказы, RLS-политики. Для диплома достаточно описать: *«реляционная модель, эволюция через версионные файлы, тематические кластеры — обучение, маркетплейс, журналы, безопасность»* и отослать к папке.
- **`functions/`** — Deno edge functions: генерация сертификата, синхронизация 1С, CRUD-операции по инструктажам, подписи, импорт сотрудников и т.д. (имена папок = бывшие serverless-обработчики). При работе **только** через Go-API эти файлы — архив/reference.

---

## 3. Бэкенд — `backend/`

### 3.1. Входы и обвязка

| Файл | Назначение |
|------|------------|
| `cmd/api/main.go` | Точка входа: конфиг, пул БД, сборка use case-ов, Echo, CORS, логирование, регистрация **всех** маршрутов (`/healthz`, статика `/files/*`, `/auth/*`, публичные `POST/GET` без JWT, группа `/functions/v1` с middleware JWT). |
| `cmd/migrate/main.go` | CLI миграций (goose), отдельный бинарник. |
| `go.mod`, `go.sum` | Модуль `skillpass-backend`, зависимости. |
| `Dockerfile` | Сборка образа API. |
| `docker-compose.yml` | Поднятие Postgres + API (типовой сценарий). |
| `.env.example` | Пример переменных (`DATABASE_URL`, `JWT`, CORS, пути хранения, reCAPTCHA, Resend, чат). |
| `.gitignore` | Исключения. |
| `.dockerignore` | Для Docker build context. |
| `Makefile` | Удобные цели: build, run, migrate. |
| `README.md` | Как запускать, переменные. |
| `ARCHITECTURE.md` | Внутренняя архитектура (если заполнен). |
| `FRONTEND_AUTH.md` | Соглашения по аутентификации с фронта. |
| `BACKEND_TODO.md` | Бэклог. |
| `STATUS_2026-04-13.md` | Статус на дату. |
| `data_only_backend_restore.sql` | Дамп/данные для восстановления (как ориентир, не схема). |

### 3.2. Конфигурация — `internal/config/`

`config.go` — загрузка env (в т.ч. `godotenv`), адрес HTTP, JWT issuer/secret, CORS, таймауты БД, каталоги файлов, почта Resend, секреты чат-прокси, reCAPTCHA.

### 3.3. Доменные модели — `internal/domain/`

Агрегаты и типы без привязки к HTTP/БД: `common.go`, `identity.go`, `learning.go`, `marketplace.go`, `requests.go`, `safety.go`, `documents.go`.

### 3.4. Аутентификация — `internal/auth/`

| Файл | Назначение |
|------|------------|
| `service.go` | Выдача/парсинг JWT, проверки. |
| `principal.go` | Представление «кто вызвал» (роль, id) для use case-ов. |

### 3.5. Слой приложения — `internal/application/`

- **`dto/*.go`** — входы/выходы use case-ов (команды и запросы), отдельно от HTTP JSON.
- **`usecase/*_service.go`** — бизнес-логика по областям: `auth`, `user`, `learning`, `organization`, `marketplace`, `briefing`, `certificate`, `chat`, `integration`, `operations`, `storage`, `requests`, `misc`, `read` и т.д.
- **`usecase/learning_progress.go`** — нормализация/доп. логика прогресса.
- **`usecase/interfaces.go`** — интерфейсы всех use case-ов (контракт для handler-ов и тестов).
- **`usecase/*_test.go`** — тесты (например, `read_service_test.go`, `learning_service_test.go`, handler `read_test.go`).
- **`usecase/stub/*.go`** — заглушки, если `DATABASE_URL` пуст (локальный режим без БД).

### 3.6. Адаптеры — `internal/adapters/`

| Путь | Назначение |
|------|------------|
| `postgres/*.go` | Реализация репозиториев: чтение/запись в PostgreSQL по областям (auth, users, learning, marketplace, organization, operations, read, storage meta и т.д.). |
| `mail/*.go` | Отправка писем (Resend), шаблоны писем. |
| `storage/*.go` | Файловое хранилище на диске: загрузки, пути, сертификаты. |
| `adapters/storage/certificates.go` | (если есть) — специфика выдачи сертификатов. |

### 3.7. HTTP-транспорт — `internal/transport/http/`

| Каталог | Назначение |
|---------|------------|
| `handler/*.go` | HTTP handlers: `auth`, `users`, `learning`, `read`, `catalog`, `organization`, `marketplace`, `briefings`, `certificates`, `chat`, `integrations`, `operations`, `storage`, `requests`, `misc`, `helpers`. |
| `middleware/auth.go` | JWT middleware для группы API. |
| `dto/*.go` | JSON DTO запрос/ответ (тонкий слой от mapper-ов). |
| `mapper/*.go` | Маппинг DTO ↔ application DTO. |

### 3.8. Вспомогательное — `internal/pkg/`

`recaptcha/verify.go` — серверная проверка токена reCAPTCHA v3.

### 3.9. Миграции — `migrations/`

| Файл | Назначение |
|------|------------|
| `000001_full_backup_baseline.sql` | Базовая схема/дамп-отправная точка. |
| `000002_backend_auth.sql` | Таблицы/поля под серверную аутентификацию. |
| `000003_performance_indexes.sql` | Индексы производительности. |
| `000004_org_admin_organizations_pkey.sql` | Уточнение ключей связи org admin ↔ организации. |
| `README.md` | Как накатывать миграции. |

---

## 4. Как сослаться в дипломе (шаблон формулировок)

1. **Клиент** — одностраничное приложение на **React** с **маршрутизацией по ролям**, локализацией **i18next** и стилями **TailwindCSS**; взаимодействие с сервером по **REST** и **JWT**.
2. **Сервер** — **модульная архитектура** (слоистая: handler → use case → postgres/storage/mail) на **Go** и **Echo**; **PostgreSQL** как основное хранилище; **файлы** — локальный каталог с раздачей статики; **почта** — Resend; защищённые и публичные маршруты согласно `main.go`.
3. **Совместимость** — префикс API `/functions/v1` отражает **переход** с BaaS (Supabase Edge) на **собственный backend** без ломки контракта фронтенда.

---

## 5. Команды (справочно)

**Фронт (в каталоге `MWP/`):** `npm install`, `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`.

**Бэкенд (в каталоге `backend/`):** см. `README.md` и `Makefile` — `go run ./cmd/api` или Docker Compose; миграции: `go run ./cmd/migrate` (параметры в README).

---

*Документ сгенерирован по структуре репозитория; при изменении кода обновляйте разделы маршрутов и отчёт `MWP/report/`.*

---

## Приложение A — полный перечень исходников `MWP/src/` (TypeScript/TSX/CSS)

Ниже 253 файла (пути с `/`). Словари i18n — отдельно: `src/i18n/ru.json`, `en.json`, `kz.json` (JSON, не вошли в фильтр по расширению).

```
src/__tests__/routing.spec.tsx
src/App.tsx
src/components/ImageUpload.tsx
src/components/landing/AboutSection.tsx
src/components/landing/ChatAssistant.tsx
src/components/landing/ContactPopup.tsx
src/components/landing/CoursesSection.tsx
src/components/landing/courseTabsContent.ts
src/components/landing/CTASection.tsx
src/components/landing/HeroSection.tsx
src/components/landing/HowItWorksSection.tsx
src/components/landing/index.ts
src/components/landing/LandingFooter.tsx
src/components/landing/LandingNavigation.tsx
src/components/landing/LogoLoop.tsx
src/components/landing/PlatformFeaturesSection.tsx
src/components/landing/TextScroll.tsx
src/components/landing/WhySkillPassSection.tsx
src/components/marketplace/MarketplaceFilters.tsx
src/components/marketplace/ProductCard.tsx
src/components/marketplace/ProductTable.tsx
src/components/marketplace/StatsHeader.tsx
src/components/marketplace/StatusBadge.tsx
src/components/MultiImageUpload.tsx
src/components/reviews/ProductRatingBadge.tsx
src/components/reviews/ProductReviewSection.tsx
src/components/reviews/StarRating.tsx
src/config/certificateCourses.ts
src/config/courseCertificateConfig.ts
src/config/env.d.ts
src/contexts/OrganizationContext.tsx
src/entities/invoice/index.ts
src/entities/invoice/lib/generateInvoiceDocx.ts
src/entities/invoice/types.ts
src/entities/invoice/ui/InvoicePreview.tsx
src/entities/invoice/utils.ts
src/features/checklist/calcSafetyNeeds.ts
src/hooks/useAuthInfo.ts
src/hooks/useBriefingEvents.ts
src/hooks/useBriefingJournalEntries.ts
src/hooks/useBriefingJournalEntriesForOrg.ts
src/hooks/useBriefingJournalStats.ts
src/hooks/useEmployeeAtzJournalEntries.ts
src/hooks/useEmployeeFireJournalEntries.ts
src/hooks/useEmployeeJournalCounts.ts
src/hooks/useEmployeeLaborJournalEntries.ts
src/hooks/useIntersectionObserver.ts
src/hooks/useIsSuperAdmin.ts
src/hooks/useJournalHelpVideo.ts
src/hooks/useLaborIncidentJournalEntries.ts
src/hooks/useReveal.ts
src/i18n/index.ts
src/index.css
src/Index.tsx
src/layouts/DashboardLayout.tsx
src/layouts/PublicLayout.tsx
src/layouts/SidebarTourContext.tsx
src/lib/apiClient.ts
src/lib/authService.ts
src/lib/backendBaseUrl.ts
src/lib/emailDeliveryStatus.ts
src/lib/handleNotImplemented.ts
src/lib/notify.ts
src/lib/notImplemented.ts
src/lib/recaptcha.ts
src/lib/storageClient.ts
src/lib/utils.ts
src/main.tsx
src/pages/AccessRequest.tsx
src/pages/AccessRequestSuccess.tsx
src/pages/learn/BriefingJournalPage.tsx
src/pages/learn/Calendar.tsx
src/pages/learn/components/BriefingJournalTable.tsx
src/pages/learn/CourseDetail.tsx
src/pages/learn/Courses.tsx
src/pages/learn/Dashboard.tsx
src/pages/learn/EmployeeAtzJournalPage.tsx
src/pages/learn/EmployeeFireJournalPage.tsx
src/pages/learn/EmployeeJournalPage.tsx
src/pages/learn/EmployeeLaborJournalPage.tsx
src/pages/learn/Journal.tsx
src/pages/learn/JournalCategoryView.tsx
src/pages/learn/JournalSelection.tsx
src/pages/learn/LegacyEmployeeJournal.tsx
src/pages/learn/Profile.tsx
src/pages/Login.tsx
src/pages/NotFound.tsx
src/pages/org/BuildingSafetyCalculator.tsx
src/pages/org/Certificates.tsx
src/pages/org/CheckUp.tsx
src/pages/org/CompanyInfo.tsx
src/pages/org/components/aps/ApsCategoriesSidebar.tsx
src/pages/org/components/aps/ApsEntryModal.tsx
src/pages/org/components/aps/ApsFieldsGrid.tsx
src/pages/org/components/aps/ApsJournalForm.tsx
src/pages/org/components/aps/ApsJournalHeader.tsx
src/pages/org/components/aps/ApsServiceTable.tsx
src/pages/org/components/aps/index.ts
src/pages/org/components/CertificateGeneratorSection.tsx
src/pages/org/components/Connect1CModal.tsx
src/pages/org/components/DashboardCalendarSection.tsx
src/pages/org/components/DashboardChecklistSection.tsx
src/pages/org/components/DashboardCoursesSection.tsx
src/pages/org/components/DashboardEmployeesSection.tsx
src/pages/org/components/DashboardHeaderSection.tsx
src/pages/org/components/DashboardJournalsSection.tsx
src/pages/org/components/DashboardOverviewSection.tsx
src/pages/org/components/DashboardStatsSection.tsx
src/pages/org/components/extinguisher/ExtinguisherCategoriesSidebar.tsx
src/pages/org/components/extinguisher/ExtinguisherPassportForm.tsx
src/pages/org/components/extinguisher/ExtinguisherServiceTable.tsx
src/pages/org/components/extinguisher/index.ts
src/pages/org/components/extinguisher/PassportFieldsGrid.tsx
src/pages/org/components/extinguisher/PassportHeader.tsx
src/pages/org/components/extinguisher/ServiceEntryModal.tsx
src/pages/org/components/extinguisher/ServiceResultsTable.tsx
src/pages/org/components/JournalHelpVideoCard.tsx
src/pages/org/components/OrgApsView.tsx
src/pages/org/components/OrgAtzJournalView.tsx
src/pages/org/components/OrgFireExtinguishersView.tsx
src/pages/org/components/OrgFireJournalView.tsx
src/pages/org/components/OrgJournalsTab.tsx
src/pages/org/components/OrgLaborIncidentsView.tsx
src/pages/org/components/OrgLaborJournalView.tsx
src/pages/org/components/OrgLaborUnifiedView.tsx
src/pages/org/components/OrgVideoSurveillanceView.tsx
src/pages/org/components/video-surveillance/index.ts
src/pages/org/components/video-surveillance/VideoSurveillanceCategoriesSidebar.tsx
src/pages/org/components/video-surveillance/VideoSurveillanceEntryModal.tsx
src/pages/org/components/video-surveillance/VideoSurveillanceFieldsGrid.tsx
src/pages/org/components/video-surveillance/VideoSurveillanceJournalForm.tsx
src/pages/org/components/video-surveillance/VideoSurveillanceJournalHeader.tsx
src/pages/org/components/video-surveillance/VideoSurveillanceServiceTable.tsx
src/pages/org/CourseDetail.tsx
src/pages/org/Dashboard.tsx
src/pages/org/dashboard/CoursesTab.tsx
src/pages/org/dashboard/coursesTypes.ts
src/pages/org/Journals.tsx
src/pages/org/Marketplace.tsx
src/pages/org/MyMarketplaceItems.tsx
src/pages/org/OrgApsPage.tsx
src/pages/org/OrgAtzJournalPage.tsx
src/pages/org/OrgFireExtinguishersPage.tsx
src/pages/org/OrgFireJournalPage.tsx
src/pages/org/OrgJournalPage.tsx
src/pages/org/OrgLaborIncidentsPage.tsx
src/pages/org/OrgLaborUnifiedPage.tsx
src/pages/org/OrgVideoSurveillancePage.tsx
src/pages/org/Profile.tsx
src/pages/org/Results.tsx
src/pages/org/Statistics.tsx
src/pages/org/Storage.tsx
src/pages/pitch/components/PitchNavigation.tsx
src/pages/pitch/components/ScrollToTop.tsx
src/pages/pitch/pitch.css
src/pages/pitch/PitchDeckPage.tsx
src/pages/pitch/sections/LaunchGeographySection.tsx
src/pages/pitch/sections/Section01Cover.tsx
src/pages/pitch/sections/Section02WhatIs.tsx
src/pages/pitch/sections/Section03Laws.tsx
src/pages/pitch/sections/Section04Problem.tsx
src/pages/pitch/sections/Section05Quote.tsx
src/pages/pitch/sections/Section06Solution.tsx
src/pages/pitch/sections/Section07Traction.tsx
src/pages/pitch/sections/Section08Competitors.tsx
src/pages/pitch/sections/Section09Audience.tsx
src/pages/pitch/sections/Section10Business.tsx
src/pages/pitch/sections/Section11About.tsx
src/pages/pitch/sections/Section12Partners.tsx
src/pages/pitch/sections/Section13Team.tsx
src/pages/pitch/sections/Section14Contacts.tsx
src/pages/sa/AccessRequests.tsx
src/pages/sa/Companies.tsx
src/pages/sa/CompaniesClients.tsx
src/pages/sa/CompaniesEmployees.tsx
src/pages/sa/CompaniesVendors.tsx
src/pages/sa/CourseDetail.tsx
src/pages/sa/CoursePricing.tsx
src/pages/sa/Courses.tsx
src/pages/sa/Dashboard.tsx
src/pages/sa/IntegrationRequests.tsx
src/pages/sa/Marketplace.tsx
src/pages/sa/MarketplaceCategories.tsx
src/pages/sa/MarketplaceRequests.tsx
src/pages/sa/MarketplaceValidation.tsx
src/pages/sa/Organizations.tsx
src/pages/sa/Profile.tsx
src/pages/sa/PublishedMarketplace.tsx
src/pages/sa/TakeTest.tsx
src/pages/sa/Users.tsx
src/pages/user/TakeTest.tsx
src/pages/user/Test.tsx
src/pages/vendor/Company.tsx
src/pages/vendor/Dashboard.tsx
src/pages/vendor/Orders.tsx
src/pages/vendor/Products.tsx
src/pages/vendor/Profile.tsx
src/routes/guards/ProtectedRouteSuperAdmin.tsx
src/routes/guards/RequireAuth.tsx
src/routes/ProtectedRoute.tsx
src/routes/ProtectedRouteSuperAdmin.tsx
src/routes/PublicRouteGuard.tsx
src/shared/api/apsJournal.ts
src/shared/api/backendReads.ts
src/shared/api/briefingJournal.ts
src/shared/api/briefingsApi.ts
src/shared/api/coursesApi.ts
src/shared/api/extinguisherJournal.ts
src/shared/api/journalRequests.ts
src/shared/api/laborIncidentJournal.ts
src/shared/api/marketplace.ts
src/shared/api/marketplaceApi.ts
src/shared/api/marketplaceOrders.ts
src/shared/api/requestsApi.ts
src/shared/api/users.ts
src/shared/api/usersApi.ts
src/shared/api/videoSurveillanceJournal.ts
src/shared/components/Footer.tsx
src/shared/components/Header.tsx
src/shared/components/JournalCardsGrid.tsx
src/shared/components/JournalsListItem.tsx
src/shared/components/JournalTableCellLongText.tsx
src/shared/components/JournalTitleBlock.tsx
src/shared/components/LanguageSwitcher.tsx
src/shared/components/ThemeSwitcher.tsx
src/shared/components/Toaster.tsx
src/shared/config/journalCategories.tsx
src/shared/config/journalHelpVideos.ts
src/shared/config/journalIcons.tsx
src/shared/config/journals.ts
src/shared/config/journalVariants.ts
src/shared/config/objectType.ts
src/shared/legal/privacyPolicy.ts
src/shared/legal/publicOffer.ts
src/shared/lib/navigation.ts
src/shared/lib/rbac.ts
src/shared/styles/journalTable.css
src/shared/types/index.ts
src/shared/ui/ActivityBlock.tsx
src/shared/ui/Badge.tsx
src/shared/ui/Button.tsx
src/shared/ui/Card.tsx
src/shared/ui/CategoryPills.tsx
src/shared/ui/ConfirmCard.tsx
src/shared/ui/EmployeeTour.tsx
src/shared/ui/GrowthChart.tsx
src/shared/ui/index.ts
src/shared/ui/Input.tsx
src/shared/ui/Loading.tsx
src/shared/ui/Modal.tsx
src/shared/ui/StatsCard.tsx
src/shared/utils/tourUtils.ts
src/shared/utils/youtube.ts
```

### Краткие пояснения к группам страниц `src/pages/`

- **`learn/`** — интерфейс сотрудника: курсы, календарь, **журналы инструктажей** (пожар/труд/АТЗ), наследуемый `LegacyEmployeeJournal`.
- **`org/`** — администратор организации: **дашборд** с виджетами, **журналы** (в т.ч. ОПС/видео/огнетушители/инциденты), маркетплейс, документы, **калькулятор** норм безопасности здания (компонент), справка по компании, чек-ап, тесты.
- **`sa/`** — супер-админ: глобальные списки, **модерация** маркетплейса, **цены курсов**, заявки; `IntegrationRequests` и `CompaniesEmployees` — уточните в коде, подключён ли к роуту в `App.tsx` (часть экранов используется из других страниц).
- **`user/`** — прохождение **тестов** к курсам.
- **`vendor/`** — продавец маркетплейса: товары и заказы.
- **`pitch/`** — отдельная **инвестиционная** презентация (`/pitch`).

---

## Приложение B — полный перечень файлов `backend/` (без `vendor/`)

Сводка: точки входа `cmd/`, слой `internal/` (config, domain, auth, application, adapters, transport), миграции, Docker, документация.

- `.dockerignore`, `.env.example`, `.gitignore`
- `ARCHITECTURE.md`, `BACKEND_TODO.md`, `FRONTEND_AUTH.md`, `README.md`, `STATUS_2026-04-13.md`
- `cmd/api/main.go`, `cmd/migrate/main.go`
- `data_only_backend_restore.sql`
- `docker-compose.yml`, `Dockerfile`
- `go.mod`, `go.sum`, `Makefile`
- `migrations/000001_full_backup_baseline.sql`, `000002_backend_auth.sql`, `000003_performance_indexes.sql`, `000004_org_admin_organizations_pkey.sql`, `migrations/README.md`
- `internal/adapters/mail/resend.go`, `sender.go`, `templates.go`
- `internal/adapters/postgres/auth.go`, `briefings.go`, `catalog.go`, `certificates.go`, `integrations.go`, `learning.go`, `learning_progress.go`, `marketplace.go`, `misc.go`, `operations.go`, `organization.go`, `read.go`, `requests.go`, `storage.go`, `users.go`
- `internal/adapters/storage/certificates.go`, `files.go`
- `internal/application/dto/auth.go`, `briefings.go`, `catalog.go`, `certificates.go`, `chat.go`, `common.go`, `integrations.go`, `learning_write.go`, `marketplace_write.go`, `misc_write.go`, `operations_write.go`, `organization_write.go`, `read.go`, `requests_write.go`, `storage_write.go`, `users.go`
- `internal/application/usecase/auth_service.go`, `briefing_service.go`, `certificate_service.go`, `chat_service.go`, `integration_service.go`, `interfaces.go`, `learning_progress.go`, `learning_service.go`, `learning_service_test.go`, `marketplace_service.go`, `misc_service.go`, `operations_service.go`, `organization_service.go`, `read_service.go`, `read_service_test.go`, `requests_service.go`, `storage_service.go`, `user_service.go`
- `internal/application/usecase/stub/auth.go`, `briefings.go`, `certificates.go`, `integrations.go`, `learning.go`, `read.go`, `users.go`
- `internal/auth/principal.go`, `service.go`
- `internal/config/config.go`
- `internal/domain/common.go`, `documents.go`, `identity.go`, `learning.go`, `marketplace.go`, `requests.go`, `safety.go`
- `internal/pkg/recaptcha/verify.go`
- `internal/transport/http/dto/auth.go`, `briefings.go`, `certificates.go`, `chat.go`, `common.go`, `integrations.go`, `users.go`
- `internal/transport/http/handler/auth.go`, `briefings.go`, `catalog.go`, `certificates.go`, `chat.go`, `helpers.go`, `integrations.go`, `learning.go`, `learning_test.go`, `marketplace.go`, `misc.go`, `operations.go`, `organization.go`, `read.go`, `read_test.go`, `requests.go`, `storage.go`, `users.go`
- `internal/transport/http/mapper/auth.go`, `briefings.go`, `certificates.go`, `chat.go`, `integrations.go`, `users.go`
- `internal/transport/http/middleware/auth.go`

Назначение файлов **handler**/* соответствует URL в `cmd/api/main.go` (см. раздел 3 бэкенда в основной части документа). Файлы **postgres**/* — SQL-запросы к таблицам по доменам. **stub**/* — тест/режим без БД.
