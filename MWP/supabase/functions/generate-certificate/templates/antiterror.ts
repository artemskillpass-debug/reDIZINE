// @ts-nocheck
/**
 * Шаблон сертификата "Антитеррор" (на организацию)
 * 
 * Координаты размещения полей:
 * - ORG_AS_EMP: название организации на месте ФИО сотрудника (x=421, y=299)
 * - DATE: дата внизу слева (x=145, y=86)
 */
import { PDFDocument } from "npm:pdf-lib";
import fontkit from "npm:@pdf-lib/fontkit";
import { downloadStorageBytes } from "../pdf/assets.ts";
import { fitFontSizeToWidth, drawTextAligned, TEXT_COLOR } from "../pdf/drawText.ts";

export const antiterrorTemplate = {
  id: "antiterror",
  templatePath: "assets/certificate_org_template.png",
  fontPath: "assets/NotoSerif-Regular.ttf",
  layout: {
    ORG_AS_EMP: {
      x: 421,
      y: 299,
      size: 24.5,
      minSize: 12,
      maxWidth: 740,
      align: "center" as const,
    },
    DATE: {
      x: 145,
      y: 86,
      size: 8.8,
      minSize: 7,
      maxWidth: 320,
      align: "left" as const,
    },
  },
};

export type OrgCertificateData = {
  organizationName: string;
  issuedDateStr: string;
};

/**
 * Генерация PDF сертификата на организацию (антитеррор)
 * 
 * @param storage - клиент Supabase Storage
 * @param organizationName - название организации
 * @param issuedDateStr - дата выдачи (отформатированная по-русски)
 */
export async function generateAntiterrorOrgCertificate(
  storage: any,
  organizationName: string,
  issuedDateStr: string,
): Promise<Uint8Array> {
  console.log("[generateAntiterrorOrgCertificate] Loading assets from Storage...");

  let templateBytes: Uint8Array;
  let fontBytes: Uint8Array;

  try {
    [templateBytes, fontBytes] = await Promise.all([
      downloadStorageBytes(storage, antiterrorTemplate.templatePath),
      downloadStorageBytes(storage, antiterrorTemplate.fontPath),
    ]);

    console.log("template bytes:", templateBytes.length);
    console.log("font bytes:", fontBytes.length);
  } catch (assetError) {
    console.error("[generateAntiterrorOrgCertificate] Asset download error:", assetError);
    const errorMessage = assetError instanceof Error ? assetError.message : String(assetError);
    throw new Error(
      `Failed to download assets. Ensure files exist in bucket certificates/${antiterrorTemplate.templatePath}: ${errorMessage}`,
    );
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const font = await pdfDoc.embedFont(fontBytes);

  const page = pdfDoc.addPage([842, 595]); // A4 landscape = 842 x 595 points

  // Фон
  const templateImage = await pdfDoc.embedPng(templateBytes);
  page.drawImage(templateImage, {
    x: 0,
    y: 0,
    width: 842,
    height: 595,
  });

  // Подгонка размера текста организации
  const orgSize = fitFontSizeToWidth(
    font,
    organizationName,
    antiterrorTemplate.layout.ORG_AS_EMP.size,
    antiterrorTemplate.layout.ORG_AS_EMP.minSize,
    antiterrorTemplate.layout.ORG_AS_EMP.maxWidth,
  );

  // Подгонка размера текста даты
  const dateSize = fitFontSizeToWidth(
    font,
    issuedDateStr,
    antiterrorTemplate.layout.DATE.size,
    antiterrorTemplate.layout.DATE.minSize,
    antiterrorTemplate.layout.DATE.maxWidth,
  );

  // 1) Название организации — на месте ФИО сотрудника (x=421, y=299, по центру)
  drawTextAligned(
    page,
    font,
    organizationName,
    antiterrorTemplate.layout.ORG_AS_EMP.x,
    antiterrorTemplate.layout.ORG_AS_EMP.y,
    orgSize,
    antiterrorTemplate.layout.ORG_AS_EMP.maxWidth,
    TEXT_COLOR,
    antiterrorTemplate.layout.ORG_AS_EMP.align,
  );

  // 2) Дата — внизу слева (x=145, y=86, слева)
  drawTextAligned(
    page,
    font,
    issuedDateStr,
    antiterrorTemplate.layout.DATE.x,
    antiterrorTemplate.layout.DATE.y,
    dateSize,
    antiterrorTemplate.layout.DATE.maxWidth,
    TEXT_COLOR,
    antiterrorTemplate.layout.DATE.align,
  );

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}
