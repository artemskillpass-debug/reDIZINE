# SkillPass — Аудит готовности к ГТС (АО НИТ / Smart Bridge)

Дата аудита: **2026-04-22**
Объём аудита: `MWP/` (frontend, React + TypeScript + Vite) и `backend/` (Go + Echo + PostgreSQL).
Референс требований: пакет ГТС, предоставленный АО НИТ (16 документов + техническая готовность + реальные ИБ-процессы).

> ⚠️ Это read-only аудит. В код ничего не вносилось. Цель — зафиксировать текущее состояние и понять объём работы до подачи в лабораторию.

---

## 0. TL;DR — куда мы попадаем

| Блок | Готовность |
|---|---|
| 📄 Документы (16 обязательных) | **~10% готово** (есть 1/16 — Политика конфиденциальности + Публичная оферта; остальное отсутствует) |
| ⚙️ Техническая готовность (auth, API, логи, шифрование, бэкапы, защита от атак) | **~55% готово** (база в порядке: JWT, bcrypt, CORS, параметризованный SQL, роли; нет rate-limit, audit log, 2FA, brute-force защиты, HSTS/CSP, политики бэкапов) |
| 🔐 ИБ как процесс (приказ, NDA, регламенты, инциденты, доступы) | **0% готово** (ни одного процессного документа нет) |

**Итоговая оценка общей готовности к прохождению ГТС:** **~25–30%**.
Основной риск не в коде, а в документах и процессах ИБ. Технически платформа сдаётся, но «жёсткие стопы» лаборатории — rate-limit, audit log, brute-force, политики управления доступом — надо закрывать.

---

## 1. Архитектура — что вообще есть (для контекста ГТС)

### 1.1 Frontend (`MWP/`)

- SPA на React 18 + TypeScript + Vite, маршрутизация `react-router-dom`, состояние по фиче, i18n (ru/en/kz).
- Деплой: Docker → nginx (`MWP/Dockerfile`, `MWP/nginx.conf`) с SPA-fallback, gzip, простыми security headers.
- Роли: `super_admin`, `org_admin`, `employee`, `vendor` — защищены `ProtectedRoute` (`MWP/src/routes/ProtectedRoute.tsx`) + `normalizeRole` (`MWP/src/shared/lib/rbac`).
- Контракт с backend: `MWP/src/lib/apiClient.ts` (Bearer JWT из `authService`), `MWP/src/lib/authService.ts` (login / me / storage).

### 1.2 Backend (`backend/`)

- Go 1.25 + Echo v4 + pgx/v5, clean architecture (`cmd/api/main.go`, `internal/{domain, application, adapters, transport, auth, config}`).
- БД: PostgreSQL 17 в Docker (`backend/docker-compose.yml`), миграции через `pressly/goose` (`backend/migrations/`).
- JWT: HS256, issuer + secret, TTL 12ч (`backend/internal/application/usecase/auth_service.go:34`, `backend/cmd/api/main.go:313`).
- Пароли: bcrypt DefaultCost (`backend/internal/application/usecase/auth_service.go:96`).
- Хранилище файлов: локальный диск (certificates / course-materials / documents / avatars), отдаётся `e.Static(...)` (`backend/cmd/api/main.go:72–75`).
- Почта: Resend SDK; при отсутствии `RESEND_API_KEY` — «мягкий режим» (бизнес-операция не падает, email_sent=false).
- Интеграция с 1С: sync-токен per-org + `POST /functions/v1/sync-from-1c` (`backend/internal/application/usecase/integration_service.go`). Логирование — в таблицу `public.sync_log`.

---

## 2. Пакет документов (16 шт.) — что есть / чего нет

> Это — главный провал на текущем этапе. Код есть, а документов для лаборатории — почти нет.

