# SkillPass — прогресс по соответствию ГТС (сравнение с аудитом)

**Дата сверки:** 2026-04-24 (обновлено с учётом `origin/main` бэкенда)  
**База для сравнения:** `MWP/report/GTS_COMPLIANCE_AUDIT.md` (аудит от **2026-04-22**, read-only)

---

## 0. Важно: локальная копия vs «что уже в main»

Проверка показала расхождение:

| Репозиторий | Состояние в workspace | Эталон «запушено в main» |
|-------------|------------------------|--------------------------|
| **backend** | Часто checkout на feature-ветке (например `fix/org-admin-organizations-pkey`) **без** слияния с `main` | Удалённый `origin/main` (GitHub `skillpass-project/backend`) содержит цепочку коммитов: rate-limit, Anti-XSS, reCAPTCHA, auth hardening (slog), **audit log**, **login lockout**, **revoked tokens + logout** |

**Итог:** нижеследующий раздел «что сделано в актуальном main» снят с **`git show origin/main`** и логов `git log origin/main` (в т.ч. `b532a2b Add audit log storage for user actions`). Если у вас в IDE старые файлы — выполните `git fetch` и `git merge origin/main` (или rebase) в `backend/`, иначе локально миграции `000005`–`000007` и пакеты `middleware/audit.go` **могут отсутствовать**.

---

## 1. Краткое резюме

| Блок | Было (аудит) | Сейчас (оценка) | Комментарий |
|------|----------------|-----------------|-------------|
| Пакет из 16 документов + процессы ИБ | ~10% / 0% | **~10% / ~0%** | В репозитории не появилось пакета политик/регламентов НИТ; блок по-прежнему **главный** для сдачи. |
| Техническая готовность (код) | ~55% | **~75–80%** | На `origin/main` бэка закрыты **rate-limit**, **brute-force lockout**, **таблица + запись audit_logs**, **CSP/nosniff на API**, **structural auth-логи**, **серверный logout с ревокацией access-токена**, reCAPTCHA. |
| **Итоговая готовность к ГТС (грубо)** | **~25–30%** | **~40–45%** | Рост за счёт техники; без пакета документов и процессов **лаборатория по-прежнему упрётся в P0**. |

**Вывод:** критичные «стопы» из аудита в части *rate / аудит / брутфорс / заголовки API* на удалённом **main** бэкенда **существенно сдвинуты**; **остались** документы, бэкапы, согласия ПДн, жёсткая политика паролей, лимиты upload, nginx HSTS, TLS до БД, IP whitelist, централизованные логи.

---

## 2. Что сделано на актуальном `origin/main` бэкенда (ревизия main)

### 2.1 Rate limit (требование ГТС: ограничение API)

- **Файл:** `internal/transport/http/middleware/ratelimit.go`  
- **Поведение:** не более **10 запросов в секунду** с одного IP (`echo` RateLimiter, `golang.org/x/time/rate`), идентификатор — `c.RealIP()`; при превышении **HTTP 429** с `where: "ratelimit"`.  
- **Исключение:** `GET /healthz` не лимитируется (чтобы не ломать пробы).  
- **Подключение:** `e.Use(httpmiddleware.RateLimit(10))` в `cmd/api/main.go`.

### 2.2 Заголовки защиты отдачи API (XSS / MIME)

- **Файл:** `internal/transport/http/middleware/security_headers.go`  
- **Поведение:** глобально `X-Content-Type-Options: nosniff`; для путей **не** начинающихся с `/files/` — строгий `Content-Security-Policy` для API JSON (без script/style/img), как в комментариях к ГТС. Статика `/files/*` без CSP, чтобы не ломать PDF/картинки.  
- **Подключение:** `e.Use(httpmiddleware.AntiXSSDeliveryHeaders())` до CORS/лимитов.

### 2.3 Audit log в БД

