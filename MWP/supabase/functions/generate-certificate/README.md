# Generate Certificate Function

Edge Function для генерации сертификатов.

## Структура модулей

```
generate-certificate/
├─ index.ts                    # Точка входа: CORS, routing, auth, вызов сервисов
├─ templates/
│  ├─ ohranaTruda.ts          # Шаблон сертификата "Охрана труда" (рабочий)
│  └─ antiterror.ts           # Шаблон сертификата "Антитеррор" (каркас, не используется)
├─ pdf/
│  ├─ createPdf.ts            # Создание PDF, фон, вызов отрисовки текста
│  ├─ drawText.ts             # fitFontSizeToWidth + drawTextAligned
│  └─ assets.ts               # downloadStorageBytes
├─ services/
│  ├─ certificateService.ts   # Полный процесс: данные -> PDF -> upload -> insert -> signed url
│  └─ userService.ts          # Получение caller, employee, organization, проверки
└─ utils/
   ├─ cors.ts                 # CORS headers + allowed origins
   ├─ response.ts             # respond/ok/fail
   └─ date.ts                 # formatDateRussian
```

## Шаблоны

### Охрана труда (ohranaTruda)
- Рабочий шаблон, используется для генерации именных сертификатов
- Координаты и параметры выверены под макет
- Путь к фону: `assets/certificate_template.png`
- Путь к шрифту: `assets/NotoSerif-Regular.ttf`

### Антитеррор (antiterror)
- Пустой каркас для будущей реализации
- Не используется в текущей версии

## API

### Генерация сертификата

**POST** `/functions/v1/generate-certificate`

```json
{
  "employee_id": "uuid",
  "debug": false  // опционально, вернет base64 PDF без сохранения
}
```

### Скачивание существующего сертификата

**POST** `/functions/v1/generate-certificate`

```json
{
  "certificate_id": "uuid",
  "action": "download"
}
```