| # | Документ | Наличие | Где лежит / что делать |
|---|---|---|---|
| 1 | **Политика ИБ** (цели, модель угроз, зоны ответственности, меры защиты) | ❌ нет | Нужно написать с нуля. Можно на базе ISO/IEC 27001 + требований ГТС РК. |
| 2 | **Техническая документация на систему** (описание, архитектура, интеграции) | 🟡 частично | Есть `backend/ARCHITECTURE.md`, `backend/README.md`, `backend/FRONTEND_AUTH.md`, отчёты в `MWP/report/*`. Нет единого документа «Описание системы SkillPass» под ГТС. |
| 3 | **Сетевая схема** (сервера, firewall, точки входа, VPN) | ❌ нет | Из кода видно только: nginx → Go `:8080` → PostgreSQL `:54329/5432`. Официальной схемы (диаграмма VPС / firewall rules / VPN до Smart Bridge) — нет. |
| 4 | **Перечень ПО и оборудования** (серверы, ОС, библиотеки, зависимости) | 🟡 частично | Есть `backend/go.mod`, `backend/go.sum`, `MWP/package.json`, `MWP/package-lock.json`. Нет обобщённого реестра (ОС, версии runtime, серверное железо/VPS). |
| 5 | **Регламент управления доступом** (роли, выдача, отзыв) | ❌ нет | Роли в коде есть (`super_admin / org_admin / employee / vendor`), регламент как документ — нет. |
| 6 | **Регламент логирования** (что, где, сколько хранится) | ❌ нет | Технически есть access-log Echo (`backend/cmd/api/main.go:54–64`) и `sync_log` (только для 1С). Единого регламента — нет. |
| 7 | **Регламент реагирования на инциденты** | ❌ нет | Полностью отсутствует. |
| 8 | **Политика персональных данных** | 🟢 есть | `MWP/src/shared/legal/privacyPolicy.ts` — есть полный текст, ссылка в футере лендинга. |
| 9 | **Форма согласия пользователя** (текст + фиксация) | 🟡 частично | На лендинге курса есть чекбокс `agreedToTerms` + `agreedToPrivacy` (`MWP/src/components/landing/CoursesSection.tsx:2383`, `2394`). Но на `Login`, `AccessRequest`, админских формах создания сотрудников — чекбокса согласия нет. Факт согласия **нигде не сохраняется в БД** (нет `consents` / `user_consents` таблицы). |
| 10 | **Приказ о назначении ответственного за ИБ** | ❌ нет | |
| 11 | **NDA сотрудников** | ❌ нет | |
| 12 | **Анкета (их форма)** | ❌ нет | Предоставит НИТ — заполнить. |
| 13 | **Исходный код** | 🟢 есть | Репозиторий `E:/SkillPass` (git). Нужно подготовить срез для передачи. |
| 14 | **ТЗ / тех. спецификация** | 🟡 частично | Есть много внутренних отчётов (`MWP/report/*.md`, `backend/*.md`), но нет утверждённого «ТЗ на систему SkillPass». |
| 15 | **Документ о доступах** (список сотрудников, роли) | ❌ нет | |
| 16 | **Документ по резервному копированию** | ❌ нет | В коде: volume `skillpass_postgres_data` в Docker, но `backup.sh`/расписания/документа политики — нет. |

**Итого по документам: 1 из 16 готов полностью, 3 из 16 — частично, 12 из 16 отсутствуют.**

---

## 3. Техническая готовность — ревью по пунктам ГТС

### 3.1 🔐 Аутентификация