- **Миграция:** `migrations/000007_audit_logs.sql`  
- **Таблица** `public.audit_logs`: `actor_user_id`, `actor_email`, `actor_role`, `actor_organization_id`, `action`, `method`, `route`, `resource_id`, `status_code`, `success`, `remote_ip`, `user_agent`, `request_id`, `created_at` + индексы по `actor_user_id`, `created_at`, `action`.  
- **Запись:** `internal/adapters/postgres/audit.go` — `WriteAuditLog` (INSERT).  
- **Middleware:** `internal/transport/http/middleware/audit.go` — цепочка `AuditLog` **после** `RequireAuth` на группе `/functions/v1`, пишет **только** для **аутентифицированного** `Principal` и **только** для **не-GET/HEAD/OPTIONS** (изменяющие запросы).  
- **Формат `action`:** схема `method:путь.нормализованный` (например `post:admin-add-user`).

**Ограничения (важно для лаборатории):**

- ~~Успех/неуспех **логина** в таблицу `audit_logs` **не** пишется~~ → **Закрыто:** логин/выход теперь пишутся в `audit_logs` (см. §2.8).  
- **GET**-операции (чтение каталогов, списков) **не** попадают в `audit_logs` (middleware специально пропускает чтение).  
- События аутентификации дублируются в **structured logging** (`slog`, `event: "auth.login"`) в stdout — плюс строки в `audit_logs`.  
- В отличие от черновика из аудита (`payload jsonb`), **отдельного JSON payload** в строке нет — фиксированные колонки.

### 2.4 Защита от brute-force на логине

- **Миграция:** `migrations/000006_auth_login_attempts.sql` — таблица `public.auth_login_attempts` (`email` PK, `failed_attempts`, `last_failed_at`, `locked_until`, …).  
- **Логика:** `internal/application/usecase/auth_service.go` + расширенный `internal/adapters/postgres/auth.go`: при неверных учётных данных — накопление попыток; при блокировке ответ `where: "auth:locked"`, сообщение `too many failed login attempts, try again later`. Константы в коде: **10** неудач, блокировка **15 минут** (уточнять в проде vs политика).  
- **Очистка:** при успешном логине — `ClearLoginAttempts` по email.  
- **Дополнительно** остаётся reCAPTCHA v3 на `POST /auth/login` (см. отдельные коммиты).

### 2.5 Ревокация access-токена и logout

- **Миграция:** `migrations/000005_revoked_access_tokens.sql` — `public.revoked_access_tokens` (`token_hash` PK, `user_id`, `expires_at`, `revoked_at`).  
- **Поведение:** `auth.Service` (JWT) расширен хранилищем отзывов; при проверке токена учитывается ревокация; `AuthService.Logout` отзывает токен.  
- **HTTP:** `api.POST("/auth/logout", authHandler.Logout)` (в группе с JWT, как в `origin/main`).  
- **Значение:** закрывает часть риска «только localStorage logout»; **не** равно полноценной схеме refresh-токенов (это P2 в аудите).

### 2.6 Логирование и наблюдаемость

- Пакет `internal/logging/`, `log/slog` — структурированные логи HTTP-запросов (в т.ч. `remote_ip`, `latency`, `request_id` где есть).  
- События `auth.login` / `auth.logout` с исходом (`success`/`failure`/`error`) и метаданными (email, IP, user_agent, `request_id`).

### 2.7 Прочее, уже в main (ранее)

- reCAPTCHA v3, привязка `NewAuthHandler(..., recaptchaSecret)`.  
- Исправления read/catalog и др. (см. `git log origin/main`).

### 2.8 Login в `audit_logs` (новое)

- **Миграция:** `migrations/000008_audit_logs_login_events.sql` — снимает `NOT NULL` с `actor_user_id`/`actor_role` (для провалов логина без principal), добавляет индексы `idx_audit_logs_actor_email` и частичный `idx_audit_logs_login_events` по `action IN ('post:auth.login','post:auth.logout')`.  
- **Запись:** `internal/application/usecase/auth_service.go` — `AuthService` принимает опциональный `AuthAuditWriter`. При каждой попытке входа пишется строка в `audit_logs`: успех (`post:auth.login`, 200, `actor_user_id`), неудача (`post:auth.login`, 401/423, `actor_email` без user_id), локаут (`success=false`).  
- **Подключение:** `cmd/api/main.go` — `auth.WithAuditWriter(postgres.NewAuditLogRepository(pool))`.

### 2.9 Body size limit на upload / стриминг (новое)

