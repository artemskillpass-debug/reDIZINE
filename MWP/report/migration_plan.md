# 🚀 SkillPass Migration Plan (Supabase → Custom Backend)

## 📍 Текущий статус

- ✅ Дамп базы из Supabase перенесен в PostgreSQL
- ✅ Backend (Go + Echo) поднят
- ✅ Docker стек работает
- ✅ Основные endpoint'ы уже реализованы
- ⚠️ Frontend все еще использует Supabase напрямую (88 файлов)

---

## 🎯 Цель

Полностью убрать зависимость от Supabase:
- Auth
- Database access
- Edge Functions
- Storage
- Realtime

И перевести все на собственный backend.

---

# 🧩 ЭТАПЫ МИГРАЦИИ

## 🥇 ЭТАП A — AUTH (КРИТИЧНО)

### Задача
Перевести фронт на backend JWT auth.

### Убрать
- supabase.auth.signInWithPassword
- getSession()
- getUser()
- onAuthStateChange
- rpc('is_super_admin')

### Заменить на
- POST /auth/login
- GET /auth/me
- JWT в localStorage / cookie

### Файлы
- Login.tsx
- RequireAuth.tsx
- PublicRouteGuard.tsx
- useAuthInfo.ts
- useIsSuperAdmin.ts
- Header.tsx

### Проверка
- [ ] Логин работает
- [ ] JWT сохраняется
- [ ] /auth/me возвращает пользователя
- [ ] роли работают (sa/org/employee/vendor)

---

## 🥈 ЭТАП B — USERS / ORGANIZATIONS

### Таблицы
- profiles
- organizations
- org_admin_organizations

### Задача
Перенести управление пользователями и организациями

### Endpoint'ы
- create user
- update user
- delete user
- create organization
- assign user to org

### Проверка
- [ ] создание пользователя работает
- [ ] удаление пользователя работает
- [ ] связь user ↔ org корректная

---

## 🥉 ЭТАП C — COURSES / LEARNING

### Таблицы
- assignments
- courses
- course_sections
- course_videos
- course_tests
- test_results
- video_progress

### Задача
Перенести обучение сотрудников

### Проверка
- [ ] назначение курса работает
- [ ] видео прогресс сохраняется
- [ ] тесты сохраняются
- [ ] результаты отображаются

---

## 🔥 ЭТАП D — BRIEFINGS / JOURNALS

### Таблицы
- briefing_events
- briefing_journal_entries
- labor_incident_journal_entries

### Задача
Перенести инструктажи (ключевая фича)

### Endpoint'ы
- sign_briefing_event
- sign_briefing_journal_instructor
- org-create-briefing-event
- delete briefing

### Проверка
- [ ] сотрудник подписывает инструктаж
- [ ] инструктор подтверждает
- [ ] журнал сохраняется

---

## 🛒 ЭТАП E — MARKETPLACE / REQUESTS / CERTIFICATES

### Таблицы
- products
- marketplace_orders
- access_requests
- integration_requests
- certificates

### Endpoint'ы
- approve-access-request
- approve-course-purchase
- generate-certificate
- sync-from-1c
- chat-proxy

### Проверка
- [ ] заявки обрабатываются
- [ ] сертификаты генерируются
- [ ] 1С синхронизация работает

---

# ⚠️ КРИТИЧЕСКИЕ ЗОНЫ

## 1. AUTH рассинхрон

❌ Нельзя:
- часть через Supabase
- часть через backend

✅ Нужно:
- единый источник истины = backend

---

## 2. SEQUENCES (Postgres)

Проблема:
- duplicate key при insert

Решение:
- синхронизировать sequence после импорта

Проверка:
- [ ] создание записи не падает

---

## 3. REALTIME

Сейчас используется:
- supabase.channel

Решение:
- временно polling (refetch)
- позже WebSocket/SSE

---

## 4. STORAGE

Используются bucket'ы:
- course-materials
- documents
- marketplace-images

Решение:
- временно оставить Supabase
ИЛИ
- перейти на S3 / local storage

---

## 5. RPC (is_super_admin)

Сейчас:
- supabase.rpc('is_super_admin')

Нужно:
- проверка роли в backend (JWT claims)

---

# 🧠 РЕКОМЕНДУЕМАЯ АРХИТЕКТУРА ФРОНТА

## ❌ Сейчас
Компоненты напрямую дергают Supabase:

```
supabase.from('profiles')
supabase.from('assignments')
```

## ✅ Нужно
Создать API слой:

```
src/shared/api/
  authApi.ts
  usersApi.ts
  coursesApi.ts
  briefingsApi.ts
  marketplaceApi.ts
```

Компоненты → API → Backend

---

# ✅ ЧЕКЛИСТ МИГРАЦИИ

## База
- [ ] данные совпадают с Supabase
- [ ] нет битых связей
- [ ] sequence исправлены

## Backend
- [ ] healthz OK
- [ ] auth работает
- [ ] CRUD работает

## Frontend
- [ ] login работает
- [ ] dashboard открывается
- [ ] курсы работают
- [ ] инструктажи работают

---

# 🏁 ФИНАЛЬНАЯ ЦЕЛЬ

Полностью удалить Supabase из проекта:

- ❌ supabaseClient
- ❌ supabase.auth
- ❌ supabase.from
- ❌ supabase.functions
- ❌ supabase.storage

И оставить только:

- ✅ Custom Backend (Go)
- ✅ PostgreSQL

---

# 💬 Итог

Ты уже прошел самый сложный этап — перенос базы и запуск backend.

Теперь задача — аккуратно перевести фронт, не сломав продукт.

Это не «переписать проект».
Это «постепенно заменить двигатель, пока машина едет». 🚗