| Требование | Статус | Замечание |
|---|---|---|
| Логин/пароль | ✅ есть | `POST /auth/login`, bcrypt, таблица `user_credentials` (`backend/migrations/000002_backend_auth.sql`). |
| Нельзя зайти без авторизации | ✅ есть | Middleware `RequireAuth` на группе `/functions/v1/*` (`backend/internal/transport/http/middleware/auth.go:14`). Публичные эндпоинты строго ограничены: `healthz`, `auth/login`, `chat-proxy`, `sync-from-1c`, `access-requests`, `course-purchase-requests`, `course-pricing`, `industrial-safety-pricing` (`backend/cmd/api/main.go:66–87`). |
| Роли работают | ✅ есть | Claims → `principal` → use case проверяет `profile.Role` (пример: `integration_service.go:57` — only `org_admin` может генерировать sync-token). |
| Блокировка брут-форса на логин | ❌ нет | Нет `failed_login_attempts`, нет lockout после N попыток, нет captcha. Любой бот может долбить `/auth/login` без ограничений. **Это критичный пункт для лаборатории.** |
| Политика паролей | ❌ нет | Минимум — только на фронте (6 символов в `MWP/src/pages/sa/CompaniesVendors.tsx:264`). На бэкенде **никакой проверки сложности**, принимается любой пароль. |
|    | ❌ нет | |
| Logout / отзыв токена | ⚠️ только локально | `authService.logout()` удаляет токен из localStorage. **Серверной ревокации нет** (блеклиста JWT нет, короткая TTL = 12ч компенсирует частично, но не достаточно). |
| Refresh-токены | ❌ нет | Есть только access-token 12ч → после истечения надо логиниться заново. |
| Защита сессии от XSS | ⚠️ риск | Токен в `localStorage` (`authService.ts:83`). При XSS его можно украсть. httpOnly-cookie безопаснее; но для SPA + внешний домен API это отдельная история. |

### 3.2 🔑 API защищён