- **Middleware:** `internal/transport/http/middleware/body_limit.go` — `BodyLimit` с двумя режимами:  
  - `/functions/v1/storage/*`, `/functions/v1/courses/*/materials` и прочие upload-эндпоинты: **10 ГБ**;  
  - все остальные эндпоинты: **2 ГБ**.  
  Использует `http.MaxBytesReader` — лимит срабатывает на уровне чтения тела, до попадания в хендлер.  
- **Стриминг вместо `io.ReadAll`:**  
  - `internal/adapters/storage/files.go` — добавлен `SaveStream(path, reader, limit)`, пишущий чанками прямо на диск;  
  - `internal/application/dto/storage_write.go` и `learning_write.go` — в `UploadStorageObjectInput`, `CreateDocumentInput`, `UploadAvatarInput`, `CreateCourseSectionMaterialInput` добавлены поля `File io.Reader` и `MaxBytes int64`;  
  - `internal/application/usecase/storage_service.go` и `learning_service.go` — `saveUpload` / `saveLearningUpload` используют `SaveStream`, если пришёл `io.Reader`;  
  - `internal/transport/http/handler/storage.go` и `learning.go` — убран `io.ReadAll`, файл прокидывается как `multipart.File` (io.Reader) + `MaxBytes` из `BodyLimitForPath`.

### 2.10 Политика паролей 8+ классы (новое)

- **Бэкенд:** `internal/domain/password/policy.go` — `Validate`/`ValidateOrError` требуют ≥8 символов, строчные/заглавные буквы (латиница+кириллица), цифру и спецсимвол; проверка подключена во все места создания/смены пароля (регистрация, `admin-add-user`, `org-create-employee`, смена пароля).  
- **Фронт:** `MWP/src/shared/lib/passwordPolicy.ts` — тот же набор правил + скоринг (0–5) и подсказка `passwordPolicyHint()`.  
- **UI:** `MWP/src/shared/ui/PasswordStrengthMeter.tsx` — визуальный индикатор силы пароля (шкала + чек-лист требований) подключён в формы создания вендора/сотрудника/пользователя (`SA › Companies/Vendors`, `SA › Companies/Clients`, `SA › Users`, `Org › Employees`). Генератор паролей в `DashboardEmployeesSection` дополнен классом цифр.

---

## 3. Фронтенд (`MWP`, `origin/main`)

- **reCAPTCHA** на форме входа, обработка ошибок.  
- **`rbac.ts`:** роль только с бэкенда, email не влияет на `super_admin`.  
- **Коммит** «Move role normalization authority to backend» — уточнение бизнес-логики на API; **фронт** остаётся с `normalizeRole` как отображение строки роли.  
- **nginx:** в типовом `nginx.conf` **по-прежнему** нет HSTS / CSP / Permissions-Policy (см. §4) — фронт отдельно от API.

---

## 4. Что из аудита ещё не закрыто (актуально)

### 4.1 Технические зазоры

| Пункт | Статус |
|-------|--------|
| **Политика паролей** (8+ символов, классы) на бэке / усиление фронта | **Сделано** (см. §2.10): бэкенд валидирует 8+ и 4 класса символов во всех сценариях; фронт показывает скоринг и чек-лист. |
| **Согласия ПДн в БД** (`user_consents` и т.п.) + формы Login / AccessRequest / сотрудники | **Нет** |
| **Лимит размера тела** на upload / `io.ReadAll` | **Сделано** (см. §2.9): `BodyLimit` 10 ГБ для storage/materials, 2 ГБ для прочих эндпоинтов; `io.ReadAll` убран, загрузка через `SaveStream`. |
| **MIME по сигнатурам** | **Слабо** |
| **HSTS, CSP, Permissions-Policy** на **веб-фронте** (nginx) | **Нет** (у API на бэке CSP уже есть, см. §2.2) |
| **TLS к PostgreSQL** | В `.env.example` обычно `sslmode=disable` — для прода нужен `verify-full` + документация. |
| **IP whitelist** для `sync-from-1c` | **Нет** |
| **Бэкапы + документ RPO/RTO** | **Нет** в репо |
| **Централизованные логи** (Loki, 90 суток ретеншн) | **Нет** (сейчас stdout + БД `audit_logs`) |
| **Аудит read-only GET** (кто смотрел чувствительные списки) | **Не** покрыто middleware (см. §2.3) |
| **Login в таблицу audit** | **Сделано** (см. §2.8): `post:auth.login` / `post:auth.logout` пишутся в `audit_logs` (успех/неудача/локаут). |
| **2FA, refresh flow** | **Нет** (P2) |

