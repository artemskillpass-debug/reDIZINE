/**
 * Шаблон сертификата "Охрана труда"
 * 
 * Координаты размещения полей (точные значения из рабочей версии):
 * - ORG: под текстом "ПО БЕЗОПАСНОСТИ И ОХРАНЕ ТРУДА", по центру
 * - EMP: на жёлтой линии, по центру
 * - DATE: внизу слева на жёлтых линиях под "ТІРКЕҮ / РЕГ."
 */

export const ohranaTrudaTemplate = {
  id: "ohrana_truda",
  templatePath: "assets/certificate_template.png",
  fontPath: "assets/NotoSerif-Regular.ttf",
  layout: {
    ORG: {
      x: 421,
      y: 326, // ↓ ещё на 18pt
      size: 16,
      minSize: 10,
      maxWidth: 520,
      align: "center" as const,
    },
    EMP: {
      x: 421,
      y: 299, // ↓ ещё на 18pt — ФИО ЛОЖИТСЯ НА ЖЁЛТУЮ ЛИНИЮ
      size: 24.5,
      minSize: 12,
      maxWidth: 740,
      align: "center" as const,
    },
    DATE: {
      x: 145,   // было 90 → сдвиг вправо, чтобы стать на жёлтые линии
      y: 86,    // было ~92 → чуть ниже, чтобы лечь ровно на линии
      size: 8.8,
      minSize: 7,
      maxWidth: 320,
      align: "left" as const,
    },
  },
};

export type CertificateData = {
  organizationName: string;
  employeeName: string;
  issuedDateStr: string;
};



















