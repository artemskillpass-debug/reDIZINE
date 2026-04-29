• Остались такие прямые вызовы edge functions во фронте.

  Через supabase.functions.invoke(...)

  - admin-add-user
  - admin-delete-user
  - admin-update-user
  - approve-access-request
  - approve-course-purchase
  - generate-certificate
  - org-create-employee
  - org-import-employees

  Файлы, где это ещё видно:

  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/shared/api/users.ts:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/sa/CompaniesEmployees.tsx:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/sa/CompaniesClients.tsx:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/sa/CompaniesVendors.tsx:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/sa/Users.tsx:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/sa/Organizations.tsx:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/sa/AccessRequests.tsx:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/org/components/DashboardEmployeesSection.tsx:1

  Через прямой fetch на старые function URLs

  - sync-from-1c
  - chat-proxy

  Файлы:

  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/pages/org/components/Connect1CModal.tsx:1
  - /Users/sanyokdcw/Desktop/projects/skillpass/frontend/src/components/landing/ChatAssistant.tsx:1

  Уже переведены на наш backend API-слой
  Это уже не “остались”, а наоборот ок:

  - sign_briefing_event
  - sign_briefing_journal_instructor
  - org-create-fire-briefing-event
  - org-create-labor-briefing-event
  - org-create-atz-briefing-event
  - org-delete-briefing-event
  - org-delete-briefing-journal-entry
  - update_briefing_event_schedule
  - часть approve-*, generate-certificate, sync-from-1c, chat-proxy уже описаны в новых API-обёртках, но не везде подключены

  Если коротко: осталось примерно 10 живых мест, где фронт ещё реально держится за старый edge-functions transport.