### 4.2 Документы и процессы (P0)

Без изменений относительно `GTS_COMPLIANCE_AUDIT.md`: **политика ИБ**, регламенты доступа/логов/инцидентов, **приказ**, **NDA**, **схема**, **реестр ПО**, **анкета НИТ**, **документ по бэкапам** — **не приложены** к `MWP/report/` как готовый пакет.

---

## 5. Сводка по road-map (раздел 6 оригинального аудита)

### P0 — документы

- [ ] **Всё ещё открыто** (см. §4.2).

### P1 — техника (обновлено)

| Задача | `origin/main` backend |
|--------|------------------------|
| Rate-limit | **Сделано** (10 rps, §2.1) |
| Brute-force + lockout | **Сделано** (таблица + логика, §2.4) |
| Audit-log + таблица | **Сделано** (с ограничениями §2.3) |
| reCAPTCHA на login | **Сделано** |
| Anti-XSS / CSP на **API** | **Сделано** (§2.2) |
| Сервеный logout + ревокация access JWT | **Сделано** (§2.5) |
| Политика паролей 8+ | **Сделано** (§2.10) |
| user_consents | **Нет** |
| Лимит upload (10 ГБ storage / 2 ГБ остальные) + стриминг | **Сделано** (§2.9); MIME по сигнатурам — **Нет** |
| Login в audit_logs | **Сделано** (§2.8) |
| nginx HSTS / CSP (SPA) | **Нет** |
| TLS к БД в проде | **Конфиг/док** — **не закрыто** в примерах |
| `AUTH_JWT_SECRET=change-me` | **Проверить** актуальный `.env.example` на `main` после merge |
| Бэкапы + документ | **Нет** |
| IP whitelist 1C | **Нет** |

### P2 / P3

- **Refresh**, httpOnly-cookie, Loki, 2FA, WAF — **вне main** (как в аудите).

---

## 6. Сколько осталось (оценка)

- **Оргдок + процессы (P0):** **2–5 недель** (как в исходном аудите; можно ускорить внешним «пакетом под ГТС»).  
- **Технический хвост P1:** **~0.5–1.5 недели** (парольная политика, consents, лимиты upload, доработка аудита при необходимости GET/логин, nginx, sslmode, whitelist по согласованию).  
- **Инфра/DevOps:** **бэкапы +** проверка восстановления — отдельный блок.  

**Критерий «как в исходном чек-листе аудита»:** пакет из **16** документов + **доказуемые** бэкапы + оставшийся теххвост — **ещё требуется**; **техническая** часть на `main` **существенно** ближе, чем в snapshot локальной feature-ветки без merge.

---

## 7. Рекомендуемые следующие шаги

1. **Срочно:** `git pull` / merge **`origin/main`** в рабочий `backend` и прогнать миграции `000005`–`000007` на стендах.  
2. P0: старт пакета документов — иначе % по ГТС почти не растёт.  
3. Довести P1-остаток: пароли, consents, upload limits, **nginx** security headers, **DATABASE_URL** с TLS для прода.  
4. Согласовать с лабораторией, достаточно ли **audit только на mutating** методах; при необходимости — логирование критичных GET или отдельный поток.  
5. Post-merge фронта: убедиться, что **logout** вызывает `POST /functions/v1/auth/logout` (группа `api` на `main`) с заголовком `Authorization`, чтобы токен попал в ревокацию (сверить `authService` с `main`).

---

## 8. Методология (эта итерация)

- `GTS_COMPLIANCE_AUDIT.md` — исходные требования.  
- Локальные файлы `backend/`: feature-ветка **без** полного набора из main — **не** использовались как единственный источник.  
- Для «что в проде-ветке main»: `git fetch`, `git log origin/main -15 --oneline`, `git show origin/main:<path>`, `git diff --stat <branch> origin/main`.  
- Фронт: `git log` / `git show` для `origin/main` в `MWP` при наличии remotes.

---

*Конец отчёта о прогрессе.*
