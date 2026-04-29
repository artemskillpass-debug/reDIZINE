# Edge Function: admin-add-user

Эта функция позволяет супер-администраторам создавать новых пользователей в системе.

## Важно

- При создании пользователя автоматически проставляется `created_by = caller_profile.id`
- Супер-админ сможет видеть и управлять только теми пользователями, которых он создал (через RLS)

## Настройка VSCode

Если видите ошибки типов в VSCode:

1. Установите расширение **Deno for VSCode**: https://marketplace.visualstudio.com/items?itemName=denoland.vscode-deno

2. Откройте папку функции и включите Deno:
   - Нажмите `Ctrl+Shift+P` (или `Cmd+Shift+P` на Mac)
   - Введите "Deno: Initialize Workspace Configuration"
   - Выберите папку `supabase/functions/admin-add-user`

3. Или добавьте в `.vscode/settings.json` в корне проекта:
```json
{
  "deno.enable": true,
  "deno.lint": true,
  "files.associations": {
    "supabase/functions/**/*.ts": "deno"
  }
}
```

## Примечание об ошибках

Ошибки TypeScript в VSCode для Deno функций — это нормально, если не установлено расширение Deno. Функция будет работать корректно при деплое, так как Deno runtime имеет встроенную поддержку всех используемых API.

## Деплой

См. `DEPLOY_INSTRUCTIONS.md` в корне проекта.