| Требование | Статус | Замечание |
|---|---|---|
| Нет открытых endpoint | ✅ в основном | Все `/functions/v1/*` под JWT, кроме сознательно публичных (см. выше). |
| Токены | ✅ есть | JWT HS256, secret из env. В `.env.example`: `AUTH_JWT_SECRET=change-me` — **в проде обязан быть замещён длинной случайной строкой** (проверить на деплое). |
| Rate limit на API | ❌ нет | Echo middleware rate-limit **не подключён вообще**. Поиск по `rate_limit` / `RateLimit` в backend — 0 совпадений. Это обязательный пункт ГТС. |
| CORS | ✅ есть | `echomw.CORSWithConfig` (`backend/cmd/api/main.go:49`), список доменов из `CORS_ALLOWED_ORIGINS`. |
| CSRF | 🟡 N/A | SPA + Bearer JWT (не cookie) → CSRF в классическом виде не применимо. Но если завтра перейдём на cookie-auth — потребуется защита. |
| Валидация входных данных | 🟡 базовая | В use case есть проверки required полей. Нет единого слоя валидации (например, `go-playground/validator`). |
| SQL injection | ✅ защищено | Везде используются параметризованные запросы через `pgx` (`$1, $2, ...`). Выборочная проверка `backend/internal/adapters/postgres/auth.go:27` — ок. |
| Защита от XSS на backend-отдаче | ✅ | Глобальный middleware `AntiXSSDeliveryHeaders`: `X-Content-Type-Options: nosniff` на все ответы; для API (`/auth`, `/functions/v1`, `/healthz` и т.д.) — `Content-Security-Policy: default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. Для `/files/*` только nosniff (без CSP, чтобы не ломать просмотр PDF/изображений). JSON через Echo/`encoding/json` экранирует `<`, `>`, `&` в строках. См. `backend/internal/transport/http/middleware/security_headers.go`, `cmd/api/main.go`. |
| Защита от CSRF/Clickjacking на фронте | 🟡 | В `MWP/nginx.conf:48` есть `X-Frame-Options SAMEORIGIN` и `X-Content-Type-Options nosniff`. Нет `Strict-Transport-Security`, нет `Content-Security-Policy`, нет `Permissions-Policy`. |

### 3.3 📊 Логи

| Требование | Статус | Замечание |
|---|---|---|
| Логи запросов | 🟡 только stdout | `echomw.RequestLoggerWithConfig` пишет `method / uri / status / err` в stdout (`main.go:54–64`). Нет ротации, нет централизованного сбора (ELK/Loki/Graylog), нет долговременного хранилища. |
| Логи аутентификации (успех/неуспех) | ❌ нет | Нет таблицы `auth_log` / `login_attempts`. Неудачные логины нигде не фиксируются. |
| Логи изменения данных (кто, что, когда) | ❌ нет | Нет audit-log ни на БД-уровне (нет `pgaudit`, нет trigger-ов), ни на уровне usecase. Поиск `audit` в backend — 0 совпадений. |
| Логи интеграций | 🟡 только 1С | Есть `public.sync_log` для `sync-from-1c` (`migrations/000001_*.sql:2976`). Для Smart Bridge / других интеграций — по мере подключения надо делать аналогично. |
| Регламент хранения | ❌ нет | Не описано «сколько хранить, где хранить, кто имеет доступ». |

### 3.4 🔐 Шифрование

| Требование | Статус | Замечание |
|---|---|---|
| HTTPS для фронта | 🟢 подразумевается | Прод — `https://skillpass.kz`. Принудительного redirect http→https в `MWP/nginx.conf` **не вижу** (полагаемся на внешний LB / Cloudflare — нужно подтвердить). |
| HTTPS для API | 🟢 подразумевается | `https://api.skillpass.kz` указан в `.env.example`. Go backend слушает `:8080` plain HTTP; TLS терминируется внешним прокси (нужно подтвердить и задокументировать). |
| HSTS | ❌ нет | Заголовок `Strict-Transport-Security` не настроен. |
| Шифрование паролей | ✅ есть | bcrypt DefaultCost. |
| Шифрование данных в БД | ❌ нет | Нет encryption-at-rest (кроме средств диска/облака, если оно есть). Чувствительных полей типа ИИН/паспортных данных по схеме не видно, но **персональные данные сотрудников (ФИО, email, должность, год рождения, даты приёма)** хранятся в `profiles` в открытом виде. |
| TLS для Postgres | ❌ нет | В `DATABASE_URL` — `sslmode=disable`. Для прода обязательно `verify-full`. |
| Шифрование трафика backend ↔ БД | ❌ нет | То же — `sslmode=disable`. |
| JWT secret ротация | ❌ нет | Нет процесса. |

### 3.5 🌐 Сеть

| Требование | Статус | Замечание |
|---|---|---|
| Закрытые порты | 🟡 | В `docker-compose.yml` backend опубликован на `127.0.0.1:${BACKEND_PORT}:8080` — ок. Postgres опубликован на `0.0.0.0:${POSTGRES_PORT:-54329}:5432` — **в проде надо закрыть или bind только на loopback**. |
| Firewall | ❓ неизвестно | На уровне хоста / VPC — нужен документ от сетевой команды. |
| VPN до Smart Bridge | ❌ нет | Интеграции пока нет в коде (нет Smart Bridge SDK/клиента). Для ГТС нужно согласовать способ (VPN / mTLS / IP whitelist). |
| DNS / домены | 🟢 | skillpass.kz + api.skillpass.kz. |

### 3.6 🚨 Защита от атак

| Требование | Статус | Замечание |
|---|---|---|
| Brute-force на login | ❌ нет | См. 3.1. |
| Rate limit на API | ❌ нет | См. 3.2. |
| IP whitelist для 1C/Smart Bridge | ❌ нет | `POST /functions/v1/sync-from-1c` публичный, защищён только sync-токеном. Желательно — дополнительно IP-лист. |
| Защита от больших upload'ов | ❌ нет | В `storage.go` нет проверки `MaxFileSize`. Можно загрузить файл на всю память процесса (`io.ReadAll(src)` на **любом** размере). |
| Валидация MIME | 🟡 слабая | Используется `file.Header.Get("Content-Type")` (доверие клиенту) + расширение (`mimeByExt`). Whitelist/магические байты не проверяются. |
| WAF / ModSecurity | ❓ неизвестно | Зависит от хостинга/Cloudflare. |

### 3.7 💾 Бэкапы

| Требование | Статус | Замечание |
|---|---|---|
| Регулярные бэкапы БД | ❌ нет автоматики в репо | В `backend/` лежит `data_only_backend_restore.sql` (дамп на 568KB) — это **разовый снапшот**, а не политика. Cron, pg_dump schedule, `wal-g`, incremental — в репо не видно. |
| Бэкапы файлового хранилища (certificates / documents / avatars) | ❌ нет | Docker volume `skillpass_storage_data` — живёт на хосте, без rotation/off-site copy по коду. |
| Документ политики бэкапов (RPO/RTO) | ❌ нет | |
| Проверенное восстановление | ❓ неизвестно | |

### 3.8 👮 Разграничение ролей в коде

| Компонент | Статус |
|---|---|
| `super_admin` | ✅ используется (`UpdateSyncLog`, админские ручки) |
| `org_admin` | ✅ используется (create-employee, briefings, certificates) |
| `employee` | ✅ ограничен чтением своих данных / прохождением курсов |
| `vendor` | ✅ ограничен marketplace |
| Проверка роли на backend | ✅ внутри use case (примеры: `integration_service.go:57`, `user_service.go`) |
| Проверка роли на frontend | ✅ `ProtectedRoute` + `normalizeRole` |
| «Источник истины» по роли | ⚠️ частично фронт | `MWP/src/shared/lib/rbac.normalizeRole(email, role)` дополнительно смотрит на email-лист — это **плохая практика для ГТС** (фронт не должен влиять на авторизацию). Надо перенести нормализацию на backend. |

---

## 4. Чек-лист «Готов ли я к ГТС»

| Пункт | Готовность | Комментарий |
|---|---|---|
| ☐ есть политика ИБ | ❌ | |
| ☐ есть архитектура | 🟡 | Есть технические доки в `backend/*.md`, нет единого документа под ГТС. |
| ☐ есть роли | ✅ | В коде полностью. |
| ☐ есть логирование | 🟡 | Есть access-log в stdout + sync_log. Нет audit-log действий, нет логов аутентификации, нет ротации/хранилища. |
| ☐ есть защита API | 🟡 | JWT+CORS есть, rate-limit и brute-force защиты **нет**. |
| ☐ есть consent | 🟡 | Есть чекбокс на лендинге курсов + Privacy Policy в футере. Нет фиксации согласия в БД. Нет чекбокса на остальных формах сбора персональных данных (Login/AccessRequest/админ-создание сотрудника). |
| ☐ есть бэкапы | ❌ | Нет автоматизации, нет документа. |
| ☐ код без очевидных дыр | 🟡 | SQL ок, bcrypt ок. Дыры: пароли без политики, нет rate-limit, без размера upload'а, JWT в localStorage, `sslmode=disable` до Postgres, `AUTH_JWT_SECRET=change-me` в `.env.example`. |

---

## 5. ТОП-причины провала (если сдавать сегодня)

1. ❌ **Нет документов ИБ (15 из 16)** — лаборатория даже не начнёт ставить галочки.
2. ❌ **Нет защиты от brute-force на `/auth/login`** — первое, что пишет пентестер в отчёт.
3. ❌ **Нет rate-limit на API** — второе, что пишет пентестер.
4. ❌ **Нет audit-log действий пользователей** — при инциденте нельзя ответить «кто что сделал».
5. ❌ **Нет политики бэкапов и плана восстановления** — базовое требование.
6. ⚠️ **`sslmode=disable` до Postgres** и `AUTH_JWT_SECRET=change-me` в примере — конфигурационный риск.
7. ⚠️ **Согласие на обработку ПДн нигде не сохраняется** — только чекбокс на лендинге, факт согласия в БД не фиксируется.
8. ⚠️ **Пароли без политики сложности на backend** — можно создать аккаунт с паролем `1`.

---

## 6. Что делать (road-map до подачи в лабораторию)

### P0 — блокеры ГТС (1–2 недели)

- [ ] Написать **Политику ИБ** (цели, модель угроз, зоны ответственности, меры защиты). Шаблон — на базе СТ РК ИСО/МЭК 27001.
- [ ] Написать **Регламент управления доступом** (роли, процесс выдачи/отзыва, пример SSH/VPN/БД-доступов).
- [ ] Написать **Регламент логирования** (что, где, сколько хранится, ответственный).
- [ ] Написать **Регламент реагирования на инциденты** (контакты, SLA, эскалация).
- [ ] Написать **Политику бэкапов** (периодичность, off-site копии, RPO/RTO, процедура восстановления).
- [ ] **Приказ о назначении ответственного за ИБ** + подписать NDA со всеми, кто имеет доступ к коду/проду.
- [ ] Собрать **ТЗ на систему SkillPass** (1 документ, сводный).
- [ ] Собрать **реестр ПО/оборудования** (ОС, версии runtime, список VPS, Postgres, хранилище).
- [ ] Нарисовать **сетевую схему** (nginx → backend → Postgres → внешние сервисы: Resend, n8n, 1С, Smart Bridge).
- [ ] Заполнить **анкету АО НИТ**.

### P1 — технические блокеры (1–2 недели)

- [ ] Добавить rate-limit на Echo (`echo-contrib/middleware` или `github.com/sethvargo/go-limiter`) на `/auth/login` и на `/functions/v1/*`.
- [ ] Сделать защиту от brute-force: таблица `login_attempts` + lockout IP/email после N неудач на T минут.
- [ ] Добавить **audit-log таблицу** `audit_events(id, user_id, action, resource_type, resource_id, ip, user_agent, created_at, payload jsonb)` и писать в неё из use case (минимум: login success/fail, create/delete user, changes in org, certificate generate).
- [ ] Подключить политику паролей на backend (мин. 8 символов, 1 буква + 1 цифра или выше) + frontend-валидация.
- [ ] Включить TLS до Postgres (`sslmode=verify-full`) в проде.
- [ ] Убрать `change-me` из `.env.example` как «дефолтное значение» для `AUTH_JWT_SECRET` в compose (оставить только плейсхолдер без `:-change-me`).
- [ ] Ограничить размер upload-файла (`c.Request().Body = http.MaxBytesReader(...)` или через Echo `BodyLimit`).
- [ ] Валидация MIME по магическим байтам (`net/http.DetectContentType`) + whitelist по категории.
- [ ] Зафиксировать согласие пользователя: таблица `user_consents(user_id, consent_type, version, accepted_at, ip)` + чекбокс в Login/AccessRequest/createEmployee.
- [ ] Перенести `normalizeRole(email, ...)` с фронта в backend (источник истины — только JWT + БД).
- [ ] Добавить security-headers в `MWP/nginx.conf`: `Strict-Transport-Security`, `Content-Security-Policy`, `Permissions-Policy`.
- [ ] Автоматизировать бэкапы: `pg_dump` по cron + off-site (S3/Yandex Object Storage) + бэкап `storage/` volume. Прогнать test-restore и задокументировать.

### P2 — пре-лаборатория (1 неделя)

- [ ] Перевести токен с `localStorage` на **httpOnly + Secure cookie** (или документировать решение остаться на localStorage с CSP + SameSite).
- [ ] Ввести refresh-token flow и server-side revocation (таблица `refresh_tokens` с `revoked_at`).
- [ ] Smart Bridge integration: VPN/mTLS, IP whitelist, аналог `sync_log` для всех вызовов.
- [ ] IP whitelist для `/functions/v1/sync-from-1c`.
- [ ] Подключить централизованный сбор логов (Loki/Graylog) + ретеншн 90 дней минимум.
- [ ] Покрыть тестами самые рискованные flows: login, create-employee, generate-certificate, sync-from-1c.
- [ ] SAST: `gosec` по Go, `eslint-plugin-security` + `npm audit --production` по фронту; зафиксировать правки в CI.

### P3 — желательно, но не блокирует сдачу

- [ ] 2FA (TOTP) для `super_admin` и `org_admin`.
- [ ] Принудительная смена пароля для аккаунтов, созданных `sync-from-1c` (сейчас генерится `generatePassword(14)` и шлётся по email — ок, но flow «first-login → change password» не реализован).
- [ ] WAF (Cloudflare WAF rules) перед `api.skillpass.kz`.
- [ ] Мониторинг / алерты (5xx, medium latency, запросы-аномалии).

---

## 7. Процент готовности по блокам (грубая оценка)

| Блок | % |
|---|---|
| Документы ГТС | **~10%** |
| Auth (login, JWT, роли) | **~70%** |
| Защита API (CORS, SQL, параметризация) | **~60%** |
| Rate-limit / brute-force | **0%** |
| Логирование (app + audit + auth) | **~20%** |
| Шифрование (passwords ✅, HTTPS ok, DB TLS нет, secrets ok при правильном деплое) | **~50%** |
| Сеть / firewall / VPN | **~30%** (только общие выводы из compose, документа нет) |
| Бэкапы | **~10%** (есть volume, нет процесса) |
| Consent / ПДн | **~40%** (есть текст политики и чекбокс на одной форме, нет фиксации) |
| Процессы ИБ (приказы, NDA, регламенты) | **0%** |
| **ИТОГО к ГТС** | **~25–30%** |

---

## 8. Критичные файлы для фиксации (evidence для лаборатории)

**Backend:**

- `backend/cmd/api/main.go` — точка входа, регистрация всех роутов, CORS, логгер.
- `backend/internal/auth/service.go` — JWT issue/parse.
- `backend/internal/application/usecase/auth_service.go` — login + bcrypt.
- `backend/internal/transport/http/middleware/auth.go` — RequireAuth.
- `backend/internal/application/usecase/integration_service.go` — sync-token / sync-from-1c.
- `backend/migrations/000001_full_backup_baseline.sql` — схема БД.
- `backend/migrations/000002_backend_auth.sql` — `user_credentials`.
- `backend/.env.example`, `backend/docker-compose.yml`, `backend/Dockerfile` — конфигурация деплоя.

**Frontend:**

- `MWP/src/lib/authService.ts` — клиентская auth-обвязка.
- `MWP/src/lib/apiClient.ts` — HTTP-клиент.
- `MWP/src/routes/ProtectedRoute.tsx` — RBAC на роутинге.
- `MWP/src/shared/legal/privacyPolicy.ts` — текст Политики конфиденциальности.
- `MWP/src/shared/legal/publicOffer.ts` — публичная оферта.
- `MWP/nginx.conf`, `MWP/Dockerfile` — прод-отдача.

---

## 9. Итог (без прикрас)

- **Технически** платформа не в ноле: архитектура чистая, параметризованный SQL, bcrypt, JWT, роли — всё это есть. Но **«жёсткие стопы» лаборатории** (rate-limit, audit-log, защита от brute-force, политика бэкапов, TLS до БД) — не закрыты.
- **Документально** готово ~10%. Это **главный блокер**. Без пакета из 16 документов и подписанного приказа по ИБ + NDA — в лабораторию можно даже не ходить.
- **Процессно** готово 0%. Регламенты, инциденты, управление доступом — ничего не оформлено.

**Оценка объёма до сдачи:** 4–6 недель плотной работы (1 developer full-time + 1 DevOps на бэкапы/сеть + 1 человек на документы/ИБ). Если нужно быстрее — придётся параллелить: документы отдать compliance-консультанту (есть ребята в РК, делают «пакет под ГТС» за 1.5–2 недели), тех-блокеры закрывать силами команды.

Главное — **не путать «у нас всё работает» с «мы пройдём ГТС»**. Лаборатория смотрит не на UX, а на эти самые 16 документов + логи + rate-limit + бэкапы. Если этого нет — отправляют на доработку независимо от качества кода.
